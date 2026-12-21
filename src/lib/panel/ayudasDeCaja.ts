import type { Ayuda, ClaveDeAyuda } from './ayudasDeLaBase';

/** Las ayudas de la caja: cargar el cierre (Caja y admin) y el control de cierres (admin). */
export const AYUDAS_DE_CAJA: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  caja: {
    titulo: 'Cómo funciona el cierre de caja',
    introduccion:
      'Hay dos cierres por día, uno al mediodía y otro a la noche. Al terminar tu turno, contá lo que hay en la caja y cargalo acá, en una sola pantalla. El cierre queda a tu nombre.',
    temas: [
      {
        titulo: 'Durante el turno',
        puntos: [
          'En Cierres, arriba, está el Turno abierto con tres botones: Retiro (monto y quién retiró), Ingreso (plata que se mete en la caja, como el cambio) y Gasto con la caja (monto, qué se pagó y la categoría).',
          'Anotalo en el momento: todo viene cargado cuando hacés el cierre. Si te equivocaste, tocá Anular y escribí el motivo: lo anula quien lo anotó, el encargado o el admin.',
          'Cuando la caja de hoy ya cerró no se anota nada: los botones no aparecen.',
          'Un gasto con la caja lleva su categoría y aparece enseguida en Gastos. El retiro y el ingreso quedan solo en la caja.',
        ],
      },
      {
        titulo: 'Qué se carga',
        puntos: [
          'Fondo inicial: la plata con la que arrancó la caja. Viene escrito con lo que quedó en el último cierre; si ese no es de ayer ni del mismo día, un aviso dice de qué día viene.',
          'Efectivo contado: los billetes y monedas que hay al cerrar, contando el fondo.',
          'Lo cobrado con tarjeta de crédito, de débito, QR y transferencia, según los comprobantes del turno. Cada medio arranca en 0: uno sin ventas se deja así.',
          'Queda en la caja: con cuánto se deja la caja para el turno siguiente. Se va anotando sola con el efectivo contado. Si la cambiás, un cartel dice qué quiere decir: más que lo contado es que hubo un ingreso; menos, que retiraste plata o pagaste algo. Se guarda igual.',
          'Los montos se escriben solo con números: los puntos de miles se ponen solos.',
          'A la derecha, el resumen va sumando lo que cargás: lo contado en la caja, lo de los otros medios, lo que entró, lo que salió y lo que queda para el turno siguiente. Abajo está Guardar cierre.',
          'El conteo es a ciegas: el sistema no te muestra cuánto debería haber, para que cargues lo que contaste de verdad.',
        ],
      },
      {
        titulo: 'Retiros, ingresos y gastos',
        puntos: [
          'Retiros: el efectivo que se sacó de la caja durante el turno, con quién lo retiró. Ingresos: el que se metió, con de dónde vino.',
          'Gastos pagados con la caja: lo que se pagó con ese efectivo, con su monto, qué fue y la categoría, que es obligatoria. Le llega al encargado y al admin como un gasto de la caja.',
          'Lo que anotaste durante el turno aparece ya cargado: podés corregirlo o sacarlo. Un gasto que sacás queda anulado.',
          'Si en un turno no se vendió y no hubo cierre, lo que se anotó pasa solo al turno siguiente y entra en su cierre.',
        ],
      },
      {
        titulo: 'Tipos de venta y comentario',
        puntos: [
          'Si el local controla algún tipo de venta (por ejemplo PedidosYa), escribís cuánto facturó ese tipo en el turno. Cada uno arranca en 0: si no facturó, se deja así. El sistema lo compara con lo que se cargó en Vender.',
          'El comentario es opcional y se escribe antes de guardar: sirve para explicar una diferencia. Después solo lo cambian el encargado o el admin, al editar el cierre.',
        ],
      },
      {
        titulo: 'Reglas',
        puntos: [
          'El cierre queda a nombre de quien entró. Si lo carga otra persona, tocá ¿No sos vos?: se cierra la sesión y entra con su cuenta.',
          'Hay un cierre por turno: un segundo cierre del mismo turno no se guarda. Arriba elegís si es el del mediodía o el de la noche; viene elegido el que toca. Si ese turno ya está cargado, la pantalla lo dice y te lleva a verlo.',
          'La noche de hoy se carga después del mediodía, si al mediodía se vendió.',
          'Podés cargar el de un día anterior que quedó sin cargar, pero no uno de un día futuro. Si cambiás la fecha o el turno, vuelve a cargarse su fondo; lo que ya contaste no se pierde.',
          'Si cargás el cierre de la noche antes de su hora, te pregunta primero: con la noche cerrada no se vende hasta mañana. Lo demás del sistema se sigue usando.',
          'Si pasó la hora de cierre, Vender se traba hasta que cargues el cierre. Con Postergar 10 min seguís vendiendo un rato más, y esas ventas quedan en el turno que vas a cerrar.',
          'Un cierre guardado no lo cambiás vos. ¿Algo está mal? Avisale al encargado o a un administrador: lo corrige o lo anula desde el control de cierres.',
        ],
      },
      {
        titulo: 'Después de guardar',
        puntos: [
          'Ves el resultado enseguida: Cierra si lo que contaste coincide con las ventas del turno, o Con diferencia si no. También es Con diferencia si no da lo facturado de un tipo de venta.',
          'Lo esperado en efectivo es el fondo inicial, más las ventas en efectivo y lo que entró, menos los retiros y los gastos con la caja; en los demás medios, las ventas de ese medio.',
          'En Cierres ves los de todo el local, los tuyos y los de los demás, con su estado: hasta los últimos 60. Tocá uno para ver el detalle y las ventas de su turno.',
          'Si después se edita o se anula una venta de ese turno, el resultado se vuelve a calcular y puede cambiar.',
        ],
      },
    ],
  },
  control: {
    titulo: 'Cómo funciona el control de cierres',
    introduccion:
      'Acá revisás los cierres de cada turno: quién los cargó, qué declaró y si cierran. Arriba también tenés el turno abierto, con los retiros, ingresos y gastos que se van anotando.',
    temas: [
      {
        titulo: 'Los estados',
        puntos: [
          'Pendiente: un turno que vendió en la caja y todavía no tiene cierre. Un turno sin ventas no queda pendiente.',
          'No abrió: una marca de un día en que el local no abrió. No cuenta como pendiente ni avisa en Inicio. Ya no se marca desde la pantalla, porque un día sin ventas no queda pendiente; las que existen se sacan con Deshacer. Un día con ventas nunca se marca.',
          'Cierra: lo contado coincide con las ventas del turno, o la diferencia es menor que la tolerancia.',
          'Con diferencia: en algún medio de pago falta o sobra más que la tolerancia. Se mira cada medio por separado: un faltante en efectivo y un sobrante en tarjeta no se compensan. También si no da un tipo de venta que se controla, como PedidosYa.',
          'Anulado: no cuenta, y ese turno queda libre para cargarlo de nuevo.',
        ],
      },
      {
        titulo: 'La lista',
        puntos: [
          'Filtrá por período (Hoy, Semana, Mes o Personalizado), persona y estado.',
          'Los turnos pendientes aparecen en un bloque rojo, cada uno con su botón Cargar cierre. El estado Pendiente los lista.',
          'Cada cierre dice la fecha, el turno, quién lo cerró, con cuánto inició la caja (Inició con), con cuánto quedó (Cerró con), los Retiros, la diferencia de cada medio y el estado.',
          'Fondo distinto avisa que la caja arrancó con otro monto del que quedó en el cierre anterior: puede tapar un faltante. El detalle dice cuánto.',
          'Desde Cargar cierre, el botón Volver a cierres te trae de vuelta con los mismos filtros.',
        ],
      },
      {
        titulo: 'Turno abierto',
        puntos: [
          'Retiro, Ingreso y Gasto con la caja anotan lo que sale o entra de la caja en el momento, con el mismo formulario que usa Caja. Anular pide un motivo. Cuando la caja de hoy ya cerró, los botones no aparecen.',
          'Lo anotado viene cargado cuando se hace el cierre del turno. Si algo se anotó y se sacó al cerrar, el detalle del cierre lo muestra: Se anotó y se sacó.',
          'Lo anotado en un turno sin ventas y sin cierre pasa al turno siguiente.',
        ],
      },
      {
        titulo: 'Las horas de cierre',
        puntos: [
          'Las elige el admin, con el botón Ajustes de caja, arriba, en Horas de cierre: a qué hora se traba Vender para el cierre del mediodía y para el de la noche. Se escriben en 24 horas, por ejemplo 16:00.',
          'Las horas solo deciden cuándo se traba Vender: lo vendido de cada turno se compara con su propio cierre, no con la hora.',
        ],
      },
      {
        titulo: 'La tolerancia',
        puntos: [
          'Es la diferencia por medio de pago que se acepta como Cierra, por ejemplo unos pesos de cambio. La cambia el admin en Ajustes de caja, arriba, en Diferencia aceptada.',
          'Una diferencia menor no genera aviso, pero se ve igual en el detalle.',
        ],
      },
      {
        titulo: 'La diferencia grande',
        puntos: [
          'Es lo que falta o sobra en un solo medio de pago de un cierre, de ese monto o más. Arranca en $20.000 y la cambia el admin en Ajustes de caja, en Diferencia grande. Tiene que ser mayor que la tolerancia.',
          'Por ejemplo, con $20.000: si en efectivo faltan $25.000, Inicio lo avisa aparte; si faltan $8.000, el cierre solo figura Con diferencia.',
        ],
      },
      {
        titulo: 'Cómo se calcula si cierra',
        puntos: [
          'El efectivo esperado es el fondo inicial, más las ventas en efectivo, más lo que entró a la caja (los ingresos), menos los retiros y los gastos de caja. En los demás medios, lo esperado son las ventas de ese medio.',
          'Solo cuentan las ventas cobradas en la caja del local, y no las anuladas. Lo cobrado fuera de la caja no cambia lo esperado.',
          'Cada venta cuenta en el turno en que se cobró: lo vendido mientras se posterga el cierre queda en el turno que se está cerrando.',
          'Efectivo contado es todo el efectivo que había en la caja, fondo incluido. Queda en la caja puede ser distinto de lo contado: más es un ingreso y menos, un retiro o un pago.',
          'Lo que queda en la caja de un cierre es el fondo inicial del siguiente. Si no coincide, el detalle lo avisa.',
          'Para cargar un cierre que falta, usá el botón Cargar cierre o el del turno pendiente. Si ese turno ya está cargado, no te deja cargar otro.',
        ],
      },
      {
        titulo: 'El detalle de un cierre',
        puntos: [
          'Medio por medio: lo declarado, lo esperado y la diferencia de cada uno.',
          'Tipos de venta: lo facturado contra lo cargado, si el local controla alguno.',
          'Ventas del turno: las que se cobraron en ese turno, de donde sale lo esperado. Tocá una para verla. Si no hubo ventas del turno, lo dice.',
          'Datos: el fondo inicial, los ingresos, los retiros, los gastos con la caja, lo que queda, las postergaciones y el comentario de quien lo cargó.',
        ],
      },
      {
        titulo: 'Editar y anular',
        puntos: [
          'Editar, que hacen el encargado y el admin, cambia lo declarado, los retiros, los ingresos y los gastos de caja; el resultado se vuelve a calcular y cada cambio queda en la auditoría.',
          'Un cierre no se borra: se anula con un motivo. Al anularlo, lo anotado en el momento vuelve a quedar anotado en el turno (retiros, ingresos y gastos), para volver a cargar el cierre; los gastos que se agregaron al cerrar quedan anulados.',
          'Los cierres anulados no figuran en la lista.',
        ],
      },
    ],
  },
};
