import React, { useState } from 'react';
import {
  Megaphone,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
} from 'lucide-react';
import { useTembiuStore } from '../../store/useTembiuStore';
import {
  createPlatformAnnouncement,
  deletePlatformAnnouncement,
  togglePlatformAnnouncement,
} from '../../services/adminService';
import { formatAsuncionDateTime } from '../../lib/datetime';
import type { AnnouncementType } from '../../types';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

const TYPE_META: Record<
  AnnouncementType,
  { label: string; bannerClass: string; titleClass: string }
> = {
  feature: {
    label: 'Novedad',
    bannerClass: 'border-orange-200 bg-orange-50 text-neutral-900',
    titleClass: 'text-[#E8590C]',
  },
  info: {
    label: 'Información',
    bannerClass: 'border-sky-200 bg-sky-50 text-sky-950',
    titleClass: 'text-sky-800',
  },
  warning: {
    label: 'Aviso importante',
    bannerClass: 'border-amber-300 bg-amber-50 text-amber-950',
    titleClass: 'text-amber-800',
  },
};

export const AdminAnnouncementsPage: React.FC = () => {
  const announcements = useTembiuStore((s) => s.announcements);
  const restaurantsCount = useTembiuStore((s) => s.restaurants.length);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<AnnouncementType>('feature');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCount = announcements.filter((a) => a.isActive).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await createPlatformAnnouncement({ title, message, type });
      setTitle('');
      setMessage('');
      setFeedback(
        `Anuncio publicado. Ya aparece en la parte superior del panel de los ${restaurantsCount} restaurantes.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos crear el anuncio.');
    }
  };

  const handleFillExample = () => {
    setTitle('Nueva función: cupones');
    setMessage(
      'Ya podés crear cupones de descuento, promociones automáticas y tarjeta de sellos desde tu panel.'
    );
    setType('feature');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
            Anuncios globales
          </h1>
          <p className="mt-0.5 text-sm text-neutral-500">
            Publicá avisos que aparecen automáticamente en el panel de todos los restaurantes.
          </p>
        </div>
        <p className="text-xs font-semibold text-neutral-500 tabular-nums">
          {activeCount} {activeCount === 1 ? 'anuncio activo' : 'anuncios activos'} · Alcance:{' '}
          {restaurantsCount} locales
        </p>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <Check className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Create Announcement Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl border border-neutral-200/90 bg-white p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Nuevo anuncio
            </h2>
            <button
              type="button"
              onClick={handleFillExample}
              className="text-xs font-semibold text-[#E8590C] hover:underline cursor-pointer"
            >
              Usar ejemplo
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ann-title">Título del aviso</Label>
            <Input
              id="ann-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Nueva función: cupones"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ann-message">Mensaje</Label>
            <textarea
              id="ann-message"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Contales brevemente la novedad o aviso importante..."
              required
              className="w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#E8590C]/30"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Tipo de aviso</Label>
            <div className="grid grid-cols-3 gap-2">
              {(['feature', 'info', 'warning'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer ${
                    type === t
                      ? 'border-[#E8590C] bg-orange-50 text-[#E8590C]'
                      : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {TYPE_META[t].label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Banner Preview */}
          {(title.trim() || message.trim()) && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-semibold text-neutral-500">
                Vista previa en el panel del restaurante
              </p>
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${TYPE_META[type].bannerClass}`}
              >
                <p className="font-bold">
                  <span className={TYPE_META[type].titleClass}>{title || 'Título del anuncio'}</span>
                </p>
                {message && <p className="mt-0.5 text-neutral-700">{message}</p>}
              </div>
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full bg-[#E8590C] hover:bg-[#d14d08] text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Publicar en todos los paneles</span>
          </Button>
        </form>

        {/* Announcements List */}
        <section className="lg:col-span-7 rounded-2xl border border-neutral-200/90 bg-white overflow-hidden">
          <div className="border-b border-neutral-100 px-6 py-4">
            <h2 className="font-display text-base font-extrabold text-neutral-950">
              Historial de anuncios ({announcements.length})
            </h2>
          </div>

          {announcements.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <Megaphone className="mx-auto h-7 w-7 text-neutral-300" />
              <p className="text-sm text-neutral-500">Todavía no creaste ningún anuncio global.</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {announcements.map((ann) => {
                const meta = TYPE_META[ann.type];
                return (
                  <div key={ann.id} className="p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className={`font-bold ${meta.titleClass}`}>{meta.label}</span>
                          <span className="text-neutral-300">·</span>
                          <span
                            className={`font-semibold ${
                              ann.isActive ? 'text-emerald-700' : 'text-neutral-400'
                            }`}
                          >
                            {ann.isActive ? 'Visible en paneles' : 'Pausado'}
                          </span>
                          <span className="text-neutral-300">·</span>
                          <span className="text-neutral-500 tabular-nums">
                            {formatAsuncionDateTime(ann.createdAt)}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-extrabold text-neutral-950">
                          {ann.title}
                        </h3>
                        <p className="text-sm text-neutral-600 leading-relaxed">{ann.message}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => togglePlatformAnnouncement(ann.id)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer whitespace-nowrap"
                        >
                          {ann.isActive ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>Activar</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => deletePlatformAnnouncement(ann.id)}
                          aria-label={`Eliminar ${ann.title}`}
                          className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 text-neutral-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
