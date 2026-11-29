import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, MapPin } from 'lucide-react';
import type { Restaurant } from '../../types';
import { DeliverySettingsSection } from '../panel/settings/DeliverySettingsSection';
import { HoursSettingsSection } from '../panel/settings/HoursSettingsSection';
import { Button } from '../ui/button';

interface Step3HoursAndZoneProps {
  restaurant: Restaurant;
  onBack: () => void;
  onNext: () => void;
}

export const Step3HoursAndZone: React.FC<Step3HoursAndZoneProps> = ({
  restaurant,
  onBack,
  onNext,
}) => {
  const [subTab, setSubTab] = useState<'zones' | 'hours'>('zones');
  const [toast, setToast] = useState<string | null>(null);

  const handleSaved = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#E8590C]">
              Paso 3 de 4
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
              Horarios y zona de entrega en el mapa
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              Ya te dejamos una zona inicial y horarios típicos cargados. Ajustalos ahora o
              modificalos cuando quieras desde Ajustes.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSubTab('zones')}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
                subTab === 'zones'
                  ? 'border-[#16120F] bg-[#16120F] text-white'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <MapPin className="h-4 w-4" />
              <span>Zona de entrega</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('hours')}
              className={`flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-colors cursor-pointer ${
                subTab === 'hours'
                  ? 'border-[#16120F] bg-[#16120F] text-white'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>Horarios</span>
            </button>
          </div>
        </div>

        {toast && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        <div className="mt-6">
          {subTab === 'zones' ? (
            <DeliverySettingsSection restaurant={restaurant} onSaved={handleSaved} />
          ) : (
            <HoursSettingsSection restaurant={restaurant} onSaved={handleSaved} />
          )}
        </div>

        <div className="mt-7 flex flex-col-reverse gap-3 border-t border-neutral-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="outline" onClick={onBack} className="min-h-[48px]">
            <ArrowLeft className="h-4 w-4" />
            <span>Volver</span>
          </Button>
          <Button
            type="button"
            onClick={onNext}
            className="min-h-[48px] bg-[#E8590C] text-white hover:bg-[#C94A07]"
          >
            <span>Siguiente: Formas de pago</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
