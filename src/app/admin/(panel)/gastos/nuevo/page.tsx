import type { Metadata } from 'next';
import { Receipt } from 'lucide-react';
import { Escena } from '@/components/bento/Escena';
import { Volver } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { diaEnArgentina } from '@/lib/fechas';
import { opcionesDeGasto } from '@/lib/gastos/consultas';
import type { DatosDeCarga } from '@/lib/gastos/esquemas';
import { categoriasSinMercaderia } from '@/lib/gastos/sinMercaderia';
import { FormularioDeGasto } from '../FormularioDeGasto';

export const metadata: Metadata = { title: 'Cargar gasto' };

const inicialDeUnGasto = (hoy: string): DatosDeCarga => ({
  fecha: hoy,
  categoriaId: '',
  monto: '',
  descripcion: '',
  proveedorId: '',
  // Vacío a propósito: la persona elige cómo pagó, el formulario no lo supone.
  medioDePago: '' as DatosDeCarga['medioDePago'],
  comprobante: '',
  seRepite: 'no',
  yaPagado: 'si',
  // Una clave por formulario abierto: guardar dos veces el mismo gasto no lo duplica.
  clave: crypto.randomUUID(),
});

/** Cargar gasto: lo que pagaste. La mercadería se carga en Compras (pedido 199). */
export default async function NuevoGasto() {
  const { datos: opciones } = await exigirPaginaYLeer('encargado', opcionesDeGasto);
  const hoy = diaEnArgentina(new Date());
  return (
    <Escena
      titulo="Cargar gasto"
      subtitulo="Anotá lo que pagaste. Si se repite, se carga solo. La mercadería va en Compras."
      icono={Receipt}
      arriba={<Volver href="/admin/gastos">Gastos</Volver>}
      ayuda="gastos"
    >
      <FormularioDeGasto
        inicial={inicialDeUnGasto(hoy)}
        hoy={hoy}
        categorias={categoriasSinMercaderia(opciones.categorias)}
        proveedores={opciones.proveedores}
      />
    </Escena>
  );
}
