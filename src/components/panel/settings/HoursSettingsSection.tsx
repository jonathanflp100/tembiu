import React, { useState } from 'react';
import { Plus, Trash2, Moon, CalendarOff } from 'lucide-react';
import type { DayOfWeek, OpeningHour, Restaurant, SpecialClosure } from '../../../types';
import { DAY_NAMES_ES, timeStringToMinutes } from '../../../lib/datetime';
import { generateId } from '../../../lib/utils';
import { updateRestaurantSettings } from '../../../services';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';

interface HoursSettingsSectionProps {
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}

const ORDERED_DAYS: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export const HoursSettingsSection: React.FC<HoursSettingsSectionProps> = ({
  restaurant,
  onSaved,
}) => {
  const [openingHours, setOpeningHours] = useState<OpeningHour[]>(restaurant.openingHours);
  const [specialClosures, setSpecialClosures] = useState<SpecialClosure[]>(
    restaurant.specialClosures
  );
  const [saving, setSaving] = useState(false);

  // New special closure form
  const [closureDate, setClosureDate] = useState('');
  const [closureReason, setClosureReason] = useState('');
  const [closureFullDay, setClosureFullDay] = useState(true);
  const [closureOpen, setClosureOpen] = useState('11:00');
  const [closureClose, setClosureClose] = useState('15:00');

  const addShift = (day: DayOfWeek) => {
    const existing = openingHours.filter((h) => h.dayOfWeek === day);
    const openTime = existing.length === 0 ? '11:00' : '18:00';
    const closeTime = existing.length === 0 ? '14:30' : '23:30';
    setOpeningHours((prev) => [
      ...prev,
      { id: generateId('oh'), dayOfWeek: day, openTime, closeTime },
    ]);
  };

  const updateShift = (id: string, patch: Partial<OpeningHour>) => {
    setOpeningHours((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  };

  const removeShift = (id: string) => {
    setOpeningHours((prev) => prev.filter((h) => h.id !== id));
  };

  const handleAddClosure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!closureDate || !closureReason.trim()) return;
    const item: SpecialClosure = {
      id: generateId('sc'),
      date: closureDate,
      reason: closureReason.trim(),
      isFullDay: closureFullDay,
      openTime: closureFullDay ? undefined : closureOpen,
      closeTime: closureFullDay ? undefined : closureClose,
    };
    setSpecialClosures((prev) =>
      [...prev.filter((c) => c.date !== closureDate), item].sort((a, b) =>
        a.date.localeCompare(b.date)
      )
    );
    setClosureDate('');
    setClosureReason('');
    setClosureFullDay(true);
  };

  const removeClosure = (id: string) => {
    setSpecialClosures((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        openingHours,
        specialClosures,
      });
      onSaved('Horarios y cierres especiales guardados (hora de Paraguay).');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Weekly Multi-shift Schedule */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            Horarios de atención (America/Asuncion)
          </h2>
          <p className="text-xs text-neutral-500">
            Podés agregar varios turnos por día y turnos que pasan medianoche (ej: 18:00 a 01:00).
          </p>
        </div>

        <div className="divide-y divide-neutral-100">
          {ORDERED_DAYS.map((day) => {
            const shifts = openingHours.filter((h) => h.dayOfWeek === day && !h.isClosed);
            return (
              <div
                key={day}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-center justify-between sm:w-36 sm:pt-2">
                  <span className="text-sm font-bold text-neutral-900">{DAY_NAMES_ES[day]}</span>
                  {shifts.length === 0 && (
                    <span className="text-xs font-medium text-neutral-400 sm:hidden">Cerrado</span>
                  )}
                </div>

                <div className="flex-1 space-y-2">
                  {shifts.length === 0 ? (
                    <p className="hidden py-2 text-xs font-medium text-neutral-400 sm:block">
                      Cerrado todo el día
                    </p>
                  ) : (
                    shifts.map((shift) => {
                      const isOvernight =
                        timeStringToMinutes(shift.closeTime) <=
                        timeStringToMinutes(shift.openTime);
                      return (
                        <div key={shift.id} className="flex flex-wrap items-center gap-2">
                          <Input
                            type="time"
                            value={shift.openTime}
                            onChange={(e) => updateShift(shift.id, { openTime: e.target.value })}
                            className="w-32 tabular-nums"
                          />
                          <span className="text-xs font-semibold text-neutral-400">a</span>
                          <Input
                            type="time"
                            value={shift.closeTime}
                            onChange={(e) => updateShift(shift.id, { closeTime: e.target.value })}
                            className="w-32 tabular-nums"
                          />
                          {isOvernight && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700">
                              <Moon className="h-3 w-3" />
                              Pasa medianoche
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeShift(shift.id)}
                            aria-label="Quitar turno"
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addShift(day)}
                  className="self-start shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Turno</span>
                </Button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Holidays & Special Closures */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarOff className="h-5 w-5 text-[#E8590C]" />
          <div>
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Feriados y cierres especiales
            </h2>
            <p className="text-xs text-neutral-500">
              Definí días cerrados o con horario especial (Navidad, 1 de Mayo, mantenimiento, etc.).
            </p>
          </div>
        </div>

        <form
          onSubmit={handleAddClosure}
          className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cl-date">Fecha</Label>
              <Input
                id="cl-date"
                type="date"
                required
                value={closureDate}
                onChange={(e) => setClosureDate(e.target.value)}
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cl-reason">Motivo</Label>
              <Input
                id="cl-reason"
                required
                value={closureReason}
                onChange={(e) => setClosureReason(e.target.value)}
                placeholder="Ej: Feriado Nacional · Día del Trabajador"
                className="bg-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-800">
              <input
                type="checkbox"
                checked={closureFullDay}
                onChange={(e) => setClosureFullDay(e.target.checked)}
                className="h-4 w-4 accent-[#E8590C]"
              />
              <span>Cerrado todo el día</span>
            </label>

            {!closureFullDay && (
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={closureOpen}
                  onChange={(e) => setClosureOpen(e.target.value)}
                  className="w-28 bg-white"
                />
                <span className="text-xs text-neutral-500">a</span>
                <Input
                  type="time"
                  value={closureClose}
                  onChange={(e) => setClosureClose(e.target.value)}
                  className="w-28 bg-white"
                />
              </div>
            )}

            <Button type="submit" variant="outline" size="sm" className="ml-auto">
              <Plus className="h-3.5 w-3.5" />
              <span>Agregar fecha</span>
            </Button>
          </div>
        </form>

        {specialClosures.length > 0 && (
          <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
            {specialClosures.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                <div>
                  <p className="font-bold text-neutral-900">
                    {c.date} · {c.reason}
                  </p>
                  <p className="text-neutral-500">
                    {c.isFullDay
                      ? 'Cerrado todo el día'
                      : `Horario especial: ${c.openTime} – ${c.closeTime}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeClosure(c.id)}
                  aria-label="Eliminar cierre"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="lg"
          disabled={saving}
          onClick={handleSave}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          {saving ? 'Guardando...' : 'Guardar horarios'}
        </Button>
      </div>
    </div>
  );
};
