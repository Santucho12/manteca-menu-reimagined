import { PackageX } from 'lucide-react';

/** Lo que salió de la cuenta porque dejó de venderse mientras se la armaba (pedido 239). */
export function LoQueSalio({ nombres }: { nombres: string[] }) {
  if (nombres.length === 0) return null;
  return (
    <p className="flex items-start gap-2.5 rounded-2xl bg-amber-50 px-4 py-3 text-[13px] font-semibold text-amber-800">
      <PackageX size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span className="min-w-0">
        {nombres.length === 1 ? 'Ya no se vende y salió' : 'Ya no se venden y salieron'} de la
        cuenta: {nombres.join(', ')}.
      </span>
    </p>
  );
}
