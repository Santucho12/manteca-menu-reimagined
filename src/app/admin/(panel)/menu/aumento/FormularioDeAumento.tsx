'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, TrendingUp, Zap } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useForm, useWatch, type Control } from 'react-hook-form';
import { Boton } from '@/components/bento/Botones';
import { Entrada, ErrorDeEnvio, Lista } from '@/components/bento/Campos';
import { Opciones } from '@/components/bento/Formulario';
import { Bloque, CLASES_DE_GRILLA } from '@/components/bento/Grilla';
import { Aviso } from '@/components/bento/Pildoras';
import { cuantosCambian, textoDeLosCambios } from '@/lib/menu/aumento';
import { esquemaAumento, type DatosDeAumento } from '@/lib/menu/esquemas';
import { useAumento } from '@/lib/menu/useAumento';
import { aplicarAumentoDelMenu, verCambiosDelAumento } from '../acciones';
import { TablaDeCambios } from './TablaDeCambios';

const REDONDEOS = [
  { valor: '1000', texto: 'A $10' },
  { valor: '5000', texto: 'A $50' },
  { valor: '10000', texto: 'A $100' },
  { valor: '50000', texto: 'A $500' },
];

type Categoria = { id: string; nombre: string };
type Aumento = ReturnType<typeof useAumento>;

/** Al costado: el aumento en grande, el alcance y, después de ver los cambios, aplicarlo. */
function Resumen({
  control,
  categorias,
  aumento,
}: {
  control: Control<DatosDeAumento>;
  categorias: Categoria[];
  aumento: Aumento;
}) {
  const [categoriaId, porcentaje] = useWatch({ control, name: ['categoriaId', 'porcentaje'] });
  const alcance = categorias.find((c) => c.id === categoriaId)?.nombre ?? 'Todo el menú';
  return (
    <Bloque
      ancho="tercio"
      className="md:col-span-6 xl:sticky xl:top-6 xl:col-span-4"
      titulo="El aumento"
      icono={Zap}
      tono="bien"
    >
      <div className="rounded-[22px] bg-gradient-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-[0_18px_40px_-20px_rgba(15,23,42,0.6)]">
        <p className="text-[13px] font-medium text-white/80">{alcance}</p>
        <p className="mt-1 font-display text-5xl font-bold tracking-tight tabular-nums">
          {porcentaje?.trim() ? `${porcentaje}%` : '— %'}
        </p>
        <p className="mt-3 text-[13px] text-white/85">
          {aumento.cambios
            ? textoDeLosCambios(aumento.cambios)
            : 'Tocá Ver cambios para revisarlo.'}
        </p>
      </div>
      <div className="mt-5 space-y-2.5">
        <ErrorDeEnvio mensaje={aumento.mensaje} />
        {aumento.listo ? (
          <Aviso tono="bien" icono={CheckCircle2}>
            {aumento.listo}
          </Aviso>
        ) : null}
        <Boton
          type="submit"
          form="aumento"
          tamano="grande"
          ancho
          icono={Eye}
          disabled={aumento.enviando}
        >
          Ver cambios
        </Boton>
        {cuantosCambian(aumento.cambios ?? []) > 0 ? (
          <Boton
            estilo="principal"
            tamano="grande"
            ancho
            icono={TrendingUp}
            disabled={aumento.enviando}
            onClick={aumento.aplicar}
          >
            Aplicar aumento
          </Boton>
        ) : null}
      </div>
    </Bloque>
  );
}

/** Subir (o bajar) los precios de todo el menú o de una categoría, mirando antes cómo quedan. */
export function FormularioDeAumento({ categorias }: { categorias: Categoria[] }) {
  const aumento = useAumento({ ver: verCambiosDelAumento, aplicar: aplicarAumentoDelMenu });
  const { register, handleSubmit, control, formState } = useForm<DatosDeAumento>({
    resolver: zodResolver(esquemaAumento),
    defaultValues: { categoriaId: '', porcentaje: '', redondeo: '10000' },
  });
  // Lo que se aplica es lo que se vio: tocar un campo descarta la vista previa.
  const [categoriaId, porcentaje, redondeo] = useWatch({
    control,
    name: ['categoriaId', 'porcentaje', 'redondeo'],
  });
  const { descartar } = aumento;
  useEffect(() => descartar(), [categoriaId, porcentaje, redondeo, descartar]);
  const alcances = [
    { valor: '', texto: 'Todo el menú' },
    ...categorias.map((c) => ({ valor: c.id, texto: c.nombre })),
  ];
  return (
    <div className={CLASES_DE_GRILLA}>
      <div className="space-y-4 md:col-span-6 xl:col-span-8">
        <Bloque
          titulo="Qué aumentar"
          nota="Toca también los precios de los productos ocultos."
          icono={TrendingUp}
          tono="bien"
        >
          <form id="aumento" onSubmit={handleSubmit(aumento.ver)} noValidate className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <Lista
                id="alcance"
                etiqueta="Alcance"
                opciones={alcances}
                {...register('categoriaId')}
              />
              <Entrada
                id="porcentaje"
                etiqueta="Porcentaje"
                prefijo="%"
                inputMode="numeric"
                ayuda="Negativo para bajar, por ejemplo -10."
                error={formState.errors.porcentaje?.message}
                {...register('porcentaje')}
              />
            </div>
            <Controller
              control={control}
              name="redondeo"
              render={({ field }) => (
                <Opciones
                  nombre="redondeo"
                  etiqueta="Redondeo, al más cercano"
                  opciones={REDONDEOS}
                  valor={field.value}
                  alCambiar={field.onChange}
                />
              )}
            />
          </form>
        </Bloque>
        {aumento.cambios ? <TablaDeCambios cambios={aumento.cambios} /> : null}
      </div>
      <Resumen control={control} categorias={categorias} aumento={aumento} />
    </div>
  );
}
