'use client';

import { useState, type ReactNode } from 'react';
import { muestraTodo, textoDeVerMas } from '@/lib/panel/desplegable';
import { BotonDeDesplegar } from './FilasPlegables';

type Props = {
  /** Lo que se ve cerrado: las primeras filas. */
  corto: ReactNode;
  /** Lo que se ve abierto: todas. */
  completo: ReactNode;
  total: number;
  visibles: number;
  /** Abierto de entrada: por ejemplo, si lo que pidió un enlace quedó entre lo escondido. */
  abiertoAlInicio?: boolean;
  /** Lo que va debajo del botón y se ve solo con todo a la vista, como el paginado de Pagados. */
  pie?: ReactNode;
};

/**
 * Una tabla que muestra las primeras filas y despliega el resto hacia abajo (pedido 176). Las dos
 * versiones llegan armadas del servidor: así sirve para tablas con columnas que no viajan al cliente.
 */
export function Desplegable(props: Props) {
  const { corto, completo, total, visibles, abiertoAlInicio = false, pie } = props;
  const [abierto, setAbierto] = useState(abiertoAlInicio);
  const texto = textoDeVerMas(total, abierto, visibles);
  const todo = muestraTodo(total, abierto, visibles);
  return (
    <>
      {todo ? completo : corto}
      {texto ? (
        <BotonDeDesplegar abierto={abierto} texto={texto} alTocar={() => setAbierto(!abierto)} />
      ) : null}
      {todo ? pie : null}
    </>
  );
}
