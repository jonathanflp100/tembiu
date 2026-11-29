import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/button';

export const ModuleComingSoonPage: React.FC<{
  title: string;
  description: string;
}> = ({ title, description }) => (
  <div className="flex min-h-dvh flex-col items-center justify-center bg-[#F8F9FA] p-6 text-center">
    <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8590C] text-2xl shadow-sm">
      🍲
    </span>
    <h1 className="mt-4 font-display text-2xl font-extrabold text-neutral-950">{title}</h1>
    <p className="mt-2 max-w-md text-sm text-neutral-600">{description}</p>
    <div className="mt-6 flex flex-wrap justify-center gap-3">
      <Button asChild>
        <Link to="/don-pepe">Ver menú Don Pepe</Link>
      </Button>
      <Button asChild variant="outline">
        <Link to="/panel">Ir al Panel del Restaurante</Link>
      </Button>
    </div>
  </div>
);
