'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Boton, BotonEnlace } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio } from '@/components/bento/Campos';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { useGuardar } from '@/lib/gastos/useGuardar';
import { esquemaCanal } from '@/lib/ventas/esquemas';
import { crearCanalDesdeElPanel, editarCanalDesdeElPanel } from '../acciones';

type Datos = z.infer<typeof esquemaCanal>;

/** Sin id suma un tipo de venta y queda vacío para el siguiente; con id lo renombra. */
export function FormularioDeCanal({ id, inicial = '' }: { id?: string; inicial?: string }) {
  const router = useRouter();
  const valores = { nombre: inicial };
  const { register, handleSubmit, reset, formState } = useForm<Datos>({
    resolver: zodResolver(esquemaCanal),
    defaultValues: valores,
  });
  const registro = conValorInicial(register, valores);
  const guardar = (datos: Datos) =>
    id ? editarCanalDesdeElPanel({ ...datos, id }) : crearCanalDesdeElPanel(datos);
  const guardado = useGuardar(guardar, () => {
    if (id) return router.push('/admin/ventas/canales');
    reset({ nombre: '' });
    router.refresh();
  });
  return (
    <form onSubmit={handleSubmit(guardado.enviar)} noValidate className="space-y-4">
      <Entrada
        id="nombre"
        etiqueta={id ? 'Nombre' : 'Nombre del tipo de venta nuevo'}
        placeholder="Ej: Pedidos Ya, Mayorista"
        error={formState.errors.nombre?.message}
        {...registro('nombre')}
      />
      <ErrorDeEnvio mensaje={guardado.mensaje} />
      {id ? (
        <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
          <BotonEnlace href="/admin/ventas/canales" estilo="cancelar">
            Cancelar
          </BotonEnlace>
          <Boton type="submit" estilo="principal" icono={Save} disabled={guardado.enviando}>
            {guardado.enviando ? 'Guardando...' : 'Guardar'}
          </Boton>
        </div>
      ) : (
        <Boton type="submit" estilo="oscuro" ancho icono={Plus} disabled={guardado.enviando}>
          Sumar
        </Boton>
      )}
    </form>
  );
}
