'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ShoppingCart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Entrada } from '@/components/bento/Campos';
import { Costado, VistaPrevia } from '@/components/bento/Costado';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { conRespuesta } from '@/lib/formularios/conRespuesta';
import { conValorInicial } from '@/lib/formularios/valorInicial';
import { useUnaVez } from '@/lib/formularios/useUnaVez';
import type { UnidadDeUso } from '@/lib/materia-prima/costo';
import { esquemaFormaDeCompra, type DatosDeFormaDeCompra } from '@/lib/materia-prima/esquemas';
import {
  equivalenciaDelContenido,
  etiquetaDelContenido,
  textoDeUnidad,
} from '@/lib/materia-prima/pantalla';
import { editarFormaDesdeElPanel } from './acciones';

type Props = {
  insumo: { id: string; nombre: string; unidad: UnidadDeUso };
  inicial: DatosDeFormaDeCompra;
  id: string;
  /** La ficha, o Editar si se vino de ahí. */
  volver: string;
  pie?: ReactNode;
};

/**
 * Corregir una forma de compra: cómo se compra y cuánto trae. Quién la vende y a cuánto se
 * cambia desde Proveedores (pedido 114).
 */
export function FormularioDeForma({ insumo, inicial, id, volver, pie }: Props) {
  const router = useRouter();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const { enviando, unaVez } = useUnaVez();
  const { register, handleSubmit, control, formState } = useForm<DatosDeFormaDeCompra>({
    resolver: zodResolver(esquemaFormaDeCompra),
    defaultValues: inicial,
  });
  const registro = conValorInicial(register, inicial);
  const [comoSeCompra, contenido] = useWatch({ control, name: ['comoSeCompra', 'contenido'] });
  const enviar = (datos: DatosDeFormaDeCompra) =>
    unaVez(async () => {
      const resultado = await conRespuesta(() => editarFormaDesdeElPanel({ ...datos, id }));
      setMensaje(resultado.ok ? null : resultado.mensaje);
      if (resultado.ok) router.push(volver);
    });
  return (
    <form onSubmit={handleSubmit(enviar)} noValidate className={CLASES_DE_GRILLA}>
      <Bloque ancho="dosTercios" titulo="La forma de compra" icono={ShoppingCart} tono="naranja">
        <div className="grid gap-4 md:grid-cols-2">
          <Entrada
            id="como-se-compra"
            etiqueta="Cómo se compra"
            placeholder="Ej.: Bolsa de 25 kg"
            error={formState.errors.comoSeCompra?.message}
            {...registro('comoSeCompra')}
          />
          <Entrada
            id="contenido"
            etiqueta={etiquetaDelContenido(insumo.unidad)}
            inputMode="decimal"
            ayuda={equivalenciaDelContenido(contenido ?? '', insumo.unidad)}
            error={formState.errors.contenido?.message}
            {...registro('contenido')}
          />
        </div>
      </Bloque>
      <Costado
        titulo="Así queda"
        icono={ShoppingCart}
        vista={
          <VistaPrevia
            icono={ShoppingCart}
            titulo={comoSeCompra?.trim() || 'Cómo se compra'}
            nota={insumo.nombre}
          >
            <p>
              Trae {contenido?.trim() || '—'} {textoDeUnidad(insumo.unidad).toLowerCase()}
            </p>
            <p>Quién la vende y a cuánto se carga en la ficha de cada proveedor.</p>
          </VistaPrevia>
        }
        mensaje={mensaje}
        enviando={enviando}
        texto="Guardar"
        cancelar={volver}
        pie={pie}
      />
    </form>
  );
}
