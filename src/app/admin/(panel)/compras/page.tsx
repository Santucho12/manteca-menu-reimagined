import { Plus, ShoppingCart } from 'lucide-react';
import type { Metadata } from 'next';
import { BotonEnlace } from '@/components/bento/Botones';
import { Cifra } from '@/components/bento/Cifra';
import { Escena } from '@/components/bento/Escena';
import { Filtros, PildoraDeSeleccion } from '@/components/bento/Filtros';
import { Bloque, Grilla } from '@/components/bento/Grilla';
import { MesDeLaLista } from '@/components/bento/MesDeLaLista';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { listarCompras } from '@/lib/compras/consultas';
import { resumenDelMes } from '@/lib/compras/resumenDelMes';
import { enlaceDeCompras, filtrosDeCompras } from '@/lib/compras/nueva';
import { diaEnArgentina } from '@/lib/fechas';
import { esElMesDeHoy, nombreDelMes } from '@/lib/gastos/meses';
import { proveedoresParaElegir } from '@/lib/materia-prima/consultas';
import { ListaDeCompras } from './ListaDeCompras';
import { numerosDeCompras } from './numerosDeCompras';

export const metadata: Metadata = { title: 'Compras' };

type Parametros = { searchParams: Promise<{ mes?: string; proveedor?: string }> };

/** Compras (Santiago, 2026-11-30, pedido 199): lo que se le pidió a cada proveedor y su pago. */
export default async function Compras({ searchParams }: Parametros) {
  const hoy = diaEnArgentina(new Date());
  const filtros = filtrosDeCompras(await searchParams, hoy);
  const { datos } = await exigirPaginaYLeer('encargado', (c) =>
    Promise.all([listarCompras(c, filtros), proveedoresParaElegir(c, filtros.proveedorId)]),
  );
  const [compras, proveedores] = datos;
  const nueva = filtros.proveedorId
    ? `/admin/compras/nueva?proveedor=${filtros.proveedorId}`
    : '/admin/compras/nueva';
  const ocultos: Record<string, string> = esElMesDeHoy(filtros.mes, hoy)
    ? {}
    : { mes: filtros.mes };
  const opciones = proveedores.map((p) => ({ valor: p.id, texto: p.nombre }));
  return (
    <Escena
      titulo="Compras"
      subtitulo="Lo que le pedís a cada proveedor y cómo lo pagás."
      icono={ShoppingCart}
      ayuda="compras"
      acciones={
        <BotonEnlace href={nueva} estilo="principal" icono={Plus}>
          Nueva compra
        </BotonEnlace>
      }
    >
      <Grilla>
        {numerosDeCompras(resumenDelMes(compras, hoy)).map((numero) => (
          <Cifra key={numero.etiqueta} {...numero} />
        ))}
        <Bloque
          lleno
          titulo="Compras del mes"
          nota="Tocá una para verla, mandar el pedido, editarla o anularla."
          icono={ShoppingCart}
          tono="turquesa"
          accion={
            <MesDeLaLista
              mes={filtros.mes}
              hoy={hoy}
              enlace={(mes) => enlaceDeCompras({ ...filtros, mes }, hoy)}
            />
          }
        >
          <div className="px-6 pb-4 md:px-7">
            <Filtros accion="/admin/compras" ocultos={ocultos}>
              <PildoraDeSeleccion
                name="proveedor"
                etiqueta="Proveedor"
                valor={filtros.proveedorId ?? ''}
                opciones={[{ valor: '', texto: 'Todos los proveedores' }, ...opciones]}
              />
            </Filtros>
          </div>
          <ListaDeCompras
            compras={compras}
            hoy={hoy}
            vacio={`No hay compras en ${nombreDelMes(filtros.mes)}.`}
          />
        </Bloque>
      </Grilla>
    </Escena>
  );
}
