'use client';

import { AlgoSalioMal } from '@/components/errores/AlgoSalioMal';

/** Lo que rompe el ingreso o el marco del panel: sin barra, solo el aviso. */
export default function ErrorDelIngreso({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <AlgoSalioMal reintentar={() => retry()} />
      </div>
    </main>
  );
}
