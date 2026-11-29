import type { Driver } from '../types';

export const INITIAL_DRIVERS: Driver[] = [
  {
    id: 'drv_carlos',
    restaurantId: 'rest_don_pepe',
    name: 'Carlos',
    phone: '0981444555',
    isActive: true,
  },
  {
    id: 'drv_mario',
    restaurantId: 'rest_don_pepe',
    name: 'Mario',
    phone: '0982666777',
    isActive: true,
  },
  {
    id: 'drv_lucas',
    restaurantId: 'rest_pizzeria_bella',
    name: 'Lucas',
    phone: '0971888999',
    isActive: true,
  },
];
