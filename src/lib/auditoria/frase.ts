import { datoDelRegistro, nombreDelDato, personaDe, resumenDe } from './textos';
import type { Nombres, RegistroDeAuditoria } from './textos';

const VERBOS: Record<string, string> = {
  alta: 'cargó',
  cambio: 'cambió',
  anulacion: 'anuló',
  desactivacion: 'desactivó',
  reactivacion: 'reactivó',
};

/** Lo que pasó, en una frase: «Ana anuló: Venta. Motivo: Error de carga.» */
export function fraseDe(registro: RegistroDeAuditoria, nombres: Nombres): string {
  const quien = personaDe(registro.usuario_id, nombres);
  if (registro.accion === 'reseteo_de_contrasena') return `${quien} reseteó una contraseña.`;
  if (registro.accion === 'cambio_de_contrasena') return `${quien} cambió su contraseña.`;
  const { dato } = datoDelRegistro(registro);
  const nombre = nombreDelDato(registro, nombres);
  if (registro.accion === 'importacion') {
    return `${quien} subió el Excel de Fudo${nombre ? `: ${nombre}` : ''}.`;
  }
  const verbo = VERBOS[registro.accion] ?? registro.accion;
  const campos = resumenDe(registro);
  const que = `${dato}${nombre ? ` · ${nombre}` : ''}${campos ? ` (${campos})` : ''}`;
  const motivo = registro.motivo ? ` Motivo: ${registro.motivo}.` : '';
  return `${quien} ${verbo}: ${que}.${motivo}`;
}
