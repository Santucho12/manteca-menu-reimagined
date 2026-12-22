import { horaYDia } from '@/lib/auditoria/textos';
import { diaEnArgentina } from '@/lib/fechas';

type Datos = {
  /** La pantalla se abrió sin internet: lo que se ve es lo guardado. */
  abiertaSinConexion: boolean;
  /** Cuándo se armó lo que se ve, o cuándo se cortó la conexión con la pantalla abierta. */
  desde: string;
  ahora: Date;
};

const DETALLE =
  'Las ventas se cobran igual y se mandan solas cuando vuelve internet. Lo demás se guarda recién con conexión.';

/** El aviso de arriba sin internet (pedido 247): de cuándo es lo que se ve o desde cuándo se cortó. */
export function textoSinConexion({ abiertaSinConexion, desde, ahora }: Datos) {
  const { hora, dia } = horaYDia(desde);
  const deHoy = diaEnArgentina(new Date(desde)) === diaEnArgentina(ahora);
  const cuando = deHoy ? `las ${hora}` : `el ${dia} a las ${hora}`;
  const titulo = abiertaSinConexion
    ? `Sin conexión: lo que ves es ${deHoy ? `de las ${hora}` : `del ${dia} a las ${hora}`}.`
    : `Sin conexión desde ${cuando}.`;
  return { titulo, detalle: DETALLE };
}
