import React, { useRef, useState } from 'react';
import { ArrowRight, Check, Palette, Trash2, Upload } from 'lucide-react';
import type { Restaurant } from '../../types';
import { uploadImage, updateRestaurantSettings } from '../../services';
import { formatGs } from '../../lib/currency';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface Step1BrandPreviewProps {
  restaurant: Restaurant;
  onNext: () => void;
}

const COLOR_PRESETS = [
  { name: 'Naranja Tembiú', hex: '#E8590C' },
  { name: 'Rojo Parrilla', hex: '#C92A2A' },
  { name: 'Verde Fresco', hex: '#15803D' },
  { name: 'Azul Marino', hex: '#1E3A5F' },
  { name: 'Café Espresso', hex: '#7C2D12' },
  { name: 'Violeta', hex: '#6D28D9' },
  { name: 'Petróleo', hex: '#0F766E' },
  { name: 'Negro Clásico', hex: '#18181B' },
];

const LOGO_EMOJIS = ['🌯', '🍕', '🍔', '🍣', '🥟', '🍗', '🥩', '☕', '🍰', '🌮', '🥗', '🍲'];

export const Step1BrandPreview: React.FC<Step1BrandPreviewProps> = ({ restaurant, onNext }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(restaurant.name);
  const [slug, setSlug] = useState(restaurant.slug);
  const [description, setDescription] = useState(restaurant.description);
  const [primaryColor, setPrimaryColor] = useState(restaurant.primaryColor || '#E8590C');
  const [logoEmoji, setLogoEmoji] = useState(restaurant.logoEmoji || '🍽️');
  const [logoUrl, setLogoUrl] = useState<string | undefined>(restaurant.logoUrl);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingLogo(true);
    try {
      const uploaded = await uploadImage(file, 'logos');
      setLogoUrl(uploaded.thumbUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos subir el logo.');
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveAndNext = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Escribí el nombre de tu local.');
      return;
    }

    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        name: name.trim(),
        shortName: name.trim().slice(0, 12),
        slug: slug.trim(),
        description: description.trim() || 'Pedidos directos sin comisión.',
        primaryColor,
        logoEmoji,
        logoUrl,
      });
      onNext();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar tu marca.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveAndNext} className="grid gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left Form Controls */}
      <div className="space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7 lg:col-span-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#E8590C]">
            Paso 1 de 4
          </p>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-neutral-950">
            Tu logo y el color de tu marca
          </h2>
          <p className="mt-1 text-sm text-neutral-600">
            Tu menú online va a tener tu identidad al 100%. Mirá cómo queda en vivo a la derecha.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        {/* Logo Upload or Emoji */}
        <div className="space-y-3">
          <Label>Logo de tu restaurante</Label>
          <div className="flex flex-wrap items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 text-3xl shadow-xs"
              style={{ backgroundColor: logoUrl ? '#FFFFFF' : `${primaryColor}18` }}
            >
              {logoUrl ? (
                <img src={logoUrl} alt={name} className="h-full w-full object-cover" />
              ) : (
                <span>{logoEmoji}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoFile}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingLogo}
                className="min-h-[44px]"
              >
                <Upload className="h-4 w-4" />
                <span>{uploadingLogo ? 'Optimizando WebP...' : 'Subir imagen de logo'}</span>
              </Button>
              {logoUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setLogoUrl(undefined)}
                  className="min-h-[44px] text-neutral-500 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Usar ícono</span>
                </Button>
              )}
            </div>
          </div>

          {!logoUrl && (
            <div className="pt-1">
              <p className="mb-2 text-xs font-medium text-neutral-500">
                O elegí un ícono provisorio (después podés subir tu logo en Ajustes):
              </p>
              <div className="flex flex-wrap gap-2">
                {LOGO_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setLogoEmoji(em)}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border text-xl transition-colors cursor-pointer ${
                      logoEmoji === em
                        ? 'border-[#E8590C] bg-orange-50'
                        : 'border-neutral-200 bg-white hover:bg-neutral-50'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Brand Color */}
        <div className="space-y-3 border-t border-neutral-100 pt-5">
          <div className="flex items-center justify-between">
            <Label>Color principal</Label>
            <span className="font-mono text-xs font-semibold uppercase text-neutral-500">
              {primaryColor}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {COLOR_PRESETS.map((preset) => {
              const selected = primaryColor.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.name}
                  onClick={() => setPrimaryColor(preset.hex)}
                  className="flex h-11 w-11 items-center justify-center rounded-xl border-2 transition-transform hover:scale-105 cursor-pointer"
                  style={{
                    backgroundColor: preset.hex,
                    borderColor: selected ? '#16120F' : 'transparent',
                  }}
                >
                  {selected && <Check className="h-5 w-5 text-white" />}
                </button>
              );
            })}

            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-neutral-50 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-100">
              <Palette className="h-4 w-4 text-neutral-500" />
              <span>Otro</span>
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        {/* Name, Slogan & Slug */}
        <div className="grid gap-4 border-t border-neutral-100 pt-5 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="onb-name">Nombre visible</Label>
            <Input
              id="onb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Lomitería Don Pepe"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="onb-slug">Enlace de tu menú</Label>
            <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50 px-3 focus-within:border-[#E8590C] focus-within:bg-white">
              <span className="shrink-0 text-xs font-semibold text-neutral-400">tembiu.py/</span>
              <input
                id="onb-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
                className="h-11 w-full bg-transparent pl-1 text-sm font-bold text-neutral-900 outline-none"
                required
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="onb-desc">Frase corta o descripción</Label>
          <Input
            id="onb-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ej. Los mejores lomitos a la plancha de Asunción."
          />
        </div>

        <div className="flex justify-end border-t border-neutral-100 pt-5">
          <Button
            type="submit"
            size="lg"
            disabled={saving}
            className="min-h-[48px] w-full bg-[#E8590C] text-white hover:bg-[#C94A07] sm:w-auto"
          >
            <span>{saving ? 'Guardando...' : 'Siguiente: Cargar tu menú'}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Right Live Mobile Storefront Preview */}
      <div className="lg:sticky lg:top-24 lg:col-span-5">
        <div className="rounded-2xl border border-neutral-200 bg-[#F4F3EF] p-5">
          <div className="mb-3 flex items-center justify-between text-xs font-bold text-neutral-500">
            <span>Vista previa en vivo</span>
            <span className="truncate font-mono text-[11px] text-neutral-400">
              /{slug || 'tu-local'}
            </span>
          </div>

          <div className="mx-auto max-w-[320px] overflow-hidden rounded-[28px] border-4 border-[#16120F] bg-white shadow-lg">
            {/* Storefront Header */}
            <div
              className="px-4 pb-5 pt-5 text-white transition-colors duration-200"
              style={{ backgroundColor: primaryColor }}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold text-white/80">
                <span>Delivery · Retiro</span>
                <span>Abierto · 25-40 min</span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white text-2xl shadow-sm">
                  {logoUrl ? (
                    <img src={logoUrl} alt={name} className="h-full w-full object-cover" />
                  ) : (
                    <span>{logoEmoji}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-base font-extrabold leading-tight text-white">
                    {name.trim() || 'Tu Restaurante'}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-white/85">
                    {description.trim() || 'Pedidos directos sin comisión.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Category Bar */}
            <div className="flex gap-2 border-b border-neutral-100 px-3.5 py-2.5 text-[11px] font-bold">
              <span
                className="rounded-lg px-2.5 py-1 text-white"
                style={{ backgroundColor: primaryColor }}
              >
                Destacados
              </span>
              <span className="rounded-lg bg-neutral-100 px-2.5 py-1 text-neutral-600">
                Platos
              </span>
              <span className="rounded-lg bg-neutral-100 px-2.5 py-1 text-neutral-600">
                Bebidas
              </span>
            </div>

            {/* Sample Menu Items */}
            <div className="divide-y divide-neutral-100 px-3.5 py-1">
              {[
                { name: 'Especial de la Casa', desc: 'Preparado al momento', price: 42000, emoji: logoEmoji },
                { name: 'Combo para Compartir', desc: 'Con papas y 2 bebidas', price: 85000, emoji: '🍟' },
                { name: 'Gaseosa 500ml', desc: 'Bien fría', price: 10000, emoji: '🥤' },
              ].map((item) => (
                <div key={item.name} className="flex items-center justify-between gap-2.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-neutral-900">{item.name}</p>
                    <p className="truncate text-[10px] text-neutral-500">{item.desc}</p>
                    <p
                      className="mt-1 text-xs font-extrabold tabular-nums"
                      style={{ color: primaryColor }}
                    >
                      {formatGs(item.price)}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-xl">
                    {item.emoji}
                  </span>
                </div>
              ))}
            </div>

            {/* Bottom Cart Bar */}
            <div className="border-t border-neutral-100 p-3">
              <div
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold text-white"
                style={{ backgroundColor: primaryColor }}
              >
                <span>Ver mi pedido (2)</span>
                <span className="tabular-nums">{formatGs(95000)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
