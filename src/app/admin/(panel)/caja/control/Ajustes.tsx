'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Save, Settings } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Ventana } from '@/components/bento/Ventana';
import { esquemaDeAjustes, type AjustesDeCaja } from '@/lib/caja/ajustes';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { guardarAjustes } from './guardarAjustes';
import { DiferenciaAceptada, DiferenciaGrande, HorasDeCierre } from './PartesDeAjustes';

function Formulario({ inicial }: { inicial: AjustesDeCaja }) {
  const [guardados, setGuardados] = useState(false);
  const guardado = useGuardar(guardarAjustes, () => setGuardados(true));
  const { register, handleSubmit, formState } = useForm<AjustesDeCaja>({
    resolver: zodResolver(esquemaDeAjustes),
    defaultValues: inicial,
  });
  const registro = conValorInicial(register, inicial);
  const { errors } = formState;
  const guardar = (datos: AjustesDeCaja) => {
    setGuardados(false);
    return guardado.enviar(datos);
  };
  return (
    <form onSubmit={handleSubmit(guardar)} noValidate className="space-y-4">
      <HorasDeCierre registro={registro} errors={errors} />
      <DiferenciaAceptada registro={registro} errors={errors} />
      <DiferenciaGrande registro={registro} errors={errors} />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      <Boton
        type="submit"
        estilo="principal"
        tamano="grande"
        ancho
        icono={Save}
        disabled={guardado.enviando}
      >
        {guardado.enviando ? 'Guardando...' : 'Guardar ajustes'}
      </Boton>
      {guardados ? (
        <p
          role="status"
          className="flex items-center justify-center gap-1.5 text-[13px] font-semibold text-emerald-700"
        >
          <CheckCircle2 size={15} aria-hidden="true" /> Ajustes guardados.
        </p>
      ) : null}
    </form>
  );
}

/** Lo que casi no se toca, detrás de un botón: horas de cierre, diferencia aceptada y diferencia grande. */
export function Ajustes({ inicial }: { inicial: AjustesDeCaja }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <Boton icono={Settings} onClick={() => setAbierta(true)}>
        Ajustes de caja
      </Boton>
      <Ventana
        abierta={abierta}
        cerrar={() => setAbierta(false)}
        titulo="Ajustes de caja"
        icono={Settings}
        ancha
      >
        <Formulario inicial={inicial} />
      </Ventana>
    </>
  );
}
