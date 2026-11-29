import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, ArrowRight } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { loginPanelUser, MOCK_PANEL_ACCOUNTS } from '../../services/authService';
import { useTembiuStore } from '../../store/useTembiuStore';

export const PanelLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const setPanelUser = useTembiuStore((s) => s.setPanelUser);

  const [email, setEmail] = useState('dueno@donpepe.com');
  const [password, setPassword] = useState('123456');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await loginPanelUser(email, password);
      setPanelUser(user);
      navigate(user.role === 'kitchen' ? '/panel/cocina' : '/panel/pedidos', {
        replace: true,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-[#16120F] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8590C] text-2xl shadow-sm">
            🍲
          </span>
          <div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-neutral-950">
              Panel de Restaurante
            </h1>
            <p className="text-xs text-neutral-500">
              Tembiú · Tu delivery propio, sin comisión
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">Correo electrónico</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dueno@donpepe.com"
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="login-password">Contraseña</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <Input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="pl-10"
              />
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={loading}
            className="w-full bg-[#E8590C] hover:bg-[#C94A07] text-white"
          >
            <span>{loading ? 'Ingresando...' : 'Ingresar al panel'}</span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        {/* Quick Demo Role Accounts */}
        <div className="border-t border-neutral-100 pt-4 space-y-2.5">
          <p className="text-xs font-semibold text-neutral-500">
            Cuentas demo de Lomitería Don Pepe (clave: 123456):
          </p>
          <div className="grid grid-cols-2 gap-2">
            {MOCK_PANEL_ACCOUNTS.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                  setError(null);
                }}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  email === acc.email
                    ? 'border-[#E8590C] bg-orange-50'
                    : 'border-neutral-200 bg-neutral-50 hover:bg-neutral-100'
                }`}
              >
                <p className="text-xs font-bold text-neutral-900">{acc.roleLabel}</p>
                <p className="truncate text-[11px] text-neutral-500">{acc.email}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 text-center">
          <p className="text-xs text-neutral-600">
            ¿Todavía no tenés tu menú en Tembiú?{' '}
            <Link to="/registro" className="font-bold text-[#E8590C] hover:underline">
              Creá tu menú gratis
            </Link>
          </p>
          <Link to="/" className="block text-xs font-semibold text-neutral-500 hover:text-neutral-900">
            ← Volver al inicio de Tembiú
          </Link>
        </div>
      </div>
    </div>
  );
};
