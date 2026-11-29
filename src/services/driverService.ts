import type { Driver } from '../types';
import { useTembiuStore } from '../store/useTembiuStore';
import { cleanPhonePY, isValidPhonePY } from '../lib/phone';
import { generateId } from '../lib/utils';

export async function getDrivers(restaurantId: string): Promise<Driver[]> {
  return useTembiuStore
    .getState()
    .drivers.filter((d) => d.restaurantId === restaurantId);
}

export async function createDriver(input: {
  restaurantId: string;
  name: string;
  phone: string;
  isActive?: boolean;
}): Promise<Driver> {
  const name = input.name.trim();
  const phone = cleanPhonePY(input.phone);

  if (!name) {
    throw new Error('Ingresá el nombre del repartidor.');
  }
  if (!isValidPhonePY(phone)) {
    throw new Error('Ingresá un WhatsApp válido de Paraguay (ej: 0981 444 555).');
  }

  const driver: Driver = {
    id: generateId('drv'),
    restaurantId: input.restaurantId,
    name,
    phone,
    isActive: input.isActive ?? true,
  };

  useTembiuStore.getState()._addDriver(driver);
  return driver;
}

export async function updateDriver(
  driverId: string,
  patch: Partial<Pick<Driver, 'name' | 'phone' | 'isActive'>>
): Promise<void> {
  const cleanPatch: Partial<Driver> = {};
  if (patch.name !== undefined) {
    if (!patch.name.trim()) throw new Error('El nombre no puede quedar vacío.');
    cleanPatch.name = patch.name.trim();
  }
  if (patch.phone !== undefined) {
    const cleaned = cleanPhonePY(patch.phone);
    if (!isValidPhonePY(cleaned)) {
      throw new Error('Ingresá un WhatsApp válido de Paraguay (ej: 0981 444 555).');
    }
    cleanPatch.phone = cleaned;
  }
  if (patch.isActive !== undefined) {
    cleanPatch.isActive = patch.isActive;
  }

  useTembiuStore.getState()._updateDriver(driverId, cleanPatch);
}

export async function deleteDriver(driverId: string): Promise<void> {
  useTembiuStore.getState()._deleteDriver(driverId);
}
