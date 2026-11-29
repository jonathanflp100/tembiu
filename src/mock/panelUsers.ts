import type { PanelUser } from '../types';

export interface MockPanelAccount extends PanelUser {
  password: string;
  roleLabel: string;
}

export const INITIAL_PANEL_ACCOUNTS: MockPanelAccount[] = [
  {
    id: 'usr_owner_dp',
    restaurantId: 'rest_don_pepe',
    name: 'Pepe González',
    email: 'dueno@donpepe.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
  {
    id: 'usr_manager_dp',
    restaurantId: 'rest_don_pepe',
    name: 'Laura Encargada',
    email: 'encargado@donpepe.com',
    password: '123456',
    role: 'manager',
    roleLabel: 'Encargado',
  },
  {
    id: 'usr_cashier_dp',
    restaurantId: 'rest_don_pepe',
    name: 'Mateo Caja',
    email: 'cajero@donpepe.com',
    password: '123456',
    role: 'cashier',
    roleLabel: 'Cajero',
  },
  {
    id: 'usr_kitchen_dp',
    restaurantId: 'rest_don_pepe',
    name: 'Cocina Don Pepe',
    email: 'cocina@donpepe.com',
    password: '123456',
    role: 'kitchen',
    roleLabel: 'Cocina',
  },
  {
    id: 'usr_owner_pb',
    restaurantId: 'rest_pizzeria_bella',
    name: 'Giulia Rossi',
    email: 'dueno@pizzeriabella.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
  {
    id: 'usr_owner_ne',
    restaurantId: 'rest_na_eustaquia',
    name: 'Eustaquia Villalba',
    email: 'dueno@naeustaquia.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
  {
    id: 'usr_owner_sk',
    restaurantId: 'rest_sushi_kaze',
    name: 'Kenji Takahashi',
    email: 'dueno@sushikaze.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
  {
    id: 'usr_owner_dr',
    restaurantId: 'rest_don_raul',
    name: 'Raúl Benítez',
    email: 'dueno@donraul.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
  {
    id: 'usr_owner_cg',
    restaurantId: 'rest_chipas_guarani',
    name: 'Carmen Duarte',
    email: 'dueno@chipasguarani.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
  {
    id: 'usr_owner_bg',
    restaurantId: 'rest_burguesia',
    name: 'Diego Ferreira',
    email: 'dueno@burguesia.com',
    password: '123456',
    role: 'owner',
    roleLabel: 'Dueño',
  },
];

export const INITIAL_PANEL_USERS: PanelUser[] = INITIAL_PANEL_ACCOUNTS.map(
  ({ id, restaurantId, name, email, role }) => ({
    id,
    restaurantId,
    name,
    email,
    role,
  })
);
