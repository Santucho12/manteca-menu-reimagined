import type { Metadata } from 'next';
import { Banknote, History, Plus } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Bloque } from '@/components/bento/Grilla';
import { Chip } from '@/components/bento/Pildoras';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import { chipDeCierres } from '@/lib/caja/cierresDelLocal';
import { cierresDelLocal } from '@/lib/caja/consultas';
import { categoriasDeGastoParaCaja, movimientosDelTurno } from '@/lib/caja/consultasDeTurnos';
import { puedeAnotar } from '@/lib/caja/turnos';
import { diaEnArgentina } from '@/lib/fechas';
import { estadoDelMostrador } from '@/lib/vender/consultas';
import { FilasDeCierres } from '../FilasDeCierres';
import { TurnoAbierto } from '../TurnoAbierto';

export const metadata: Metadata = { title: 'Cierres' };

export default async function Cierres() {
  const hoy = diaEnArgentina(new Date());
  const { datos } = await exigirPaginaYLeer('caja', async (cliente) => {
    const [filas, movimientos, categorias, mostrador] = await Promise.all([
      cierresDelLocal(cliente, hoy),
      movimientosDelTurno(cliente),
      categoriasDeGastoParaCaja(cliente),
      estadoDelMostrador(cliente),
    ]);
    return { filas, movimientos, categorias, mostrador };
  });
  const { filas, movimientos, categorias, mostrador } = datos;
  return (
    <Escena
      titulo="Cierres"
      subtitulo="Los del local: los tuyos y los de los demás."
      icono={History}
      acciones={
        <BotonEnlace href="/admin/caja" estilo="principal" icono={Plus}>
          Cargar cierre
        </BotonEnlace>
      }
      ayuda="caja"
    >
      <TurnoAbierto
        movimientos={movimientos}
        categorias={categorias}
        abierto={puedeAnotar(mostrador)}
      />
      <Bloque
        lleno
        titulo="Cierres del local"
        icono={Banknote}
        tono="violeta"
        accion={<Chip>{chipDeCierres(filas.length)}</Chip>}
      >
        <FilasDeCierres filas={filas} />
      </Bloque>
    </Escena>
  );
}
