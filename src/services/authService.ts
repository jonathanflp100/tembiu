import type { PanelUser, PanelUserRole } from '../types';
import { INITIAL_PANEL_ACCOUNTS, type MockPanelAccount } from '../mock/panelUsers';
import { useTembiuStore } from '../store/useTembiuStore';
import { generateId } from '../lib/utils';

export { INITIAL_PANEL_ACCOUNTS as MOCK_PANEL_ACCOUNTS, type MockPanelAccount };

export const MAX_PANEL_USERS_PER_RESTAURANT = 5;

export const ROLE_LABELS: Record<PanelUserRole, string> = {
  owner: 'Dueño',
  manager: 'Encargado',
  cashier: 'Cajero',
  kitchen: 'Cocina',
};

export const ROLE_DESCRIPTIONS: Record<PanelUserRole, string> = {
  owner: 'Acceso total: pedidos, menú, reportes, ajustes, usuarios y plan.',
  manager: 'Todo el panel excepto Mi plan y gestión de usuarios.',
  cashier: 'Pedidos entrantes y creación de pedidos manuales.',
  kitchen: 'Solo pantalla de cocina en vivo (sin precios ni caja).',
};

export type PanelNavSection =
  | 'pedidos'
  | 'cocina'
  | 'menu'
  | 'clientes'
  | 'reportes'
  | 'promos'
  | 'repartidores'
  | 'ajustes'
  | 'plan';

export function canAccessPanelSection(role: PanelUserRole, section: PanelNavSection): boolean {
  switch (role) {
    case 'owner':
      return true;
    case 'manager':
      // Todo menos plan y usuarios
      return section !== 'plan';
    case 'cashier':
      // Pedidos y pedido manual
      return section === 'pedidos';
    case 'kitchen':
      // Solo la pantalla de cocina, sin valores
      return section === 'cocina';
  }
}

export async function loginPanelUser(email: string, password: string): Promise<PanelUser> {
  const normalized = email.trim().toLowerCase();
  const state = useTembiuStore.getState();

  const storedUser = state.panelUsers.find((u) => u.email.toLowerCase() === normalized);
  const preset = INITIAL_PANEL_ACCOUNTS.find((a) => a.email.toLowerCase() === normalized);

  const customPassword = state.panelPasswords?.[normalized];
  const expectedPassword = customPassword ?? preset?.password ?? '123456';
  if (!storedUser || password !== expectedPassword) {
    throw new Error('Correo o contraseña incorrectos. Probá con dueno@donpepe.com / 123456.');
  }

  return {
    id: storedUser.id,
    restaurantId: storedUser.restaurantId,
    name: storedUser.name,
    email: storedUser.email,
    role: storedUser.role,
  };
}

export async function invitePanelUser(input: {
  restaurantId: string;
  name: string;
  email: string;
  role: PanelUserRole;
}): Promise<PanelUser> {
  const state = useTembiuStore.getState();
  const existingForRest = state.panelUsers.filter((u) => u.restaurantId === input.restaurantId);

  if (existingForRest.length >= MAX_PANEL_USERS_PER_RESTAURANT) {
    throw new Error(`Podés tener hasta ${MAX_PANEL_USERS_PER_RESTAURANT} usuarios por local.`);
  }

  const cleanName = input.name.trim();
  const cleanEmail = input.email.trim().toLowerCase();
  if (!cleanName) throw new Error('Ingresá el nombre del usuario.');
  if (!cleanEmail || !cleanEmail.includes('@')) throw new Error('Ingresá un correo válido.');

  if (state.panelUsers.some((u) => u.email.toLowerCase() === cleanEmail)) {
    throw new Error('Ya existe un usuario con ese correo.');
  }

  const created: PanelUser = {
    id: generateId('usr'),
    restaurantId: input.restaurantId,
    name: cleanName,
    email: cleanEmail,
    role: input.role,
  };
  state._addPanelUser(created);
  return created;
}

export async function updatePanelUserRole(userId: string, role: PanelUserRole): Promise<void> {
  const state = useTembiuStore.getState();
  const target = state.panelUsers.find((u) => u.id === userId);
  if (!target) throw new Error('Usuario no encontrado.');

  // Ensure at least 1 owner remains
  if (target.role === 'owner' && role !== 'owner') {
    const ownersCount = state.panelUsers.filter(
      (u) => u.restaurantId === target.restaurantId && u.role === 'owner'
    ).length;
    if (ownersCount <= 1) {
      throw new Error('Debe quedar al menos un Dueño en el local.');
    }
  }

  state._updatePanelUser(userId, { role });
}

export async function removePanelUser(userId: string): Promise<void> {
  const state = useTembiuStore.getState();
  const target = state.panelUsers.find((u) => u.id === userId);
  if (!target) return;

  if (target.role === 'owner') {
    const ownersCount = state.panelUsers.filter(
      (u) => u.restaurantId === target.restaurantId && u.role === 'owner'
    ).length;
    if (ownersCount <= 1) {
      throw new Error('No podés eliminar al único Dueño del local.');
    }
  }

  state._deletePanelUser(userId);
}
