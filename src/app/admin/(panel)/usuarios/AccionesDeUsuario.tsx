'use client';

import { ErrorDeEnvio } from '@/components/bento/Campos';
import { Interruptor } from '@/components/bento/Interruptor';
import type { Rol } from '@/lib/acceso/estados';
import type { CuentaDeLaLista } from '@/lib/usuarios/pantalla';
import { repartirAcciones, type AccionDeUsuario } from '@/lib/usuarios/presentacion';
import { Confirmacion } from './Confirmacion';
import { ContrasenaTemporal } from './ContrasenaTemporal';
import { FormularioDeCorreccion } from './FormularioDeCorreccion';
import { MenuDeAcciones } from './MenuDeAcciones';
import { SelectorDeRol } from './SelectorDeRol';
import { useAccionesDeUsuario } from './useAccionesDeUsuario';

type Props = { cuenta: CuentaDeLaLista; rol: Rol; acciones: AccionDeUsuario[] };

// Resetear y corregir van en el menú de tres puntos.
const EN_EL_MENU: AccionDeUsuario[] = ['resetear', 'corregir'];

export function AccionesDeUsuario({ cuenta, rol, acciones }: Props) {
  const { panel, mensaje, enviando, elegir, ejecutar, volver } = useAccionesDeUsuario(cuenta.id);
  const { roles, interruptor, botones } = repartirAcciones(acciones);
  const enMenu = botones.filter((a) => EN_EL_MENU.includes(a));
  if (panel.tipo === 'corregir') {
    return <FormularioDeCorreccion cuenta={cuenta} alTerminar={volver} />;
  }
  if (panel.tipo === 'confirmar') {
    return (
      <Confirmacion
        accion={panel.accion}
        nombre={cuenta.nombre}
        enviando={enviando}
        alConfirmar={() => ejecutar(panel.accion)}
        alCancelar={volver}
      />
    );
  }
  return (
    <div className="space-y-3">
      <ErrorDeEnvio mensaje={mensaje} />
      {panel.tipo === 'temporal' ? (
        <ContrasenaTemporal nombre={cuenta.nombre} contrasena={panel.contrasena} />
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {roles.length > 0 ? (
          <SelectorDeRol rol={rol} deshabilitado={enviando} alElegir={elegir} />
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2">
          {interruptor ? (
            <Interruptor
              prendido={interruptor === 'desactivar'}
              texto="Cuenta activa"
              deshabilitado={enviando}
              cambiar={() => elegir(interruptor)}
            />
          ) : null}
          {enMenu.length > 0 ? (
            <MenuDeAcciones acciones={enMenu} deshabilitado={enviando} alElegir={elegir} />
          ) : null}
        </div>
      </div>
    </div>
  );
}
