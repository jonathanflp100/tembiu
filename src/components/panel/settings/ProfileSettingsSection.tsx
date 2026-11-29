import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Upload, Trash2, Check, Smartphone, MapPin } from 'lucide-react';
import type { LatLng, Restaurant } from '../../../types';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Textarea } from '../../ui/textarea';
import { Label } from '../../ui/label';
import { formatPhonePY, cleanPhonePY } from '../../../lib/phone';
import { generateRestaurantPwaIcons, type GeneratedPwaIcons } from '../../../lib/pwa';
import { updateRestaurantSettings, uploadImage } from '../../../services';

interface ProfileSettingsSectionProps {
  restaurant: Restaurant;
  onSaved: (msg: string) => void;
}

const COLOR_PRESETS = [
  '#C92A2A',
  '#E8590C',
  '#2B8A3E',
  '#1971C2',
  '#7048E8',
  '#111827',
  '#B45309',
  '#BE185D',
];

function createPinIcon(color: string) {
  return L.divIcon({
    className: 'tembiu-settings-pin',
    html: `<div style="width:32px;height:40px;display:flex;align-items:center;justify-content:center;">
      <svg width="32" height="40" viewBox="0 0 36 44" fill="none">
        <path d="M18 2C9.163 2 2 9.163 2 18C2 29.25 18 42 18 42C18 42 34 29.25 34 18C34 9.163 26.837 2 18 2Z" fill="${color}" stroke="white" stroke-width="3"/>
        <circle cx="18" cy="17" r="5.5" fill="white"/>
      </svg>
    </div>`,
    iconSize: [32, 40],
    iconAnchor: [16, 38],
  });
}

const MapClickSetter: React.FC<{ onPick: (pos: LatLng) => void }> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    },
  });
  return null;
};

