import type { Metadata } from 'next';
import { ReceiptText, Wallet } from 'lucide-react';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Ficha, Fila, Filas, Monto } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import { listarNotasDeCredito, saldosAFavor } from '@/lib/proveedores/notasDeCredito';

export const metadata: Metadata = { title: 'Notas de crédito' };

// Todas las notas de crédito y lo que queda a favor (Santiago, 2026-12-10, pedido 220).
export default async function NotasDeCredito() {
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([listarNotasDeCredito(c), saldosAFavor(c)]),
  );
  const [notas, saldos] = datos;
  const aFavor = [...saldos.values()].reduce((suma, s) => suma + s, 0);
  return (
    <Escena
      titulo="Notas de crédito"
      subtitulo="Lo que te acreditaron los proveedores y lo que te queda a favor para pagarles."
      icono={ReceiptText}
      arriba={<Volver href="/admin/proveedores">Proveedores</Volver>}
    >
      <Grilla>
        <Cifra
          ancho="tercio"
          etiqueta="Saldo a favor"
          valor={formatearPesos(aFavor)}
          icono={Wallet}
          tono={aFavor > 0 ? 'bien' : 'apagado'}
        />
        <Bloque lleno titulo="Las notas" icono={ReceiptText} tono="bien">
          {notas.length === 0 ? (
            <p className="px-4 text-sm text-slate-500">Todavía no cargaste notas de crédito.</p>
          ) : (
            <Filas etiqueta="Notas de crédito">
              {notas.map((n) => (
                <Fila
                  key={n.id}
                  href={`/admin/proveedores/${n.proveedorId}`}
                  ficha={<Ficha icono={ReceiptText} tono="bien" />}
                  titulo={n.proveedor}
                  detalle={`${fechaParaMostrar(n.fecha)}${n.numero ? ` · ${n.numero}` : ''}`}
                  derecha={
                    <Monto
                      valor={formatearPesos(n.montoCentavos)}
                      nota={`A favor hoy: ${formatearPesos(saldos.get(n.proveedorId) ?? 0)}`}
                    />
                  }
                />
              ))}
            </Filas>
          )}
        </Bloque>
      </Grilla>
    </Escena>
  );
}
