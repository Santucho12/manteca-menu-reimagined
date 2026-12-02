import { CheckCircle2 } from 'lucide-react';
import { Paginado } from '@/components/bento/Filas';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import type { ListaDeGastos } from '@/lib/gastos/consultas';
import { cantidadDePaginas } from '@/lib/usuarios/presentacion';
import { TablaDePagados } from '../../gastos/Pagados';

type Props = {
  proveedorId: string;
  gastos: ListaDeGastos;
  /** Lo pagado sin lo anulado, que se ve tachado pero no cuenta (pedido 124). */
  cuantos: number;
};

/** Lo que se le pagó este año, de a 25, sin la columna Frecuencia: acá no dice nada. */
export function LoPagado({ proveedorId, gastos, cuantos }: Props) {
  return (
    <Bloque
      lleno
      titulo="Lo pagado este año"
      nota="Tocá uno para verlo en Gastos."
      icono={CheckCircle2}
      tono="bien"
      accion={<Chip tono="bien">{cuantos}</Chip>}
    >
      <TablaDePagados
        sinFrecuencia
        filas={gastos.filas}
        vacio="Todavía no se le pagó nada este año."
      />
      <div className="px-6 pb-4 pt-3 md:px-7">
        <Paginado
          pagina={gastos.pagina}
          ultima={cantidadDePaginas(gastos.total)}
          enlaceA={(pagina) => `/admin/proveedores/${proveedorId}?pagina=${pagina}`}
        />
      </div>
    </Bloque>
  );
}
