import React, { useEffect, useMemo } from 'react';
import type { Restaurant } from '../../types';
import { adjustHexColor, hexToRgba } from '../../lib/utils';
import { applyRestaurantPWAMetadata } from '../../lib/pwa';

interface RestaurantBrandProviderProps {
  restaurant: Restaurant;
  children: React.ReactNode;
}

export const RestaurantBrandProvider: React.FC<RestaurantBrandProviderProps> = ({
  restaurant,
  children,
}) => {
  useEffect(() => {
    applyRestaurantPWAMetadata(restaurant);
  }, [restaurant]);

  const style = useMemo(
    () =>
      ({
        '--brand-primary': restaurant.primaryColor,
        '--brand-primary-dark': adjustHexColor(restaurant.primaryColor, -18),
        '--brand-primary-soft': hexToRgba(restaurant.primaryColor, 0.1),
        '--brand-primary-fg': '#FFFFFF',
      }) as React.CSSProperties,
    [restaurant.primaryColor]
  );

  return (
    <div style={style} className="min-h-dvh bg-[#F8F9FA] text-neutral-900">
      {children}
    </div>
  );
};
