import type { DayOfWeek, OpeningHour, Restaurant, SpecialClosure } from '../types';

export const PY_TIMEZONE = 'America/Asuncion';

export const DAY_NAMES_ES: Record<DayOfWeek, string> = {
  0: 'Domingo',
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

export interface AsuncionDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  dayOfWeek: DayOfWeek;
  dateStr: string; // "YYYY-MM-DD"
  minutesFromMidnight: number;
}

/**
 * Extracts exact local calendar and clock parts in America/Asuncion timezone.
 */
export function getAsuncionParts(date: Date = new Date()): AsuncionDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: PY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = p.value;
    }
  }

  const weekdayMap: Record<string, DayOfWeek> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const year = parseInt(map.year, 10);
  const month = parseInt(map.month, 10);
  const day = parseInt(map.day, 10);
  const rawHour = parseInt(map.hour, 10);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = parseInt(map.minute, 10);
  const second = parseInt(map.second, 10);
  const dayOfWeek = weekdayMap[map.weekday] ?? 0;

  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dayOfWeek,
    dateStr,
    minutesFromMidnight: hour * 60 + minute,
  };
}

export function timeStringToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map((n) => parseInt(n, 10));
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTimeString(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatAsuncionTime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const parts = getAsuncionParts(d);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

export function formatAsuncionDateTime(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-PY', {
    timeZone: PY_TIMEZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatAsuncionDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-PY', {
    timeZone: PY_TIMEZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function getDateStrOffset(baseDate: Date, offsetDays: number): { dateStr: string; dayOfWeek: DayOfWeek } {
  const shifted = new Date(baseDate.getTime() + offsetDays * 86400000);
  const parts = getAsuncionParts(shifted);
  return { dateStr: parts.dateStr, dayOfWeek: parts.dayOfWeek };
}

function getEffectiveShiftsForDate(
  dateStr: string,
  dayOfWeek: DayOfWeek,
  openingHours: OpeningHour[],
  specialClosures: SpecialClosure[]
): Array<{ openMin: number; closeMin: number; openStr: string; closeStr: string; overnight: boolean }> {
  const closure = specialClosures.find((c) => c.date === dateStr);
  if (closure) {
    if (closure.isFullDay) return [];
    if (closure.openTime && closure.closeTime) {
      const openMin = timeStringToMinutes(closure.openTime);
      const closeMin = timeStringToMinutes(closure.closeTime);
      return [
        {
          openMin,
          closeMin,
          openStr: closure.openTime,
          closeStr: closure.closeTime,
          overnight: closeMin <= openMin,
        },
      ];
    }
    return [];
  }

  return openingHours
    .filter((oh) => oh.dayOfWeek === dayOfWeek && !oh.isClosed)
    .map((oh) => {
      const openMin = timeStringToMinutes(oh.openTime);
      const closeMin = timeStringToMinutes(oh.closeTime);
      return {
        openMin,
        closeMin,
        openStr: oh.openTime,
        closeStr: oh.closeTime,
        overnight: closeMin <= openMin,
      };
    })
    .sort((a, b) => a.openMin - b.openMin);
}

export interface OpenStatusResult {
  isOpen: boolean;
  label: string;
  closesAt?: string;
  opensAt?: string;
  closureReason?: string;
}

/**
 * Computes open/closed status in America/Asuncion considering:
 * 1) Overnight shifts that started yesterday (e.g. Saturday 18:00-01:00 on Sunday 00:30)
 * 2) Special closures (full-day or modified hours)
 * 3) Today's regular shifts (including overnight shifts ending tomorrow)
 * 4) Next upcoming opening time across the next 7 days
 */
export function getRestaurantOpenStatus(
  restaurant: Pick<Restaurant, 'openingHours' | 'specialClosures'>,
  now: Date = new Date()
): OpenStatusResult {
  const nowParts = getAsuncionParts(now);
  const currentMin = nowParts.minutesFromMidnight;

  // 1. Check yesterday's overnight shifts still active past midnight
  const yesterday = getDateStrOffset(now, -1);
  const yesterdayShifts = getEffectiveShiftsForDate(
    yesterday.dateStr,
    yesterday.dayOfWeek,
    restaurant.openingHours,
    restaurant.specialClosures
  );

  for (const shift of yesterdayShifts) {
    if (shift.overnight && currentMin < shift.closeMin) {
      return {
        isOpen: true,
        label: `Abierto · cierra a las ${shift.closeStr}`,
        closesAt: shift.closeStr,
      };
    }
  }

  // 2. Check today's shifts
  const todayClosure = restaurant.specialClosures.find((c) => c.date === nowParts.dateStr);
  const todayShifts = getEffectiveShiftsForDate(
    nowParts.dateStr,
    nowParts.dayOfWeek,
    restaurant.openingHours,
    restaurant.specialClosures
  );

  for (const shift of todayShifts) {
    if (shift.overnight) {
      if (currentMin >= shift.openMin) {
        return {
          isOpen: true,
          label: `Abierto · cierra a las ${shift.closeStr}`,
          closesAt: shift.closeStr,
        };
      }
    } else {
      if (currentMin >= shift.openMin && currentMin < shift.closeMin) {
        return {
          isOpen: true,
          label: `Abierto · cierra a las ${shift.closeStr}`,
          closesAt: shift.closeStr,
        };
      }
    }
  }

  // 3. Closed now -> find next opening shift today
  const upcomingToday = todayShifts.find((s) => s.openMin > currentMin);
  if (upcomingToday) {
    return {
      isOpen: false,
      label: `Cerrado · abre a las ${upcomingToday.openStr}`,
      opensAt: upcomingToday.openStr,
      closureReason: todayClosure?.isFullDay ? todayClosure.reason : undefined,
    };
  }

  // 4. Search next 7 days
  for (let offset = 1; offset <= 7; offset++) {
    const nextDay = getDateStrOffset(now, offset);
    const nextShifts = getEffectiveShiftsForDate(
      nextDay.dateStr,
      nextDay.dayOfWeek,
      restaurant.openingHours,
      restaurant.specialClosures
    );
    if (nextShifts.length > 0) {
      const first = nextShifts[0];
      const dayText = offset === 1 ? 'mañana' : `el ${DAY_NAMES_ES[nextDay.dayOfWeek].toLowerCase()}`;
      return {
        isOpen: false,
        label: `Cerrado · abre ${dayText} a las ${first.openStr}`,
        opensAt: first.openStr,
        closureReason: todayClosure?.isFullDay ? todayClosure.reason : undefined,
      };
    }
  }

  return {
    isOpen: false,
    label: 'Cerrado temporalmente',
    closureReason: todayClosure?.reason,
  };
}

export interface ScheduledSlot {
  iso: string;
  label: string; // e.g. "Hoy · 19:15" or "Mañana · 11:30"
  timeStr: string;
  dayLabel: string;
}

/**
 * Generates 15-minute scheduled delivery/pickup slots within opening hours in America/Asuncion.
 */
export function getScheduledSlots(
  restaurant: Pick<Restaurant, 'openingHours' | 'specialClosures' | 'estimatedTimeMin'>,
  now: Date = new Date()
): ScheduledSlot[] {
  const slots: ScheduledSlot[] = [];
  const leadMinutes = Math.max(30, restaurant.estimatedTimeMin);
  const nowParts = getAsuncionParts(now);

  // Build candidate timestamps for today and tomorrow at 15-minute intervals
  // Start from current time + leadMinutes rounded up to next 15 min
  const startMs = now.getTime() + leadMinutes * 60000;
  const roundedStartMs = Math.ceil(startMs / (15 * 60000)) * (15 * 60000);

  for (let i = 0; i < 96; i++) {
    // 96 * 15min = 24 hours ahead
    const slotDate = new Date(roundedStartMs + i * 15 * 60000);
    const status = getRestaurantOpenStatus(restaurant, slotDate);
    if (!status.isOpen) continue;

    const p = getAsuncionParts(slotDate);
    const isToday = p.dateStr === nowParts.dateStr;
    const dayLabel = isToday ? 'Hoy' : 'Mañana';
    const timeStr = `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;

    slots.push({
      iso: slotDate.toISOString(),
      label: `${dayLabel} · ${timeStr}`,
      timeStr,
      dayLabel,
    });

    if (slots.length >= 24) break;
  }

  return slots;
}

/**
 * Groups opening hours by day of week for footer display.
 */
export function formatOpeningHoursSummary(openingHours: OpeningHour[]): Array<{
  day: DayOfWeek;
  dayName: string;
  shiftsText: string;
}> {
  const order: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];
  return order.map((day) => {
    const dayShifts = openingHours
      .filter((h) => h.dayOfWeek === day && !h.isClosed)
      .sort((a, b) => timeStringToMinutes(a.openTime) - timeStringToMinutes(b.openTime));

    const shiftsText =
      dayShifts.length === 0
        ? 'Cerrado'
        : dayShifts.map((s) => `${s.openTime} – ${s.closeTime}`).join(' · ');

    return {
      day,
      dayName: DAY_NAMES_ES[day],
      shiftsText,
    };
  });
}

/**
 * Checks whether a category with optional custom hours (e.g. Desayunos 06:00-11:00)
 * is currently visible in America/Asuncion timezone.
 */
export function isCategoryAvailableNow(
  category: { availableFrom?: string; availableTo?: string },
  now: Date = new Date()
): boolean {
  if (!category.availableFrom || !category.availableTo) return true;
  const fromMin = timeStringToMinutes(category.availableFrom);
  const toMin = timeStringToMinutes(category.availableTo);
  if (fromMin === toMin) return true;

  const { minutesFromMidnight } = getAsuncionParts(now);
  if (toMin > fromMin) {
    return minutesFromMidnight >= fromMin && minutesFromMidnight < toMin;
  }
  // Overnight window (e.g., 22:00 - 02:00)
  return minutesFromMidnight >= fromMin || minutesFromMidnight < toMin;
}

/**
 * Checks whether a product is sold out right now.
 * "Agotado hoy" stores today's YYYY-MM-DD in America/Asuncion and automatically resets the next day.
 */
export function isProductSoldOutNow(
  product: { isSoldOut: boolean; soldOutUntilDate?: string },
  now: Date = new Date()
): boolean {
  if (product.isSoldOut) return true;
  if (!product.soldOutUntilDate) return false;
  const todayStr = getAsuncionParts(now).dateStr;
  return product.soldOutUntilDate >= todayStr;
}

/**
 * Checks if a product's promotional price is currently active in America/Asuncion.
 */
export function isPromoActiveNow(
  product: { priceGs: number; promoPriceGs?: number; promoEndsAt?: string },
  now: Date = new Date()
): boolean {
  if (
    typeof product.promoPriceGs !== 'number' ||
    product.promoPriceGs <= 0 ||
    product.promoPriceGs >= product.priceGs
  ) {
    return false;
  }
  if (!product.promoEndsAt) return true;
  const todayStr = getAsuncionParts(now).dateStr;
  return todayStr <= product.promoEndsAt;
}

