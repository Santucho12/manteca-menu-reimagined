import { useCallback, useState } from 'react';
import { conRespuesta } from '../formularios/conRespuesta';
import { useUnaVez } from '../formularios/useUnaVez';
import { cuantas } from '../reportes/ventas';
import type { Resultado } from '../resultado';
import type { CambioDePrecio } from './aumento';
import type { DatosDeAplicarAumento, DatosDeAumento } from './esquemas';

type Acciones = {
  ver: (datos: DatosDeAumento) => Promise<Resultado<CambioDePrecio[]>>;
  aplicar: (datos: DatosDeAplicarAumento) => Promise<Resultado<{ cantidad: number }>>;
};
type Vista = { datos: DatosDeAumento; cambios: CambioDePrecio[] };
type Estado = { vista: Vista | null; mensaje: string | null; listo: string | null };

const VACIO: Estado = { vista: null, mensaje: null, listo: null };

// Lo que se aplica es exactamente lo que se vio: los precios de antes salen de la vista previa.
function aplicacionDe({ datos, cambios }: Vista): DatosDeAplicarAumento {
  return { ...datos, precios: cambios.map((c) => ({ id: c.id, antesCentavos: c.montoCentavos })) };
}

function despuesDeAplicar(resultado: Resultado<{ cantidad: number }>, vista: Vista): Estado {
  if (!resultado.ok) return { ...VACIO, vista, mensaje: resultado.mensaje };
  const { cantidad } = resultado.datos;
  const verbo = cantidad === 1 ? 'actualizó' : 'actualizaron';
  return { ...VACIO, listo: `Listo: se ${verbo} ${cuantas(cantidad, 'precio', 'precios')}.` };
}

function despuesDeVer(resultado: Resultado<CambioDePrecio[]>, datos: DatosDeAumento): Estado {
  if (!resultado.ok) return { ...VACIO, mensaje: resultado.mensaje };
  return { ...VACIO, vista: { datos, cambios: resultado.datos } };
}

/** La vista previa del aumento y su aplicacion. Un doble toque no lo aplica dos veces. */
export function useAumento(acciones: Acciones) {
  const [estado, setEstado] = useState<Estado>(VACIO);
  const { enviando, unaVez } = useUnaVez();
  const { vista } = estado;
  const ver = (datos: DatosDeAumento) =>
    unaVez(async () =>
      setEstado(despuesDeVer(await conRespuesta(() => acciones.ver(datos)), datos)),
    );
  const aplicar = () =>
    unaVez(async () => {
      if (!vista) return;
      const resultado = await conRespuesta(() => acciones.aplicar(aplicacionDe(vista)));
      setEstado(despuesDeAplicar(resultado, vista));
    });
  const descartar = useCallback(() => setEstado((e) => ({ ...e, vista: null })), []);
  return { ...estado, cambios: vista?.cambios ?? null, enviando, ver, aplicar, descartar };
}
