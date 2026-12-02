'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { BotonDeAcceso } from '@/components/formularios/Acceso';
import { AvisoDeError } from '@/components/formularios/AvisoDeError';
import { CampoContrasena } from '@/components/formularios/CampoContrasena';
import { useEnvio } from '@/lib/formularios/useEnvio';
import { esquemaCambioObligado } from '@/lib/usuarios/esquemas';
import { guardarContrasenaNueva } from './acciones';

export function FormularioCambioObligado() {
  const router = useRouter();
  const { mensaje, enviar } = useEnvio(guardarContrasenaNueva, () => router.replace('/admin'));
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(esquemaCambioObligado),
    defaultValues: { nueva: '', repetida: '' },
  });
  const { errors, isSubmitting } = formState;
  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="space-y-[22px]">
      <CampoContrasena
        id="nueva"
        etiqueta="Contraseña nueva"
        autoComplete="new-password"
        placeholder="Al menos 6 caracteres"
        variante="ingreso"
        error={errors.nueva?.message}
        {...register('nueva')}
      />
      <CampoContrasena
        id="repetida"
        etiqueta="Repetí la contraseña"
        autoComplete="new-password"
        placeholder="La misma de arriba"
        variante="ingreso"
        error={errors.repetida?.message}
        {...register('repetida')}
      />
      {mensaje ? <AvisoDeError mensaje={mensaje} variante="caja" /> : null}
      <BotonDeAcceso enviando={isSubmitting}>Guardar contraseña</BotonDeAcceso>
    </form>
  );
}
