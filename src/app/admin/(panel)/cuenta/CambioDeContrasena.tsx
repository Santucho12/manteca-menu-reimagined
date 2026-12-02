'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, KeyRound, Save } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Contrasena } from '@/components/bento/Contrasena';
import { Bloque } from '@/components/bento/Grilla';
import { useEnvio } from '@/lib/formularios/useEnvio';
import { esquemaCambioDeContrasena } from '@/lib/usuarios/esquemas';
import { cambiarMiContrasena } from './acciones';

/** Cambiar la propia contraseña: la actual y la nueva; al guardar, el formulario se vacía. */
export function CambioDeContrasena() {
  const { register, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(esquemaCambioDeContrasena),
    defaultValues: { actual: '', nueva: '' },
  });
  const { mensaje, listo, enviar } = useEnvio(cambiarMiContrasena, () => reset());
  const { errors, isSubmitting } = formState;
  return (
    <Bloque
      ancho="dosTercios"
      titulo="Cambiar la contraseña"
      nota="Primero la que usás hoy, después la nueva."
      icono={KeyRound}
      tono="violeta"
    >
      <form onSubmit={handleSubmit(enviar)} noValidate className="grid gap-4 md:grid-cols-2">
        <Contrasena
          id="actual"
          etiqueta="Contraseña actual"
          autoComplete="current-password"
          error={errors.actual?.message}
          {...register('actual')}
        />
        <Contrasena
          id="nueva"
          etiqueta="Contraseña nueva"
          autoComplete="new-password"
          error={errors.nueva?.message}
          {...register('nueva')}
        />
        <div className="space-y-3 md:col-span-2">
          <ErrorDeEnvio mensaje={mensaje} />
          {listo ? (
            <p
              role="status"
              className="flex items-center gap-1.5 text-sm font-semibold text-emerald-700"
            >
              <CheckCircle2 size={16} aria-hidden="true" /> Contraseña cambiada.
            </p>
          ) : null}
          <Boton type="submit" estilo="principal" icono={Save} disabled={isSubmitting}>
            {isSubmitting ? 'Guardando...' : 'Guardar contraseña'}
          </Boton>
        </div>
      </form>
    </Bloque>
  );
}
