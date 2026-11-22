import { diferenciaGrandeDeCaja, fondosDelRango, listarCierres } from '../caja/consultas';
import { sumarDias } from '../reportes/periodos';
import type { Cliente } from '../supabase/cliente';
import { conDiferenciaGrande, conFondoDistinto } from './cierresParaAvisar';
import { detalleDeCierres, detalleDeFondos } from './detallesDeAvisos';

const DIAS_DE_AVISO = 7;
const primeraFecha = (filas: { fecha: string }[]) => filas.map((f) => f.fecha).sort()[0] ?? null;

type Cierres = Parameters<typeof conDiferenciaGrande>[0];

function deFondo(cierres: Cierres, fondos: Map<string, number | null>) {
  const fondo = conFondoDistinto(cierres, fondos);
  return { cantidad: fondo.length, desde: primeraFecha(fondo), detalle: detalleDeFondos(fondo) };
}

/** Las diferencias grandes y los fondos distintos entre los cierres de la última semana. */
export function avisosDeCajaDe(
  cierres: Cierres,
  fondos: Map<string, number | null>,
  umbral: number,
) {
  const grandes = conDiferenciaGrande(cierres, umbral);
  const diferenciaGrande = {
    cantidad: grandes.length,
    desde: primeraFecha(grandes),
    umbralCentavos: umbral,
  };
  const datos = { diferenciaGrande, fondoDistinto: deFondo(cierres, fondos) };
  return { datos, detalles: { grande: detalleDeCierres(grandes) } };
}

/** Lo que Inicio avisa de la caja además de las diferencias: las grandes y el fondo distinto. */
export async function avisosDeCaja(cliente: Cliente, hoy: string) {
  const desde = sumarDias(hoy, -DIAS_DE_AVISO);
  const filtros = { desde, hasta: hoy, personaId: null, estado: null, anulados: false, pagina: 1 };
  const [lista, fondos, umbral] = await Promise.all([
    listarCierres(cliente, filtros),
    fondosDelRango(cliente, desde, hoy),
    diferenciaGrandeDeCaja(cliente),
  ]);
  return avisosDeCajaDe(lista.filas, fondos, umbral);
}
