/** La explicacion de una pantalla, en el lenguaje de quien la usa (el boton ⓘ del encabezado). */
export type Ayuda = {
  titulo: string;
  introduccion: string;
  temas: { titulo: string; puntos: string[] }[];
};

export type ClaveDeAyuda =
  | 'inicio'
  | 'inicio-encargado'
  | 'cuenta'
  | 'proveedores'
  | 'compras'
  | 'materia-prima'
  | 'costos'
  | 'gastos'
  | 'fijos'
  | 'vender'
  | 'ventas'
  | 'canales'
  | 'caja'
  | 'control'
  | 'menu'
  | 'aumento'
  | 'reportes'
  | 'usuarios'
  | 'auditoria';

export const AYUDAS_DE_LA_BASE: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  'inicio-encargado': {
    titulo: 'Cómo funciona Inicio',
    introduccion:
      'Es lo que hay que atender hoy en el local. Cada aviso sale de lo que está cargado en el sistema.',
    temas: [
      {
        titulo: 'Para atender',
        puntos: [
          'Avisa de los cierres con diferencia o sin cargar, los gastos sin clasificar, los pagos vencidos o de la semana, las ventas de hoy para revisar y lo que falta cargar en Materia prima, las recetas, el Menú y Proveedores.',
          'Tocá un aviso para ir a la pantalla donde se resuelve. Se va solo cuando lo resolvés.',
          'Con el tacho eliminás un aviso por hoy: antes te pregunta. Vale solo en este equipo y hasta mañana: si sigue sin resolverse, vuelve.',
          'El número de cada sección del menú cuenta lo mismo que estos avisos.',
        ],
      },
    ],
  },
  inicio: {
    titulo: 'Cómo funciona Inicio',
    introduccion:
      'Es el resumen del mes: cómo vienen las ventas y los gastos, y qué hay que atender hoy. Todos los números salen de lo que está cargado en el sistema.',
    temas: [
      {
        titulo: 'Para atender',
        puntos: [
          'Aparece solo si hay algo pendiente: cierres con diferencia, ayer sin cierre de caja o turnos anteriores que quedaron sin cierre, personas que esperan un rol, gastos sin clasificar, pagos vencidos o que vencen en la semana (los de Próximos pagos en Gastos; lo vencido con un proveedor va en los avisos de Proveedores), productos debajo del recargo mínimo en Costos y, de las ventas de hoy, los descuentos grandes (30 % o más), las ventas editadas después de cobrarlas, los productos cobrados por debajo del precio del menú y las ventas de 5 veces o más el ticket promedio de los últimos 30 días.',
          'De Materia prima avisa, uno por tipo: insumos sin precio que usás en recetas; un insumo que subió 20 % o más por kilo, litro o unidad en su última compra, durante 7 días; insumos desactivados que siguen en recetas, y el mismo insumo 25 % o más caro con un proveedor que con otro, y comparando envases del mismo tamaño y precios de hasta 60 días. Costos, Materia prima y Proveedores muestran en el menú de la izquierda cuántos casos tienen para atender: un aviso de 3 insumos suma 3.',
          'De las recetas avisa, uno por tipo: un insumo con 100 veces más o menos de lo habitual en tus otras recetas, que parece un kilo cargado como gramo; una receta del producto que rinde 1 y lleva 1 kg o más de insumos, y un cambio de receta que movió el costo 30 % o más, durante 7 días. Llevan a la receta y suman en Costos.',
          'Del Menú avisa, uno por tipo: una forma de venta que no dice cuánto trae; productos sin receta; entre los 5 más vendidos del mes, los que tienen menos que el recargo objetivo (sin repetir los que ya están debajo del mínimo); productos de la carta sin ningún precio; precios que parecen mal tipeados, 4 veces o más por encima o por debajo de lo normal en su categoría, comparando al menos 4 precios, y categorías visibles sin productos para mostrar. Cada uno suma sus casos en Menú o en Costos, según dónde se resuelve.',
          'De Proveedores avisa, uno por tipo: dos pagos iguales a un proveedor el mismo día o con uno de diferencia, que pueden ser el mismo cargado dos veces; lo vencido que le debés a cada uno; pedidos que llegaron incompletos; un pago de 4 veces o más lo habitual de ese proveedor, comparando al menos 4 pagos de los 90 días anteriores, y el saldo a favor que tenés con un proveedor por notas de crédito, hasta que lo usás. Los pagos fijos no cuentan para el repetido ni para el fuera de lo normal; el repetido, el incompleto (desde que llegó) y el fuera de lo normal duran 7 días. Los pagos anotados juntos con Pagar deuda no cuentan como repetidos, y un pedido incompleto deja de avisar si ya cargaste su nota de crédito. Todos suman en Proveedores. La deuda vencida con un proveedor se avisa acá y también en el aviso de pagos de Gastos, que cuenta todo lo vencido.',
          'Tocá un aviso para ir a la pantalla donde se resuelve. Se va solo cuando lo resolvés; el de la diferencia entre proveedores sigue mientras haya esa diferencia.',
          'En la tarjeta entran 4. Ver todos abre la lista entera, agrupada por módulo en el orden del menú (Ventas, Caja, Gastos, Costos, Proveedores, Materia prima, Menú y Usuarios), con el detalle de cada aviso y una pastilla por módulo para filtrar, también los que están en 0.',
          'Con el tacho eliminás un aviso por hoy: antes te pregunta. Vale solo en este equipo y hasta mañana: si sigue sin resolverse, vuelve. También vuelve si cambia su número, por ejemplo de 3 a 4 gastos. En Ver todos podés eliminar todos juntos.',
          'Lo que eliminás por hoy también se descuenta del número de su sección en el menú de la izquierda.',
          'Un cierre con diferencia se avisa mientras sea de la última semana; se va antes si lo corregís o lo anulás. Aparte avisa los cierres con una diferencia grande (el monto se elige en Ajustes de caja) y los que arrancaron con otro fondo del que quedó en el cierre anterior, que puede tapar un faltante. El número de Caja en el menú de la izquierda suma los cierres con diferencia, los de otro fondo y los turnos sin cierre.',
          'El aviso de ayer sin cierre sale cuando hubo ventas y falta el cierre de un turno. Si pasan los días sigue saliendo, hasta 60 días, con la fecha del turno. Un día con ventas no se puede marcar como No abrió: se resuelve cargando el cierre.',
        ],
      },
      {
        titulo: 'Los números del mes',
        puntos: [
          'Ventas: todo lo cobrado del 1 del mes hasta hoy, ya con los descuentos.',
          'Gastos: todo lo pagado del 1 del mes hasta hoy, sea mercadería, alquiler, servicios, impuestos u otros.',
          'Balance: las ventas menos los gastos pagados en el mes. No es la ganancia: resta la mercadería que se compró, no el costo de lo vendido, y lo que está por pagar entra recién cuando se paga. Si todavía no hay gastos cargados, no se puede calcular.',
          'Ticket promedio: cuánto deja una venta en promedio, el total vendido dividido la cantidad de ventas del mes.',
          'Cada tarjeta lleva abajo una línea que dice de dónde sale su número. Lo anulado no cuenta.',
          'El bloque oscuro repite lo vendido, con los gastos y el balance debajo. La barra dice qué parte de lo vendido te queda después de pagar los gastos.',
        ],
      },
      {
        titulo: 'Gráficos y más vendidos',
        puntos: [
          'Mes a mes: ventas, gastos y balance de cada mes. Arranca con 4 meses y se amplía a todo el año; el mes en curso va más claro y dice en curso.',
          'Esta semana vs la anterior es un acumulado: suma las ventas día a día, desde hoy y los 6 días anteriores, y las compara con los 7 días de antes. El título dice en pesos cuánto vas arriba o abajo. Pasando el mouse por cada etiqueta, se explica qué es.',
          'Gastos por categoría, en una torta de hasta 5 porciones: si hay más de 5 categorías, van las 4 mayores y el resto junto en Otras.',
          'Más vendidos: los 5 productos que más plata dejaron en el mes, cada uno con una barra que lo compara con el primero y medallas de oro, plata y bronce para los tres primeros.',
        ],
      },
      {
        titulo: 'Los botones de cada tarjeta',
        puntos: [
          'Ver reportes abre las ventas en Reportes y Ver gastos, la pantalla de Gastos.',
          'Ver todo el año amplía Mes a mes ahí mismo, y con Ver 4 meses vuelve a como estaba.',
          'Ver costos abre Costos, con lo que cuesta y deja cada producto.',
        ],
      },
    ],
  },
  proveedores: {
    titulo: 'Cómo funciona Proveedores',
    introduccion:
      'Acá tenés a quién le comprás, qué le comprás y a cuánto, cómo contactarlo y cuánto le pagaste. Lo pagado sale de los gastos que le cargaste a cada uno.',
    temas: [
      {
        titulo: 'La lista',
        puntos: [
          'Muestra el nombre, qué le comprás, el teléfono, lo pagado en el mes y lo por pagar. Va de a 25 por página.',
          'Qué le comprás son los insumos de Materia prima que le sumaste; si todavía no tiene ninguno, el texto que se había escrito antes.',
          'Buscar por nombre filtra la lista mientras escribís. En Toda la materia prima elegí un insumo para ver a quiénes se lo comprás.',
          'Pagado este mes suma los gastos cargados a ese proveedor del 1 del mes hasta hoy, sin los anulados.',
          'Por pagar suma lo anotado a ese proveedor que todavía no se pagó. Desactivarlo no lo cancela: sigue en Próximos pagos.',
          'El botón verde abre el chat de WhatsApp con el proveedor: no arma ningún pedido. Si no tiene teléfono, no aparece.',
        ],
      },
      {
        titulo: 'La ficha',
        puntos: [
          'Arriba, el total pagado en el mes y del año, y lo por pagar. Los totales no cuentan los gastos anulados; un proveedor sin gastos los muestra en cero.',
          'Contacto tiene el teléfono, la ubicación y las observaciones. Cargado por dice quién lo dio de alta y cuándo.',
          'Lo que le debés lista lo anotado sin pagar, con su vencimiento. Tocá uno para anotar el pago en Gastos.',
          'Pagar deuda junta varias: tildá lo que pagás, escribí cuánto y qué día, y va de lo más viejo a lo más nuevo. Lo que no alcanza queda por pagar, con lo que falta.',
          'Si tiene saldo a favor por notas de crédito, lo usás en ese pago. La nota de crédito de una compra no paga esa misma compra: queda a favor para las otras de ese proveedor.',
          'Lo pagado este año son sus gastos, del más nuevo al más viejo, de a 25: tocá uno para verlo en Gastos. El número cuenta lo no anulado; lo anulado se ve tachado.',
          'Nueva compra abre una compra en Compras con este proveedor ya elegido; sus compras se ven en Compras, filtrando por él. Desde cada compra le mandás el pedido por WhatsApp o lo copiás.',
        ],
      },
      {
        titulo: 'Qué le comprás',
        puntos: [
          'Cada insumo de Materia prima en la forma de compra que te vende, como la bolsa de 25 kg, con su precio. Con Agregar sumás varios de una vez.',
          'El Precio de referencia es lo que te cobra hoy, si lo sabés: con eso ya se calcula el costo de las recetas. Vale hasta la primera compra; desde ahí se ve lo que le pagaste, con De la compra del 12/11, y la referencia queda guardada por si anulás esa compra.',
          'Tocá uno para cambiar su precio, o desactivalo cuando ya no se lo comprás: dice Ya no se le compra, no se ofrece al cargarle una compra ni al armarle un pedido, y lo comprado queda como estaba.',
          'Al cargarle una compra o armarle un pedido se ofrece solo lo que le comprás.',
        ],
      },
      {
        titulo: 'Cargar y editar',
        puntos: [
          'Solo el nombre es obligatorio. El alias, el CBU o el CUIT van en Observaciones.',
          'El teléfono escribilo con la característica (por ejemplo 11 2345 6789): se guarda solo con el 549 adelante, que es lo que pide WhatsApp. Con el 15 y sin característica no se acepta.',
          'Si ya hay uno con el mismo nombre, el sistema te avisa y te deja seguir.',
          'Al cargarlo podés elegir qué le comprás, de lo que hay en Materia prima, con su precio si lo sabés; Agregar otra suma más. Es opcional: también se suma después, desde su ficha.',
        ],
      },
      {
        titulo: 'Desactivados',
        puntos: [
          'Un proveedor no se borra: se desactiva y conserva sus gastos. Desactivado, no se ofrece al cargar un gasto nuevo.',
          'Desactivado no se le puede cargar una compra ni sumarle cosas. Si tiene pedidos viejos sin recibir, la ficha te avisa antes de desactivarlo.',
          'Si tiene gastos fijos activos, te avisa: sus pagos siguen apareciendo por pagar hasta que los pauses aparte, en Gastos.',
          'Con Ver desactivados los ves, y desde su ficha lo podés reactivar.',
        ],
      },
    ],
  },
  gastos: {
    titulo: 'Cómo funciona Gastos',
    introduccion:
      'Todo lo que sale, para que el balance del mes sea real: lo que pagaste y lo que viene, en una sola pantalla.',
    temas: [
      {
        titulo: 'Los números de arriba',
        puntos: [
          'Pagado en el mes: lo que pagaste en el mes que mirás en Pagados, sin lo anulado.',
          'Falta pagar este mes: lo que vence hasta fin de mes, con lo vencido. Se pone en rojo si hay algo vencido. Próximos 30 días: lo que vence de hoy a 30 días.',
        ],
      },
      {
        titulo: 'Pagados',
        puntos: [
          'Los gastos del mes, del más nuevo al más viejo, de a 25 por página. Cambiá de mes con las flechas: no se pasa a un mes que no llegó.',
          'Filtrá por categoría: la lista se actualiza sola. El total suma lo filtrado, sin lo anulado. Lo anulado queda en la lista, tachado y con Anulado debajo del monto.',
          'Muestra las primeras 8 filas de la página: Ver N más despliega el resto y Ver menos lo vuelve a cerrar. Las páginas aparecen al desplegarla, salvo que la página tenga 8 o menos.',
          'Buscar un gasto lo encuentra por su descripción, su comprobante o su proveedor, con o sin tildes, en todos los meses: mientras buscás, Pagados dice En todos los meses y el total suma lo encontrado. Borrá lo escrito para volver al mes.',
          'Fijo marca el pago de un gasto fijo, con cada cuánto se repite. De caja marca uno que vino de la caja, con su turno (por ejemplo, De caja · Mediodía 21/11). Lo que anota Caja en el momento o en su cierre figura acá enseguida. Única vez es uno que cargaste a mano y no se repite.',
          'Lo que pagaste usando parte del saldo a favor de un proveedor lo dice debajo, por ejemplo: Usaste $36.000,00 de saldo a favor · pagaste $1.214.000,00. El monto es el de la compra entera.',
        ],
      },
      {
        titulo: 'Próximos pagos',
        puntos: [
          'Tres botones eligen qué ver. Por vencer, el que viene elegido: lo vencido y lo que vence en los próximos 30 días, lo que anotaste por pagar y el próximo pago de cada gasto fijo, del más cercano al más lejano. Gastos fijos: todos, primero lo que vence antes y los pausados al final; tocá uno para corregirlo o pausarlo. Otros gastos: todo lo demás por pagar, sin límite de días.',
          'Cada vista muestra las primeras 8 filas: Ver N más despliega el resto y Ver menos lo vuelve a cerrar. El medio no va en la tabla: se elige al marcarlo como pago.',
          'Cuándo vence va en color: rojo lo vencido, naranja lo que vence en 3 días o menos y violeta lo demás. No cuenta en el balance hasta que lo pagás.',
          'Marcar como pago abre una ventana con la fecha de hoy, el monto y el medio ya completos: corregí lo que haga falta y tocá Anotar el pago. Pasa a Pagados con la fecha en que lo pagaste. Un fijo se puede pagar antes de que venza.',
          'Tocá una fila para editarla antes de pagarla: en un gasto de única vez se cambia todo; en uno fijo, solo el monto, la descripción y el medio de ese pago (el resto, en el gasto fijo); y en una compra, la fecha, la descripción y el medio. No se paga lo saca de la lista, con un motivo. En un gasto fijo que todavía no venció se ve en gris: se habilita el día que vence. Si anulás un pago desde Pagados, vuelve a Próximos pagos.',
          'Lo que sacaste con No se paga en los últimos 30 días queda al final de Gastos fijos u Otros gastos, en gris: Volver a por pagar lo trae de nuevo, por si fue un error. Lo de una compra no vuelve: se carga de nuevo con lo que vino.',
          'En la ventana de pago de una compra, el monto sale de la compra y no se cambia. La nota de crédito de una compra no paga esa misma compra: queda a favor para las otras de ese proveedor.',
          'En una compra, No se paga anula la compra entera, con lo que vino, y cada insumo vuelve al precio anterior.',
        ],
      },
      {
        titulo: 'Por categoría',
        puntos: [
          'Por categoría muestra cuánto suma cada una en el mes que mirás, la que más primero. Tocá una para ver sus gastos.',
          'Las notas de crédito de un proveedor restan del total de su categoría, pero no se cuentan como gastos: van aparte, por ejemplo, 3 gastos · 2 notas de crédito. Lo mismo arriba, en Pagado en el mes.',
        ],
      },
      {
        titulo: 'Para clasificar',
        puntos: [
          'Acá quedan los gastos de la caja que llegaron sin categoría, de cualquier mes: los que anota Caja en el momento o en su cierre llevan la categoría que eligió. Elegile una ahí mismo y tocá Listo.',
          'Muestra los 3 primeros: Ver N más despliega el resto y Ver menos lo vuelve a cerrar.',
          'Cuentan en el balance desde que llegan. A un gasto De caja no se le cambia el monto, la fecha ni el medio de pago, porque cambiaría la caja: se corrige desde la caja o editando su cierre.',
        ],
      },
      {
        titulo: 'La mercadería',
        puntos: [
          'Las compras de mercadería se cargan en Compras: cada una queda acá, pagada en Pagados o con su fecha en Próximos pagos, y se paga desde acá. Elegí Mercadería en la categoría para verlas; van pintadas de turquesa.',
          'Cargar gasto no ofrece Mercadería. La caja sigue anotando la mercadería que paga en efectivo durante el turno: queda sin detalle de artículos.',
          'La ficha del gasto de una compra muestra lo que vino, lo pagado y qué pasó con la diferencia. Con Editar la compra corregís lo que vino y volvés al gasto.',
          'Anular el gasto anula también lo que vino, su nota de crédito y, si se pagó después, el pago.',
        ],
      },
      {
        titulo: 'Cargar un gasto',
        puntos: [
          'En ¿Se repite? elegí todos los meses, cada dos meses o una vez por año, y es un gasto fijo: cada pago queda por pagar el día que vence, y la frase de abajo dice qué va a pasar.',
          '¿Ya lo pagaste? Con Sí, la fecha es la del pago, viene con hoy (tocá Ayer o elegí otra) y no puede ser futura: define a qué mes cuenta. Con Todavía no, queda por pagar: la fecha es cuándo vence y el medio lo elegís al pagarlo.',
          'El proveedor aparece solo en las categorías que lo piden, y ahí es obligatorio. El monto va con coma para los centavos: 12.345,50.',
          'Efectivo de la caja no se ofrece: lo que se paga con la caja se anota desde la caja, en el momento o en el cierre del día. Efectivo aparte (no sale de la caja) es plata que no salió de la caja.',
          'Si ya hay un gasto del mismo proveedor, monto y día, te avisa por si lo cargaste dos veces. Si son dos compras distintas, tocá Cargar igual.',
        ],
      },
      {
        titulo: 'Categorías',
        puntos: [
          'El botón Categorías abre una tarjeta por categoría. Nueva categoría suma otra. Tocá una para renombrarla, cambiar sus marcas, desactivarla o reactivarla. Pide proveedor hace que esa categoría pida elegir uno.',
          'Sin clasificar la usa el sistema para los gastos de la caja que llegan sin categoría: no se elige a mano ni se desactiva. La Mercadería no se desactiva: es la de las compras. Se puede renombrar.',
        ],
      },
      {
        titulo: 'Corregir',
        puntos: [
          'Abrí un gasto para corregirlo o anularlo con un motivo: deja de contar en los totales y queda en la lista. En la Auditoría queda el valor anterior y el nuevo.',
          'A un gasto con lo que vino no se le cambia el monto: sale de los artículos. Para corregirlo, Editar lo que vino.',
        ],
      },
    ],
  },
  fijos: {
    titulo: 'Cómo funciona un gasto fijo',
    introduccion:
      'Un gasto fijo deja cada pago por pagar el día que toca: el alquiler, un servicio, un sueldo.',
    temas: [
      {
        titulo: 'Cómo vence',
        puntos: [
          'El día que toca, el pago aparece por pagar en Próximos pagos, a las 3 de la mañana y también al abrir Gastos. Cuenta en el balance cuando lo marcás Pagado. Si un día el proceso no corrió, aparece lo atrasado con la fecha que correspondía.',
          'Si el día no existe en ese mes (el 31 en abril), vence el último día del mes. Nunca aparece dos veces el mismo pago.',
          'Si lo pagás antes de que venza, tocá Marcar como pago en su próximo pago.',
        ],
      },
      {
        titulo: 'Corregir',
        puntos: [
          'Cambiar el monto vale para los próximos: lo que ya venció queda con el suyo, y al pagarlo lo corregís en la ventana.',
          'Si cambiás el próximo pago o cada cuánto, vale desde el próximo pago: no vuelven meses pasados.',
          'Pausado, deja de vencer; lo que ya venció sigue por pagar. Al reactivarlo, vence desde ese día: lo que tocaba mientras estuvo pausado no aparece.',
          'Pagos muestra los últimos seis que pagaste.',
        ],
      },
    ],
  },
  cuenta: {
    titulo: 'Cómo funciona Mi cuenta',
    introduccion:
      'Tus datos y tu contraseña. Es lo único del sistema que ve y puede tocar cualquiera que entre, sea Caja, Encargado o Admin.',
    temas: [
      {
        titulo: 'Tus datos',
        puntos: [
          'Tu nombre, tu email y tu rol se ven acá, pero no se cambian: los corrige un administrador desde Usuarios.',
          'El email es tu nombre de usuario para entrar. Si lo cambian, entrás con el nuevo.',
          'Lo que cargues en el sistema (ventas, cierres, gastos) queda a tu nombre, y se ve en la Auditoría.',
        ],
      },
      {
        titulo: 'Cambiar la contraseña',
        puntos: [
          'Escribí la actual y después la nueva, de 6 caracteres como mínimo. Si la actual está mal, no se cambia.',
          'Con el ojo ves lo que escribiste antes de guardar. Al guardar, los campos se vacían y aparece Contraseña cambiada.',
          'Cambiarla queda anotado en la Auditoría (que la cambiaste y cuándo, nunca la contraseña).',
          'Elegí una que no uses en otro lado: todo lo que se hace con tu cuenta queda a tu nombre.',
        ],
      },
      {
        titulo: 'Si te olvidaste la contraseña',
        puntos: [
          'No hay «olvidé mi contraseña»: pedile a un administrador que te la resetee desde Usuarios. Te pasa una temporal, que se muestra una sola vez.',
          'Entrás con la temporal y el sistema te pide elegir una nueva en el momento. Hasta que la cambies no podés ir a ninguna otra pantalla.',
          'Si sos el único administrador, nadie puede resetearte la contraseña desde el sistema: por eso conviene que haya dos.',
        ],
      },
      {
        titulo: 'La sesión',
        puntos: [
          'La sesión no vence: queda abierta hasta que tocás Salir, en el menú de la izquierda, junto a tu nombre. En una computadora compartida, salí al terminar.',
          'Si un administrador desactiva tu cuenta, perdés el acceso en el momento, aunque tengas la sesión abierta.',
        ],
      },
    ],
  },
};
