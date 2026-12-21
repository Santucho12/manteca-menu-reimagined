import type { Metadata } from 'next';
import { Calculator, CheckCircle2, LogOut, UserRound } from 'lucide-react';
import { BotonDeVuelta } from '@/components/bento/BotonDeVuelta';
import { Boton } from '@/components/bento/Botones';
import { Escena } from '@/components/bento/Escena';
import { Aviso } from '@/components/bento/Pildoras';
import { puedeEntrar } from '@/lib/acceso/estados';
import { exigirPaginaYLeer } from '@/lib/acceso/servidor';
import {
  cierreACargar,
  controlesEnCero,
  MEDIOS_EN_CERO,
  QUEDA_EN_CERO,
} from '@/lib/caja/cierreACargar';
import { cierreCargadoDe, textoDeCierreCargado } from '@/lib/caja/cierreCargado';
import { fechaDelFondoSugerido, fondoSugerido } from '@/lib/caja/consultas';
import { categoriasDeGastoParaCaja, movimientosDelTurno } from '@/lib/caja/consultasDeTurnos';
import type { DatosDeCierre } from '@/lib/caja/esquemas';
import { avisoDelFondo } from '@/lib/caja/fondo';
import { renglonesDelTurno } from '@/lib/caja/movimientos';
import { diaEnArgentina } from '@/lib/fechas';
import { montoParaEditar } from '@/lib/gastos/plata';
import type { Cliente } from '@/lib/supabase/cliente';
import { unValor } from '@/lib/usuarios/presentacion';
import { estadoDelMostrador, tiposParaVender } from '@/lib/vender/consultas';
import { SinMandar } from '../vender/SinMandar';
import { Carga } from './Carga';

export const metadata: Metadata = { title: 'Cargar cierre' };

type Parametros = Promise<Record<string, string | string[] | undefined>>;
type Pedido = { fecha?: string; turno?: string };

// El cierre que se carga sale del estado del mostrador, y con él su fondo sugerido.
async function leerLaCarga(cliente: Cliente, pedido: Pedido, hoy: string) {
  const { fecha, turno } = cierreACargar(pedido, hoy, await estadoDelMostrador(cliente));
  const [cargado, fondo, diaDelFondo, tipos, movimientos, categorias] = await Promise.all([
    cierreCargadoDe(cliente, fecha, turno),
    fondoSugerido(cliente, fecha, turno),
    fechaDelFondoSugerido(cliente, fecha, turno),
    tiposParaVender(cliente),
    movimientosDelTurno(cliente, fecha, turno),
    categoriasDeGastoParaCaja(cliente),
  ]);
  const controlados = tipos
    .filter((t) => t.seControla)
    .map((t) => ({ canalId: t.id, nombre: t.nombre }));
  const renglones = renglonesDelTurno(movimientos);
  return { fecha, turno, cargado, fondo, diaDelFondo, controlados, renglones, categorias };
}

const inicialDe = (d: Awaited<ReturnType<typeof leerLaCarga>>): DatosDeCierre => ({
  fecha: d.fecha,
  turno: d.turno === 1 ? '1' : '2',
  fondoInicial: d.fondo === null ? '' : montoParaEditar(d.fondo),
  ...MEDIOS_EN_CERO,
  ...QUEDA_EN_CERO,
  comentario: '',
  retiros: d.renglones.retiros,
  ingresos: d.renglones.ingresos,
  gastos: d.renglones.gastos,
  vistos: d.renglones.vistos,
  controles: controlesEnCero(d.controlados),
});

// El cierre queda a nombre de la sesión: si carga otra persona, sale y entra con su cuenta.
const CambiarDePersona = () => (
  <form action="/admin/salir" method="post">
    <Boton type="submit" icono={LogOut}>
      ¿No sos vos?
    </Boton>
  </form>
);

export default async function CargarCierre({ searchParams }: { searchParams: Parametros }) {
  const hoy = diaEnArgentina(new Date());
  const parametros = await searchParams;
  const pedido = { fecha: unValor(parametros.fecha), turno: unValor(parametros.turno) };
  const { perfil, estado, datos } = await exigirPaginaYLeer('caja', (cliente) =>
    leerLaCarga(cliente, pedido, hoy),
  );
  const corrige = puedeEntrar(estado, 'encargado');
  return (
    <Escena
      titulo="Cargar cierre"
      subtitulo="Contá lo que hay en la caja al terminar el turno."
      icono={Calculator}
      acciones={
        <>
          <BotonDeVuelta href={corrige ? '/admin/caja/control' : '/admin/caja/mis-cierres'}>
            Volver a cierres
          </BotonDeVuelta>
          <CambiarDePersona />
        </>
      }
      ayuda="caja"
    >
      <SinMandar
        quien={{ id: perfil.id, nombre: perfil.nombre }}
        nota="Todavía no cuentan para la caja: esperá a que entren antes de guardar el cierre."
      />
      {datos.cargado ? (
        <YaCargado turno={datos.turno} fecha={datos.fecha} id={datos.cargado} corrige={corrige} />
      ) : (
        <Formulario datos={datos} perfil={perfil} hoy={hoy} />
      )}
    </Escena>
  );
}

type Datos = Awaited<ReturnType<typeof leerLaCarga>>;

// Con el cierre de ese turno ya cargado no se ofrece otro: se lo puede ver o corregir desde su ficha.
function YaCargado(props: { turno: 1 | 2; fecha: string; id: string; corrige: boolean }) {
  return (
    <Aviso icono={CheckCircle2}>
      <strong className="text-slate-900">{textoDeCierreCargado(props.turno, props.fecha)}</strong>{' '}
      {props.corrige
        ? 'Si hay que corregirlo, abrilo y editalo.'
        : 'Si hay que corregirlo, avisale al encargado o al admin.'}{' '}
      <a href={`/admin/caja/cierres/${props.id}`} className="font-semibold underline">
        Ver el cierre
      </a>
    </Aviso>
  );
}

function Formulario({
  datos,
  perfil,
  hoy,
}: {
  datos: Datos;
  perfil: { nombre: string };
  hoy: string;
}) {
  return (
    <>
      <Aviso icono={UserRound}>
        Lo cargás como <strong className="text-slate-900">{perfil.nombre}</strong>: el cierre queda
        a tu nombre.
      </Aviso>
      <Carga
        key={`${datos.fecha}-${datos.turno}`}
        hoy={hoy}
        inicial={inicialDe(datos)}
        avisoDelFondo={avisoDelFondo(datos.diaDelFondo, datos.fecha)}
        tipos={datos.controlados}
        categorias={datos.categorias}
      />
    </>
  );
}
