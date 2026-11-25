'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { useEnvio } from '@/lib/formularios/useEnvio';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { esquemaCorreccion } from '@/lib/usuarios/esquemas';
import type { CuentaDeLaLista } from '@/lib/usuarios/pantalla';
import { corregirCuenta } from './acciones';

type Props = { cuenta: CuentaDeLaLista; alTerminar: () => void };

/** El nombre y el email de la cuenta, para corregirlos dentro de la misma tarjeta. */
export function FormularioDeCorreccion({ cuenta, alTerminar }: Props) {
  const { mensaje, enviar } = useEnvio(corregirCuenta, alTerminar);
  const {
    register: registrar,
    handleSubmit,
    formState,
  } = useForm({ resolver: zodResolver(esquemaCorreccion), defaultValues: cuenta });
  const registro = conValorInicial(registrar, cuenta);
  const { errors, isSubmitting } = formState;
  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="space-y-3">
      <Entrada
        id={`nombre-${cuenta.id}`}
        etiqueta="Nombre"
        error={errors.nombre?.message}
        {...registro('nombre')}
      />
      <Entrada
        id={`email-${cuenta.id}`}
        etiqueta="Email"
        type="email"
        error={errors.email?.message}
        {...registro('email')}
      />
      <ErrorDeEnvio mensaje={mensaje} />
      <div className="flex flex-wrap justify-end gap-2">
        <Boton tamano="chico" estilo="fantasma" onClick={alTerminar}>
          Cancelar
        </Boton>
        <Boton
          tamano="chico"
          estilo="principal"
          type="submit"
          icono={Check}
          disabled={isSubmitting}
        >
          Guardar
        </Boton>
      </div>
    </form>
  );
}
