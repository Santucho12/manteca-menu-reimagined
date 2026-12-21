import type { Metadata } from 'next';
import { categoriasSinMercaderia } from '@/lib/gastos/sinMercaderia';
import { CalendarCheck, Receipt, Repeat } from 'lucide-react';
import { notFound } from 'next/navigation';
import { Escena } from '@/components/bento/Escena';
import { Ficha, Fila, Monto } from '@/components/bento/Filas';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { Aviso, Chip, Volver } from '@/components/bento/Pildoras';
import { Tabla, type Columna } from '@/components/bento/Tabla';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaDeLaSemana } from '@/lib/caja/diaDeLaSemana';
import { diaEnArgentina } from '@/lib/fechas';
import {
  opcionesDeGasto,
  pagosDelRecurrente,
  recurrentePorId,
  type PagoDelRecurrente,
} from '@/lib/gastos/consultas';
import { datosDeFijoParaEditar } from '@/lib/gastos/esquemas';
import { fechaCorta } from '@/lib/gastos/filas';
import { proximoYaAnotado } from '@/lib/gastos/fijos';
import { vencimientosTomados } from '@/lib/gastos/pagos';
import { fechaParaMostrar } from '@/lib/gastos/pantalla';
import { formatearPesos } from '@/lib/plata';
import type { Cliente } from '@/lib/supabase/cliente';
import { EstadoDelFijo } from '../EstadoDelFijo';
import { FormularioDeFijo } from '../FormularioDeFijo';

export const metadata: Metadata = { title: 'Gasto fijo' };

const COLUMNAS: Columna<PagoDelRecurrente>[] = [
  {
    titulo: 'Fecha',
    celda: (p) => (
      <span className="leading-tight">
        <span className="block tabular-nums">{fechaParaMostrar(p.fecha)}</span>
        <span className="block text-xs font-normal capitalize text-slate-400">
          {diaDeLaSemana(p.fecha)}
        </span>
      </span>
    ),
  },
  {
    titulo: 'Estado',
    celda: (p) => (p.anulado ? <Chip>Anulado</Chip> : <Chip tono="bien">Pagado</Chip>),
  },
  {
    titulo: 'Monto',
    celda: (p) => (
      <span
        className={
          p.anulado
            ? 'tabular-nums text-slate-400 line-through'
            : 'font-semibold tabular-nums text-slate-900'
        }
      >
        {formatearPesos(p.monto_centavos)}
      </span>
    ),
  },
];

/** Los últimos seis pagos del fijo, para ver qué se pagó. Lo que falta está en Próximos pagos. */
function PagosDelFijo({ pagos }: { pagos: PagoDelRecurrente[] }) {
  return (
    <Bloque
      lleno
      ancho="dosTercios"
      titulo="Pagos"
      nota="Los últimos seis."
      icono={Receipt}
      tono="bien"
    >
      {pagos.length === 0 ? (
        <p className="mx-6 mb-4 rounded-[20px] bg-slate-50 px-5 py-10 text-center text-sm text-slate-500 md:mx-7">
          Todavía no se pagó ninguno.
        </p>
      ) : (
        <Tabla
          etiqueta="Pagos del fijo"
          filas={pagos}
          clave={(p) => p.id}
          columnas={COLUMNAS}
          enlace={(p) => `/admin/gastos/${p.id}`}
          apagada={(p) => p.anulado}
          tarjeta={(p) => {
            const { dia, mes } = fechaCorta(p.fecha);
            return (
              <Fila
                href={`/admin/gastos/${p.id}`}
                apagada={p.anulado}
                ficha={<Ficha arriba={dia} abajo={mes} tono={p.anulado ? 'apagado' : 'bien'} />}
                titulo={fechaParaMostrar(p.fecha)}
                detalle={p.anulado ? 'Anulado' : 'Pagado'}
                derecha={<Monto valor={formatearPesos(p.monto_centavos)} tachado={p.anulado} />}
              />
            );
          }}
        />
      )}
    </Bloque>
  );
}

const leer = (id: string) => (cliente: Cliente) =>
  Promise.all([recurrentePorId(cliente, id), opcionesDeGasto(cliente)]);

export default async function FichaDeFijo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { cliente, datos } = await exigirPaginaYLeer('encargado', leer(id));
  const [fijo, opciones] = datos;
  if (!fijo) notFound();
  const hoy = diaEnArgentina(new Date());
  const [pagos, tomados] = await Promise.all([
    pagosDelRecurrente(cliente, fijo.id),
    vencimientosTomados(cliente, hoy),
  ]);
  const yaAnotado = fijo.activo ? proximoYaAnotado(fijo, hoy, tomados) : null;
  return (
    <Escena
      titulo={fijo.descripcion ?? 'Gasto fijo'}
      subtitulo={fijo.activo ? 'Se carga solo cada vez que toca.' : 'Pausado: no se carga.'}
      icono={Repeat}
      arriba={<Volver href="/admin/gastos">Gastos</Volver>}
      ayuda="fijos"
    >
      {yaAnotado ? <Aviso icono={CalendarCheck}>{yaAnotado}</Aviso> : null}
      <FormularioDeFijo
        id={fijo.id}
        inicial={datosDeFijoParaEditar(fijo, hoy)}
        hoy={hoy}
        estado={<EstadoDelFijo id={fijo.id} activo={fijo.activo} />}
        {...opciones}
        categorias={categoriasSinMercaderia(opciones.categorias, fijo.categoria_id)}
      />
      <Grilla>
        <PagosDelFijo pagos={pagos} />
      </Grilla>
    </Escena>
  );
}
