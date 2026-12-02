import { Clock, Scale, TriangleAlert } from 'lucide-react';
import type { FieldErrors } from 'react-hook-form';
import { Entrada } from '@/components/bento/Campos';
import { IconoDeBloque } from '@/components/bento/Grilla';
import type { AjustesDeCaja } from '@/lib/caja/ajustes';
import type { Registro as RegistroDe } from '@/lib/formularios/valorInicial';

type Registro = RegistroDe<AjustesDeCaja>;
type Errores = FieldErrors<AjustesDeCaja>;
type Props = { registro: Registro; errors: Errores };

function Parte({
  titulo,
  ayuda,
  icono,
  children,
}: {
  titulo: string;
  ayuda: string;
  icono: typeof Clock;
  children: React.ReactNode;
}) {
  return (
    // Tarjeta blanca: sobre el gris, los campos (también grises) parecían texto suelto (pedido 206).
    <section className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-slate-200">
      <div className="flex items-center gap-3">
        <IconoDeBloque icono={icono} tono="violeta" />
        <div>
          <h3 className="font-display text-base font-bold">{titulo}</h3>
          <p className="text-[13px] text-slate-500">{ayuda}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export function HorasDeCierre({ registro, errors }: Props) {
  return (
    <Parte
      titulo="Horas de cierre"
      ayuda="En formato 24 h (16:00, 23:00). A esa hora, Vender se traba hasta cargar el cierre del turno."
      icono={Clock}
    >
      <div className="grid grid-cols-2 gap-3">
        <Entrada
          id="hora-mediodia"
          etiqueta="Cierre del mediodía"
          placeholder="16:00"
          inputMode="numeric"
          maxLength={5}
          autoComplete="off"
          error={errors.mediodia?.message}
          {...registro('mediodia')}
        />
        <Entrada
          id="hora-noche"
          etiqueta="Cierre de la noche"
          placeholder="23:00"
          inputMode="numeric"
          maxLength={5}
          autoComplete="off"
          error={errors.noche?.message}
          {...registro('noche')}
        />
      </div>
    </Parte>
  );
}

export function DiferenciaAceptada({ registro, errors }: Props) {
  return (
    <Parte
      titulo="Diferencia aceptada"
      ayuda="Una diferencia menor, por medio de pago, figura como “cierra”."
      icono={Scale}
    >
      <Entrada
        id="tolerancia"
        etiqueta="Tolerancia"
        prefijo="$"
        inputMode="decimal"
        error={errors.tolerancia?.message}
        {...registro('tolerancia')}
      />
    </Parte>
  );
}

export function DiferenciaGrande({ registro, errors }: Props) {
  return (
    <Parte
      titulo="Diferencia grande"
      ayuda="Lo que falta o sobra en un solo medio de pago de un cierre, de este monto o más. Inicio lo avisa aparte. Por ejemplo, con $20.000: si en efectivo faltan $25.000 avisa; si faltan $8.000, el cierre solo figura con diferencia."
      icono={TriangleAlert}
    >
      <Entrada
        id="diferencia-grande"
        etiqueta="Desde cuánto es grande"
        prefijo="$"
        inputMode="decimal"
        ayuda="Tiene que ser mayor que la tolerancia."
        error={errors.diferenciaGrande?.message}
        {...registro('diferenciaGrande')}
      />
    </Parte>
  );
}
