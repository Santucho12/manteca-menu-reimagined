'use client';

import { motion } from 'framer-motion';
import { Receipt, ShoppingBag, Ticket, TrendingUp, type LucideIcon } from 'lucide-react';
import type { NumeroDelMes } from '@/lib/inicio/numeros';
import { colorDeTarjeta } from '@/lib/inicio/coloresDeTarjetas';
import { detalleDeTarjeta } from '@/lib/inicio/detallesDeTarjetas';
import { SOMBRA_DE_INICIO } from './sombraDeInicio';

const ICONOS: Record<string, LucideIcon> = {
  Ventas: ShoppingBag,
  Gastos: Receipt,
  Balance: TrendingUp,
  'Ticket promedio': Ticket,
};

const GRILLA = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } },
};
const TARJETA = { hidden: { y: 20, opacity: 0 }, show: { y: 0, opacity: 1 } };

// El pie de FiestaCobra: qué muestra la tarjeta en pocas palabras y un punto de su color.
function PieDeTarjeta({ etiqueta, punto }: { etiqueta: string; punto: string }) {
  return (
    <div className="pt-3 md:pt-4 border-t border-slate-50 flex items-center justify-between gap-2">
      <span className="text-[9px] font-bold text-slate-400 uppercase leading-snug">
        {detalleDeTarjeta(etiqueta)}
      </span>
      <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${punto}`} />
    </div>
  );
}

/** Las tarjetas de numeros de FiestaCobra (Plan Reminder Pro): ventas, gastos, balance y ticket del mes. */
export function TarjetasDelMes({ items }: { items: NumeroDelMes[] }) {
  return (
    <motion.div
      variants={GRILLA}
      initial="hidden"
      animate="show"
      className="grid grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-3 md:gap-4"
    >
      {items.map((item) => {
        const Icono = ICONOS[item.etiqueta]!;
        const { borde, icono, punto } = colorDeTarjeta(item.etiqueta);
        return (
          <motion.div
            key={item.etiqueta}
            variants={TARJETA}
            className={`relative overflow-hidden rounded-xl border ${borde} bg-white p-4 md:p-6 flex flex-col ${SOMBRA_DE_INICIO}`}
          >
            {/* En el celular el número va debajo del ícono, a todo el ancho: a su lado, un monto de
                millones se partía en dos a 360 px (pedido 218). Desde sm queda al lado, como antes. */}
            <div className="relative z-10 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1">
              {/* Cada tarjeta es su propia lista de un dato: en una sola, el ícono y el pie quedaban
                  adentro y un lector de pantalla no la entendía (pedido 243). */}
              <dl className="contents">
                <dt className="col-start-1 row-start-1 self-center sm:self-start text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-tight">
                  {item.etiqueta}
                </dt>
                <dd className="col-start-1 row-start-2 col-span-2 sm:col-span-1 font-display text-xl sm:text-2xl 2xl:text-3xl font-bold tracking-tight text-slate-900 wrap-break-word">
                  {item.valor}
                </dd>
              </dl>
              <div
                className={`col-start-2 row-start-1 sm:row-span-2 shrink-0 rounded-lg p-1.5 md:p-2 ${icono} border ${borde}`}
              >
                <Icono size={18} aria-hidden="true" />
              </div>
            </div>
            <div className="mt-auto pt-4">
              <PieDeTarjeta etiqueta={item.etiqueta} punto={punto} />
            </div>
          </motion.div>
        );
      })}
    </motion.div>
  );
}
