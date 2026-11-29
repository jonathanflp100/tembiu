import React from 'react';
import { Clock } from 'lucide-react';

export const PanelComingSoonSection: React.FC<{
  title: string;
  subtitle: string;
}> = ({ title, subtitle }) => (
  <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-[#E8590C]">
      <Clock className="h-7 w-7" />
    </div>
    <p className="mt-4 text-xs font-bold uppercase tracking-wider text-[#E8590C]">
      Próximamente
    </p>
    <h1 className="mt-1 font-display text-2xl font-extrabold text-neutral-950">{title}</h1>
    <p className="mt-2 max-w-md text-sm text-neutral-600">{subtitle}</p>
  </div>
);
