import React, { useState } from 'react';
import { Sparkles, Upload, Trash2, Plus, X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import imageCompression from 'browser-image-compression';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { Textarea } from '../../ui/textarea';
import { Label } from '../../ui/label';
import { formatGsDigits, parseGsInput } from '../../../lib/currency';
import { generateId } from '../../../lib/utils';
import {
  importMenuWithAI,
  publishAiImportedMenu,
  type AiImportedCategory,
} from '../../../services';

interface AiMenuImportModalProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  onPublished: (summary: string) => void;
}

const SAMPLE_MENU_TEXT = `DESAYUNOS (06:00 a 11:00)
Mbeju tradicional con cocido quemado - 18.000
Chipa guasu porción + café con leche - 22.000
Tostado de jamón y queso - 20.000

EMPANADAS CASERAS
Empanada de carne cortada a cuchillo - 8.000
Empanada de pollo con catupiry - 9.000
Empanada de choclo y queso (vegetariana) - 8.500

JUGOS NATURALES
Jugo de naranja exprimido 500ml - 14.000
Limonada con menta y jengibre - 15.000`;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No pudimos leer la imagen.'));
    reader.readAsDataURL(file);
  });
}

export const AiMenuImportModal: React.FC<AiMenuImportModalProps> = ({
  open,
  onClose,
  restaurantId,
  onPublished,
}) => {
  const [rawText, setRawText] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<AiImportedCategory[] | null>(null);

  if (!open) return null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('La foto supera los 5 MB. Elegí una imagen más liviana.');
      return;
    }
    setError(null);
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleRemovePhoto = () => {
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(null);
    setPhotoPreviewUrl(null);
  };

  const handleAnalyze = async () => {
    setError(null);
    if (!rawText.trim() && !photoFile) {
      setError('Pegá el texto de tu menú o subí una foto antes de analizar.');
      return;
    }

    setAnalyzing(true);
    try {
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;

      if (photoFile) {
        // Compress before sending to server-side Gemini endpoint (never stored in localStorage)
        const compressed = await imageCompression(photoFile, {
          maxWidthOrHeight: 1200,
          maxSizeMB: 1.5,
          useWebWorker: true,
          fileType: 'image/jpeg',
        });
        imageBase64 = await fileToBase64(compressed);
        imageMimeType = 'image/jpeg';
      }

      const categories = await importMenuWithAI({
        text: rawText.trim() || undefined,
        imageBase64,
        imageMimeType,
      });
      setPreview(categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al analizar el menú con IA.');
    } finally {
      setAnalyzing(false);
    }
  };

  const updateCatName = (catId: string, name: string) => {
    setPreview((prev) =>
      prev ? prev.map((c) => (c.id === catId ? { ...c, name } : c)) : null
    );
  };

  const removeCategory = (catId: string) => {
    setPreview((prev) => (prev ? prev.filter((c) => c.id !== catId) : null));
  };

  const updateProductField = (
    catId: string,
    prodId: string,
    patch: Partial<AiImportedCategory['products'][number]>
  ) => {
    setPreview((prev) =>
      prev
        ? prev.map((c) =>
            c.id === catId
              ? {
                  ...c,
                  products: c.products.map((p) => (p.id === prodId ? { ...p, ...patch } : p)),
                }
              : c
          )
        : null
    );
  };

  const removeProduct = (catId: string, prodId: string) => {
    setPreview((prev) =>
      prev
        ? prev.map((c) =>
            c.id === catId
              ? { ...c, products: c.products.filter((p) => p.id !== prodId) }
              : c
          )
        : null
    );
  };

  const addProductToCat = (catId: string) => {
    setPreview((prev) =>
      prev
        ? prev.map((c) =>
            c.id === catId
              ? {
                  ...c,
                  products: [
                    ...c.products,
                    {
                      id: generateId('aiprod'),
                      name: '',
                      description: '',
                      priceGs: 0,
                      emoji: '🍽️',
                      tags: [],
                    },
                  ],
                }
              : c
          )
        : null
    );
  };

  const handlePublish = async () => {
    if (!preview) return;
    setPublishing(true);
    setError(null);
    try {
      const { categoriesCreated, productsCreated } = await publishAiImportedMenu(
        restaurantId,
        preview
      );
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      onPublished(
        `Publicamos ${productsCreated} ${productsCreated === 1 ? 'producto' : 'productos'}${
          categoriesCreated > 0
            ? ` en ${categoriesCreated} ${categoriesCreated === 1 ? 'categoría nueva' : 'categorías nuevas'}`
            : ''
        }.`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos publicar los productos.');
    } finally {
      setPublishing(false);
    }
  };

  const totalPreviewProducts = preview
    ? preview.reduce((sum, c) => sum + c.products.filter((p) => p.name.trim()).length, 0)
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8590C] text-white">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-extrabold text-neutral-950">
                Importar menú con IA
              </h2>
              <p className="text-xs text-neutral-500">
                Pegá tu menú en texto o subí una foto. Revisás todo antes de publicar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {!preview ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="ai-menu-text">Menú en texto (WhatsApp, Word, Instagram)</Label>
                  <button
                    type="button"
                    onClick={() => setRawText(SAMPLE_MENU_TEXT)}
                    className="text-xs font-semibold text-[#E8590C] hover:underline cursor-pointer"
                  >
                    Cargar ejemplo
                  </button>
                </div>
                <Textarea
                  id="ai-menu-text"
                  rows={7}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder="Pegá acá tus categorías, platos y precios en guaraníes..."
                  className="min-h-[160px]"
                />
              </div>

              <div className="space-y-2">
                <Label>O subí una foto de tu carta impresa (máx. 5 MB)</Label>
                {photoPreviewUrl ? (
                  <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                    <img
                      src={photoPreviewUrl}
                      alt="Carta subida"
                      className="h-20 w-20 rounded-lg object-cover border border-neutral-200"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-neutral-900">
                        {photoFile?.name}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Lista para analizar con IA
                      </p>
                    </div>
                    <Button type="button" variant="outline" size="sm" onClick={handleRemovePhoto}>
                      <Trash2 className="h-4 w-4 text-red-500" />
                      <span>Quitar</span>
                    </Button>
                  </div>
                ) : (
                  <label
                    htmlFor="ai-menu-photo"
                    className="flex min-h-[76px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-neutral-300 bg-neutral-50/70 px-4 py-4 text-center hover:border-[#E8590C] transition-colors"
                  >
                    <Upload className="h-5 w-5 text-[#E8590C]" />
                    <span className="text-xs font-semibold text-neutral-800">
                      Tocá para subir una foto del menú
                    </span>
                    <span className="text-[11px] text-neutral-500">JPG, PNG o WebP hasta 5 MB</span>
                  </label>
                )}
                <input
                  id="ai-menu-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoSelect}
                  className="sr-only"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Detectamos {preview.length}{' '}
                  {preview.length === 1 ? 'categoría' : 'categorías'} y {totalPreviewProducts}{' '}
                  productos. Editá lo que quieras antes de publicar.
                </span>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="font-bold text-emerald-800 underline cursor-pointer"
                >
                  Volver a pegar
                </button>
              </div>

              <div className="space-y-4">
                {preview.map((cat) => (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50/50 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <Input
                        value={cat.name}
                        onChange={(e) => updateCatName(cat.id, e.target.value)}
                        className="font-bold bg-white"
                        placeholder="Nombre de categoría"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => addProductToCat(cat.id)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Ítem</span>
                      </Button>
                      <button
                        type="button"
                        onClick={() => removeCategory(cat.id)}
                        aria-label="Quitar categoría"
                        className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {cat.products.map((prod) => (
                        <div
                          key={prod.id}
                          className="grid gap-2 rounded-xl border border-neutral-200 bg-white p-2.5 sm:grid-cols-12"
                        >
                          <div className="sm:col-span-5 flex items-center gap-1.5">
                            <Input
                              value={prod.emoji}
                              onChange={(e) =>
                                updateProductField(cat.id, prod.id, { emoji: e.target.value })
                              }
                              className="w-12 px-2 text-center"
                            />
                            <Input
                              value={prod.name}
                              onChange={(e) =>
                                updateProductField(cat.id, prod.id, { name: e.target.value })
                              }
                              placeholder="Nombre del plato"
                              className="flex-1"
                            />
                          </div>
                          <div className="sm:col-span-4">
                            <Input
                              value={prod.description}
                              onChange={(e) =>
                                updateProductField(cat.id, prod.id, { description: e.target.value })
                              }
                              placeholder="Descripción breve"
                            />
                          </div>
                          <div className="sm:col-span-3 flex items-center gap-1.5">
                            <Input
                              inputMode="numeric"
                              value={formatGsDigits(prod.priceGs)}
                              onChange={(e) =>
                                updateProductField(cat.id, prod.id, {
                                  priceGs: parseGsInput(e.target.value),
                                })
                              }
                              placeholder="Gs."
                              className="flex-1 tabular-nums text-right font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() => removeProduct(cat.id, prod.id)}
                              aria-label="Eliminar producto"
                              className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-neutral-200 bg-white px-5 py-3.5">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          {!preview ? (
            <Button
              type="button"
              disabled={analyzing || (!rawText.trim() && !photoFile)}
              onClick={handleAnalyze}
              className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analizando menú...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analizar con IA</span>
                </>
              )}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={publishing || totalPreviewProducts === 0}
              onClick={handlePublish}
              className="bg-[#E8590C] text-white hover:bg-[#d14e09]"
            >
              {publishing
                ? 'Publicando...'
                : `Publicar ${totalPreviewProducts} productos en el menú`}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
