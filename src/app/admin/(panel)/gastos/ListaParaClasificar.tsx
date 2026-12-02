'use client';

import { useState } from 'react';
import { BotonDeDesplegar } from '@/components/bento/FilasPlegables';
import type {
  FilaParaClasificar as Gasto,
  Opcion,
  OpcionDeCategoria,
} from '@/lib/gastos/consultas';
import { filasVisibles, textoDeVerMas } from '@/lib/panel/desplegable';
import { FilaParaClasificar } from './ParaClasificar';

type Props = { gastos: Gasto[]; categorias: OpcionDeCategoria[]; proveedores: Opcion[] };

/** Los gastos para clasificar: los 3 primeros a la vista; Ver más despliega el resto (pedido 175). */
export function ListaParaClasificar({ gastos, categorias, proveedores }: Props) {
  const [abierto, setAbierto] = useState(false);
  const texto = textoDeVerMas(gastos.length, abierto);
  return (
    <>
      <ul aria-label="Gastos para clasificar" className="space-y-2.5">
        {filasVisibles(gastos, abierto).map((gasto) => (
          <FilaParaClasificar
            key={gasto.id}
            gasto={gasto}
            categorias={categorias}
            proveedores={proveedores}
          />
        ))}
      </ul>
      {texto ? (
        <BotonDeDesplegar abierto={abierto} texto={texto} alTocar={() => setAbierto(!abierto)} />
      ) : null}
    </>
  );
}
