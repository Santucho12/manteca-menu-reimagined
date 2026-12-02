import { ExternalLink, FileText, Zap } from 'lucide-react';
import { BotonEnlace } from '@/components/bento/Botones';
import { Bloque } from '@/components/bento/Grilla';
import type { FilaDeTabla } from '@/lib/auditoria/detalle';
import { enlaceDe, type RegistroDeAuditoria } from '@/lib/auditoria/textos';

/** Si el dato tiene pantalla, ir a verlo. */
export function BotonesDelRegistro({ registro }: { registro: RegistroDeAuditoria }) {
  const enlace = enlaceDe(registro);
  if (!enlace) return null;
  return (
    <BotonEnlace href={enlace} icono={ExternalLink}>
      Ver el dato
    </BotonEnlace>
  );
}

function Frases({ frases }: { frases: string[] }) {
  return (
    <ul className="space-y-2 px-6 pb-6 text-sm text-slate-700 md:px-7">
      {frases.map((frase) => (
        <li key={frase} className="wrap-break-word">
          {frase}
        </li>
      ))}
    </ul>
  );
}

/** Lo que se hizo, con los datos. */
export function Relato({ frases }: { frases: string[] }) {
  if (frases.length === 0) return null;
  return (
    <Bloque titulo="Qué se hizo" icono={FileText} tono="violeta">
      <Frases frases={frases} />
    </Bloque>
  );
}

/** En qué repercutió: qué otras partes del sistema cambian por eso. */
export function Repercusion({ frases }: { frases: string[] }) {
  if (frases.length === 0) return null;
  return (
    <Bloque titulo="En qué repercutió" icono={Zap} tono="violeta">
      <Frases frases={frases} />
    </Bloque>
  );
}

/** Lo que se cargó, en tabla: un concepto por fila. */
export function TablaDeLoCargado({ filas }: { filas: FilaDeTabla[] }) {
  return (
    <Bloque titulo="Qué se hizo" nota="Se cargó el cierre." icono={FileText} tono="violeta">
      <table className="mx-6 mb-6 w-[calc(100%-3rem)] text-sm md:mx-7 md:w-[calc(100%-3.5rem)]">
        <tbody className="divide-y divide-slate-100">
          {filas.map(({ concepto, valores }) => (
            <tr key={concepto}>
              <th
                scope="row"
                className="w-1/3 py-2 pr-4 text-left align-top font-semibold text-slate-500"
              >
                {concepto}
              </th>
              <td className="py-2 text-slate-800">
                {valores.map((valor, i) => (
                  <span key={i} className="block tabular-nums">
                    {valor}
                  </span>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Bloque>
  );
}
