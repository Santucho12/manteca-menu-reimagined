import type { Metadata } from 'next';
import { Banknote, History, Plus } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { misCierresDeLaSesion } from '@/lib/caja/consultas';
import { categoriasDeGastoParaCaja, movimientosDelTurno } from '@/lib/caja/consultasDeTurnos';
import { cantidadDeResultados } from '@/lib/panel/lista';
import { FilasDeCierres } from '../FilasDeCierres';
import { TurnoAbierto } from '../TurnoAbierto';

export const metadata: Metadata = { title: 'Mis cierres' };

export default async function MisCierres() {
  const { datos } = await exigirPaginaYLeer('caja', async (cliente) => {
    const [filas, movimientos, categorias] = await Promise.all([
      misCierresDeLaSesion(cliente),
      movimientosDelTurno(cliente),
      categoriasDeGastoParaCaja(cliente),
    ]);
    return { filas, movimientos, categorias };
  });
  const { filas, movimientos, categorias } = datos;
  return (
    <Escena
      titulo="Mis cierres"
      subtitulo="Los cierres que cargaste."
      icono={History}
      acciones={
        <BotonEnlace href="/admin/caja" estilo="principal" icono={Plus}>
          Cargar cierre
        </BotonEnlace>
      }
      ayuda="caja"
    >
      <TurnoAbierto movimientos={movimientos} categorias={categorias} />
      <Bloque
        lleno
        titulo="Tus cierres"
        icono={Banknote}
        tono="violeta"
        accion={<Chip>{cantidadDeResultados(filas.length)}</Chip>}
      >
        <FilasDeCierres filas={filas} />
      </Bloque>
    </Escena>
  );
}
