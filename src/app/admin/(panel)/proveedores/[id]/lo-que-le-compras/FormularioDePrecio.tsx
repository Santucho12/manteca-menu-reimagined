'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Package } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { BotonDeEstado } from '@/components/bento/BotonDeEstado';
import { Entrada } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conRespuesta } from '@/lib/formularios/conRespuesta';
import { useUnaVez } from '@/lib/formularios/useUnaVez';
import { esquemaPrecioDeUnion, type DatosDePrecioDeUnion } from '@/lib/proveedores/loQueLeCompras';
import { cambiarEstadoDeUnionDesdeElPanel, editarPrecioDeUnionDesdeElPanel } from '../../acciones';

type Props = {
  union: { id: string; activo: boolean; titulo: string };
  proveedorId: string;
  inicial: DatosDePrecioDeUnion;
  /** Lo que se ve hoy: el de la última compra o el de referencia. */
  hoy: { monto: string; origen: string };
};

/** Cambiar el precio de referencia de algo que se le compra, o dejar de comprárselo. */
export function FormularioDePrecio({ union, proveedorId, inicial, hoy }: Props) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const { register, handleSubmit, formState } = useForm<DatosDePrecioDeUnion>({
    resolver: zodResolver(esquemaPrecioDeUnion),
    defaultValues: inicial,
  });
  const ficha = `/admin/proveedores/${proveedorId}`;
  const enviar = (datos: DatosDePrecioDeUnion) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() =>
        editarPrecioDeUnionDesdeElPanel({ ...datos, id: union.id }),
      );
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (resultado.ok) router.push(ficha);
    });
  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className={CLASES_DE_GRILLA}>
      <Bloque ancho="dosTercios" titulo="Precio de referencia" icono={Package} tono="naranja">
        <Entrada
          id="precio"
          etiqueta="Precio de referencia"
          prefijo="$"
          inputMode="decimal"
          ayuda="Vale hasta la primera compra. Desde ahí se ve lo que le pagaste la última vez, y si anulás esa compra, vuelve este."
          error={formState.errors.precio?.message}
          {...register('precio')}
        />
      </Bloque>
      <Costado
        titulo="Hoy se ve"
        icono={Package}
        vista={
          <VistaPrevia icono={Package} titulo={hoy.monto} nota={hoy.origen}>
            <p>{union.titulo}</p>
          </VistaPrevia>
        }
        mensaje={mensaje}
        enviando={enviando}
        texto="Guardar"
        cancelar={ficha}
        pie={
          <BotonDeEstado
            id={union.id}
            activo={union.activo}
            cambiar={cambiarEstadoDeUnionDesdeElPanel}
          />
        }
      />
    </form>
  );
}
