import React, { useMemo, useState } from 'react';
import { Bike, Plus, MessageCircle, Trash2, Edit2, Check, X } from 'lucide-react';
import type { Driver, Restaurant } from '../../types';
import { useTembiuStore } from '../../store/useTembiuStore';
import { createDriver, deleteDriver, updateDriver } from '../../services/driverService';
import { buildWhatsAppUrl, formatPhonePY } from '../../lib/phone';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

interface PanelDriversPageProps {
  restaurant: Restaurant;
}

export const PanelDriversPage: React.FC<PanelDriversPageProps> = ({ restaurant }) => {
  const allDrivers = useTembiuStore((s) => s.drivers);
  const drivers = useMemo(
    () => allDrivers.filter((d) => d.restaurantId === restaurant.id),
    [allDrivers, restaurant.id]
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await createDriver({
        restaurantId: restaurant.id,
        name,
        phone,
        isActive: true,
      });
      setName('');
      setPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al agregar repartidor.');
    }
  };

  const startEdit = (drv: Driver) => {
    setEditingId(drv.id);
    setEditName(drv.name);
    setEditPhone(formatPhonePY(drv.phone));
    setError(null);
  };

  const saveEdit = async (driverId: string) => {
    setError(null);
    try {
      await updateDriver(driverId, { name: editName, phone: editPhone });
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-neutral-950">
          Repartidores
        </h1>
        <p className="mt-0.5 text-sm text-neutral-600">
          Administrá tu equipo propio de delivery para enviarles pedidos directo por WhatsApp.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* Add Driver Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-neutral-200 bg-white p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-neutral-950">Agregar repartidor</h2>
        <div className="grid gap-3 sm:grid-cols-3 items-end">
          <div className="space-y-1.5">
            <Label htmlFor="drv-name">Nombre *</Label>
            <Input
              id="drv-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Jorge"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="drv-phone">WhatsApp *</Label>
            <Input
              id="drv-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(formatPhonePY(e.target.value))}
              placeholder="0981 555 666"
            />
          </div>
          <Button
            type="submit"
            className="bg-[#E8590C] hover:bg-[#C94A07] text-white"
          >
            <Plus className="h-4 w-4" />
            <span>Guardar repartidor</span>
          </Button>
        </div>
      </form>

      {/* Drivers List */}
      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden">
        <div className="border-b border-neutral-100 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-neutral-950">
            Repartidores registrados ({drivers.length})
          </h2>
          <span className="text-xs text-neutral-500 tabular-nums">
            {drivers.filter((d) => d.isActive).length} activos
          </span>
        </div>

        {drivers.length === 0 ? (
          <div className="p-10 text-center text-sm text-neutral-500">
            Todavía no agregaste repartidores.
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {drivers.map((drv) => {
              const isEditing = editingId === drv.id;
              return (
                <div
                  key={drv.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="max-w-[180px] text-xs"
                      />
                      <Input
                        value={editPhone}
                        onChange={(e) => setEditPhone(formatPhonePY(e.target.value))}
                        className="max-w-[160px] text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => saveEdit(drv.id)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        <Check className="h-4 w-4" />
                        <span>Guardar</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditingId(null)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            drv.isActive
                              ? 'bg-orange-50 text-[#E8590C]'
                              : 'bg-neutral-100 text-neutral-400'
                          }`}
                        >
                          <Bike className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold truncate ${
                              drv.isActive ? 'text-neutral-950' : 'text-neutral-400 line-through'
                            }`}
                          >
                            {drv.name}
                          </p>
                          <p className="text-xs text-neutral-500 tabular-nums">
                            {formatPhonePY(drv.phone)} · {drv.isActive ? 'Activo' : 'Inactivo'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateDriver(drv.id, { isActive: !drv.isActive })}
                          className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition-colors cursor-pointer ${
                            drv.isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-neutral-200 bg-neutral-100 text-neutral-600 hover:bg-neutral-200'
                          }`}
                        >
                          {drv.isActive ? 'Activo' : 'Inactivo'}
                        </button>

                        <a
                          href={buildWhatsAppUrl(drv.phone, `Hola ${drv.name}, ¿estás disponible para entregas?`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`WhatsApp a ${drv.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 text-emerald-600 hover:bg-emerald-50"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>

                        <button
                          type="button"
                          onClick={() => startEdit(drv)}
                          aria-label={`Editar ${drv.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50 cursor-pointer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteDriver(drv.id)}
                          aria-label={`Eliminar ${drv.name}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl border border-neutral-200 text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
