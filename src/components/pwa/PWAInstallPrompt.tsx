import React, { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import type { Restaurant } from '../../types';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Button } from '../ui/button';

interface PWAInstallPromptProps {
  restaurant: Restaurant;
  onDismiss?: () => void;
  compact?: boolean;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({
  restaurant,
  onDismiss,
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  // Automatically hide when already running in standalone mode
  if (isInstalled) return null;

  const handlePrimaryAction = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onDismiss) onDismiss();
      return;
    }
    // iOS Safari or browsers where beforeinstallprompt has not fired yet
    setShowInstructions(true);
  };

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={handlePrimaryAction}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 transition-colors cursor-pointer"
        >
          <Download className="h-4 w-4 text-[var(--brand-primary)]" />
          <span>Instalar app de {restaurant.shortName}</span>
        </button>

        {showInstructions && (
          <InstallGuideModal
            restaurant={restaurant}
            isIOS={isIOS}
            onClose={() => setShowInstructions(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      <div className="relative rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Cerrar sugerencia"
            className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="flex items-start gap-3.5 pr-8">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl shadow-sm"
            style={{ backgroundColor: restaurant.primaryColor }}
          >
            <span role="img" aria-label={restaurant.name}>
              {restaurant.logoEmoji}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-bold text-neutral-900">
              Agregá {restaurant.name} a tu pantalla de inicio
            </h3>
            <p className="mt-0.5 text-xs text-neutral-600 leading-relaxed">
              Pedí más rápido la próxima vez directo desde tu celular, sin ocupar espacio.
            </p>

            {isIOS ? (
              <div className="mt-3 rounded-xl bg-neutral-50 p-3 text-xs text-neutral-700 space-y-1.5 border border-neutral-200/70">
                <p className="flex items-center gap-2 font-medium text-neutral-900">
                  <Share className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                  1. Tocá el botón <strong>Compartir</strong> en Safari.
                </p>
                <p className="flex items-center gap-2 font-medium text-neutral-900">
                  <PlusSquare className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" />
                  2. Elegí <strong>Agregar a inicio</strong> y tocá Agregar.
                </p>
              </div>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" onClick={handlePrimaryAction}>
                  <Smartphone className="h-4 w-4" />
                  <span>{isInstallable ? 'Instalar ahora' : 'Cómo agregarlo'}</span>
                </Button>
                {onDismiss && (
                  <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
                    Ahora no
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showInstructions && (
        <InstallGuideModal
          restaurant={restaurant}
          isIOS={isIOS}
          onClose={() => setShowInstructions(false)}
        />
      )}
    </>
  );
};

const InstallGuideModal: React.FC<{
  restaurant: Restaurant;
  isIOS: boolean;
  onClose: () => void;
}> = ({ restaurant, isIOS, onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
    onClick={onClose}
  >
    <div
      className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl"
          style={{ backgroundColor: restaurant.primaryColor }}
        >
          {restaurant.logoEmoji}
        </div>
        <div>
          <h3 className="text-base font-bold text-neutral-900">
            Agregá {restaurant.shortName} a tu inicio
          </h3>
          <p className="text-xs text-neutral-500">
            {isIOS ? 'Pasos para iPhone / iPad (Safari)' : 'Pasos en tu navegador'}
          </p>
        </div>
      </div>

      <ol className="mt-4 space-y-2.5 text-sm text-neutral-700">
        {isIOS ? (
          <>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--brand-primary)]">1.</span>
              <span>
                Tocá el ícono <strong>Compartir</strong> en la barra inferior de Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--brand-primary)]">2.</span>
              <span>
                Bajá un poco y tocá <strong>Agregar a inicio</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--brand-primary)]">3.</span>
              <span>
                Confirmá tocando <strong>Agregar</strong> arriba a la derecha.
              </span>
            </li>
          </>
        ) : (
          <>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--brand-primary)]">1.</span>
              <span>
                Abrí el menú del navegador (los tres puntitos arriba a la derecha).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="font-bold text-[var(--brand-primary)]">2.</span>
              <span>
                Elegí <strong>Agregar a la pantalla principal</strong> o <strong>Instalar app</strong>.
              </span>
            </li>
          </>
        )}
      </ol>

      <Button type="button" className="mt-5 w-full" onClick={onClose}>
        Entendido
      </Button>
    </div>
  </div>
);
