import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ShieldCheck } from 'lucide-react';
import { loginAdmin } from '../../services/adminService';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@tembiu.com');
  const [password, setPassword] = useState('123456');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await loginAdmin(email, password);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#16120F] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver al inicio</span>
          </Link>
          <Link
            to="/panel"
            className="inline-flex min-h-[44px] items-center text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
          >
            ¿Sos restaurante? Ir a /panel
          </Link>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8590C] text-2xl shadow-sm">
                🍲
              </span>
              <div>
                <h1 className="font-display text-xl font-extrabold tracking-tight text-neutral-950">
                  Tembiú · Plataforma
                </h1>
                <p className="text-xs text-neutral-500">
                  Acceso exclusivo para administración global
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-email">Correo de administrador</Label>
              <Input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@tembiu.com"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-password">Contraseña</Label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                required
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="w-full bg-[#E8590C] hover:bg-[#d14d08] text-white"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{submitting ? 'Ingresando...' : 'Ingresar a Tembiú Admin'}</span>
            </Button>
          </form>

          <div className="border-t border-neutral-100 pt-4 text-xs text-neutral-500 space-y-1">
            <p className="font-semibold text-neutral-700">Acceso demo plataforma</p>
            <p className="font-mono text-[11px] text-neutral-600">
              admin@tembiu.com · 123456
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