export const ProfileSettingsSection: React.FC<ProfileSettingsSectionProps> = ({
  restaurant,
  onSaved,
}) => {
  const [name, setName] = useState(restaurant.name);
  const [shortName, setShortName] = useState(restaurant.shortName);
  const [description, setDescription] = useState(restaurant.description);
  const [slug, setSlug] = useState(restaurant.slug);
  const [primaryColor, setPrimaryColor] = useState(restaurant.primaryColor);
  const [logoEmoji, setLogoEmoji] = useState(restaurant.logoEmoji);
  const [logoUrl, setLogoUrl] = useState<string | undefined>(restaurant.logoUrl);
  const [coverUrl, setCoverUrl] = useState<string | undefined>(restaurant.coverUrl);
  const [whatsapp, setWhatsapp] = useState(formatPhonePY(restaurant.whatsapp));
  const [instagram, setInstagram] = useState(restaurant.instagram || '');
  const [city, setCity] = useState(restaurant.city);
  const [address, setAddress] = useState(restaurant.address);
  const [location, setLocation] = useState<LatLng>(restaurant.location);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [pwaPreviews, setPwaPreviews] = useState<GeneratedPwaIcons | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const markerRef = useRef<L.Marker | null>(null);
  const pinIcon = useMemo(() => createPinIcon(primaryColor), [primaryColor]);

  // Regenerate PWA icon previews (192, 512, maskable) live when logo/emoji/color changes
  useEffect(() => {
    let cancelled = false;
    generateRestaurantPwaIcons({ logoEmoji, logoUrl, primaryColor }).then((icons) => {
      if (!cancelled) setPwaPreviews(icons);
    });
    return () => {
      cancelled = true;
    };
  }, [logoEmoji, logoUrl, primaryColor]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setError(null);
    try {
      const res = await uploadImage(file, 'logos');
      setLogoUrl(res.fullUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos subir el logo.');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError(null);
    try {
      const res = await uploadImage(file, 'covers');
      setCoverUrl(res.fullUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos subir la portada.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateRestaurantSettings(restaurant.id, {
        name: name.trim(),
        shortName: (shortName.trim() || name.trim()).slice(0, 12),
        description: description.trim(),
        slug,
        primaryColor,
        logoEmoji: logoEmoji.trim() || '🍲',
        logoUrl,
        coverUrl,
        whatsapp: cleanPhonePY(whatsapp),
        instagram: instagram.trim(),
        city: city.trim(),
        address: address.trim(),
        location,
      });
      onSaved('Perfil y marca del local guardados. Los íconos de tu app PWA ya están actualizados.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Brand Identity & Visuals */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-5">
        <div>
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            Identidad y marca white-label
          </h2>
          <p className="text-xs text-neutral-500">
            Tus clientes ven solo tu marca, tus colores y tu app instalable.
          </p>
        </div>

        {/* Cover + Logo */}
        <div className="grid gap-5 md:grid-cols-2">
          {/* Logo */}
          <div className="space-y-2.5">
            <Label>Logo del restaurante</Label>
            <div className="flex items-center gap-4">
              <div
                className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-neutral-200 text-4xl shadow-xs"
                style={{ backgroundColor: logoUrl ? '#fff' : primaryColor }}
              >
                {logoUrl ? (
                  <img src={logoUrl} alt={name} className="h-20 w-20 object-cover" />
                ) : (
                  <span>{logoEmoji}</span>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <label
                    htmlFor="settings-logo-upload"
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
                  >
                    <Upload className="h-4 w-4 text-[#E8590C]" />
                    <span>{uploadingLogo ? 'Procesando...' : 'Subir logo'}</span>
                  </label>
                  <input
                    id="settings-logo-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleUploadLogo}
                    className="sr-only"
                  />
                  {logoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setLogoUrl(undefined)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-neutral-500">Emoji alternativo:</span>
                  <Input
                    value={logoEmoji}
                    onChange={(e) => setLogoEmoji(e.target.value)}
                    className="h-9 min-h-[36px] w-16 px-2 text-center text-base"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Cover */}
          <div className="space-y-2.5">
            <Label>Portada del menú (WebP 800 px)</Label>
            <div
              className="relative flex h-24 w-full items-center justify-center overflow-hidden rounded-2xl border border-neutral-200"
              style={{ backgroundColor: primaryColor }}
            >
              {coverUrl ? (
                <img src={coverUrl} alt="Portada" className="h-full w-full object-cover" />
              ) : (
                <span className="text-xs font-semibold text-white/85">
                  Usa degradado con tu color principal
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <label
                htmlFor="settings-cover-upload"
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
              >
                <Upload className="h-4 w-4 text-[#E8590C]" />
                <span>{uploadingCover ? 'Procesando...' : 'Subir portada'}</span>
              </label>
              <input
                id="settings-cover-upload"
                type="file"
                accept="image/*"
                onChange={handleUploadCover}
                className="sr-only"
              />
              {coverUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setCoverUrl(undefined)}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                  <span>Quitar</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Auto-generated PWA Icons preview */}
        {pwaPreviews && (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-neutral-800">
              <Smartphone className="h-4 w-4 text-[#E8590C]" />
              <span>Íconos de app instalable (PWA) generados automáticamente</span>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-5">
              <div className="text-center">
                <img
                  src={pwaPreviews.icon192}
                  alt="PWA 192"
                  className="mx-auto h-12 w-12 rounded-xl shadow-xs"
                />
                <p className="mt-1 text-[10px] font-semibold text-neutral-500">192×192</p>
              </div>
              <div className="text-center">
                <img
                  src={pwaPreviews.icon512}
                  alt="PWA 512"
                  className="mx-auto h-14 w-14 rounded-2xl shadow-xs"
                />
                <p className="mt-1 text-[10px] font-semibold text-neutral-500">512×512</p>
              </div>
              <div className="text-center">
                <img
                  src={pwaPreviews.icon512Maskable}
                  alt="PWA Maskable"
                  className="mx-auto h-14 w-14 rounded-full shadow-xs ring-2 ring-white"
                />
                <p className="mt-1 text-[10px] font-semibold text-neutral-500">Maskable</p>
              </div>
            </div>
          </div>
        )}

        {/* Primary Color */}
        <div className="space-y-2">
          <Label>Color principal del menú</Label>
          <div className="flex flex-wrap items-center gap-2.5">
            {COLOR_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setPrimaryColor(hex)}
                aria-label={`Elegir color ${hex}`}
                className="flex h-10 w-10 items-center justify-center rounded-xl border-2 transition-transform hover:scale-105 cursor-pointer"
                style={{
                  backgroundColor: hex,
                  borderColor: primaryColor.toLowerCase() === hex.toLowerCase() ? '#111' : 'transparent',
                }}
              >
                {primaryColor.toLowerCase() === hex.toLowerCase() && (
                  <Check className="h-4 w-4 text-white stroke-[3]" />
                )}
              </button>
            ))}
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="h-10 w-10 cursor-pointer rounded-lg border border-neutral-200 bg-white p-0.5"
              />
              <Input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-28 font-mono text-xs uppercase"
              />
            </div>
          </div>
        </div>

        {/* Name, Short name, Slug, Description */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="prof-name">Nombre del restaurante *</Label>
            <Input
              id="prof-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-short">Nombre corto en app (máx. 12 letras)</Label>
            <Input
              id="prof-short"
              maxLength={12}
              value={shortName}
              onChange={(e) => setShortName(e.target.value.slice(0, 12))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-slug">Enlace del menú (slug) *</Label>
            <div className="flex items-center rounded-xl border border-neutral-200 bg-neutral-50 pl-3 focus-within:border-[#E8590C] focus-within:bg-white">
              <span className="text-xs font-medium text-neutral-400">tembiu.com.py/</span>
              <input
                id="prof-slug"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                className="min-h-[44px] w-full bg-transparent px-1.5 text-sm font-semibold text-neutral-900 focus:outline-none"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-city">Ciudad</Label>
            <Input id="prof-city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-wa">WhatsApp del local (+595)</Label>
            <Input
              id="prof-wa"
              type="tel"
              value={whatsapp}
              onChange={(e) => setWhatsapp(formatPhonePY(e.target.value))}
              placeholder="0981 000 111"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prof-ig">Instagram</Label>
            <Input
              id="prof-ig"
              value={instagram}
              onChange={(e) => setInstagram(e.target.value)}
              placeholder="@donpepepy"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prof-desc">Descripción corta</Label>
          <Textarea
            id="prof-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>

      {/* Address & Pin on Map */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="font-display text-base font-extrabold text-neutral-950">
            Dirección y ubicación exacta
          </h2>
          <p className="text-xs text-neutral-500">
            Se usa para retiro en local y para calcular la distancia en km de tus envíos.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prof-addr">Dirección visible</Label>
          <Input
            id="prof-addr"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Av. España 1245 c/ Perú, Asunción"
          />
        </div>

        <div className="h-64 w-full overflow-hidden rounded-2xl border border-neutral-200">
          <MapContainer
            center={[location.lat, location.lng]}
            zoom={14}
            scrollWheelZoom={false}
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapClickSetter onPick={setLocation} />
            <Marker
              draggable
              position={[location.lat, location.lng]}
              icon={pinIcon}
              ref={markerRef}
              eventHandlers={{
                dragend() {
                  const m = markerRef.current;
                  if (m) {
                    const p = m.getLatLng();
                    setLocation({
                      lat: Number(p.lat.toFixed(6)),
                      lng: Number(p.lng.toFixed(6)),
                    });
                  }
                },
              }}
            />
          </MapContainer>
        </div>

        <p className="inline-flex items-center gap-1.5 text-xs text-neutral-500 tabular-nums">
          <MapPin className="h-3.5 w-3.5 text-[#E8590C]" />
          Pin actual: {location.lat.toFixed(5)}, {location.lng.toFixed(5)} (tocá el mapa o arrastrá el pin)
        </p>
      </div>

      <div className="flex justify-end">
        <Button
          type="submit"
          size="lg"
          disabled={saving || uploadingLogo || uploadingCover}
          className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
        >
          {saving ? 'Guardando...' : 'Guardar perfil'}
        </Button>
      </div>
    </form>
  );
};
