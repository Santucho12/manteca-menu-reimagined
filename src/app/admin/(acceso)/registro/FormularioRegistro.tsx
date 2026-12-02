'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { BotonDeAcceso } from '@/components/formularios/Acceso';
import { AvisoDeError } from '@/components/formularios/AvisoDeError';
import { Campo } from '@/components/formularios/Campo';
import { CampoContrasena } from '@/components/formularios/CampoContrasena';
import { useEnvio } from '@/lib/formularios/useEnvio';
import { esquemaRegistro } from '@/lib/usuarios/esquemas';
import { registrarse } from './acciones';

export function FormularioRegistro() {
  const router = useRouter();
  const { mensaje, enviar } = useEnvio(registrarse, () => router.replace('/admin'));
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(esquemaRegistro),
    defaultValues: { nombre: '', email: '', contrasena: '', repetida: '' },
  });
  const { errors, isSubmitting } = formState;
  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className="space-y-[22px]">
      <Campo
        id="nombre"
        etiqueta="Nombre"
        autoComplete="name"
        placeholder="Tu nombre"
        variante="ingreso"
        error={errors.nombre?.message}
        {...register('nombre')}
      />
      <Campo
        id="email"
        etiqueta="Email"
        type="email"
        autoComplete="email"
        placeholder="email@ejemplo.com"
        variante="ingreso"
        error={errors.email?.message}
        {...register('email')}
      />
      {/* Las dos contraseñas van aparte, para que se lean como un par. */}
      <div className="space-y-[22px] border-t border-slate-200 pt-[26px]">
        <CampoContrasena
          id="contrasena"
          etiqueta="Contraseña"
          autoComplete="new-password"
          placeholder="Al menos 6 caracteres"
          variante="ingreso"
          error={errors.contrasena?.message}
          {...register('contrasena')}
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
      </div>
      {mensaje ? <AvisoDeError mensaje={mensaje} variante="caja" /> : null}
      <BotonDeAcceso enviando={isSubmitting}>Crear cuenta</BotonDeAcceso>
    </form>
  );
}
