'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { useGuardar } from '@/lib/gastos/useGuardar';
import type { VentaEnCola } from '@/lib/vender/cola';
import { sacarYAvisar } from '@/lib/vender/useCola';
import { descartarLaVenta } from './acciones';

/** Descartar una venta sin mandar pide el motivo: queda en Auditoría con lo que llevaba. */
export function DescartarVenta({ venta, cerrar }: { venta: VentaEnCola; cerrar: () => void }) {
  const { clave, totalCentavos, detalle, cobradaEn, cobradaPor } = venta;
  const [motivo, setMotivo] = useState('');
  const { enviar, enviando, mensaje } = useGuardar(descartarLaVenta, () => sacarYAvisar(clave));
  const descartar = () =>
    enviar({ clave, totalCentavos, detalle, cobradaEn, cobradaPor: cobradaPor?.nombre, motivo });
  return (
    <div className="mt-3 space-y-3">
      <Entrada
        id={`motivo-${clave}`}
        etiqueta="Por qué la descartás"
        placeholder="Ej: la cobré de nuevo"
        maxLength={300}
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
      />
      <ErrorDeEnvio mensaje={mensaje} />
      <div className="flex flex-wrap gap-2">
        <Boton
          estilo="peligro"
          tamano="chico"
          icono={Trash2}
          disabled={motivo.trim().length < 3 || enviando}
          onClick={descartar}
        >
          Descartar la venta
        </Boton>
        <Boton tamano="chico" onClick={cerrar}>
          Volver
        </Boton>
      </div>
    </div>
  );
}
