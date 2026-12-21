import type { Ayuda, ClaveDeAyuda } from './ayudasDeLaBase';

/** Las ayudas de los modulos del negocio: ventas, tipos de venta y menu. */
export const AYUDAS_DEL_NEGOCIO: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  vender: {
    titulo: 'Cómo funciona Vender',
    introduccion:
      'Es el mostrador: cada venta se cobra acá. A la izquierda tocás lo que lleva el cliente; a la derecha se arma La cuenta, con el total y el botón Cobrar.',
    temas: [
      {
        titulo: 'Los productos',
        puntos: [
          'Tocá una categoría para ver sus productos, o buscá uno por su nombre.',
          'Cada producto muestra sus formas de venta con su precio (Docena, Media docena, Unidad, Grande): tocá la que lleva el cliente, y tocá de nuevo para sumar otra. Lo que ya está en la cuenta toma el color de su categoría y un número dice cuántas llevás.',
          'Facturas es una sola tarjeta con Docena, Media docena y Unidad: se cobran sin elegir cuáles, y en la cuenta dicen «Facturas surtidas».',
          'Lo que va por peso abre la balanza: viene el peso de la forma, lo cambiás con − y + de a 50 g, escribiéndolo o con un atajo (100, 250, 500 g o 1 kg), y el precio sale de la cuenta. Para cambiarlo después, tocá el peso en la cuenta.',
        ],
      },
      {
        titulo: 'La cuenta',
        puntos: [
          'Cada renglón lleva su cantidad y su subtotal: con − y + cambiás la cantidad y con el tacho lo sacás.',
          'Cada producto va con el precio del menú. Si hace falta otro (una promo, el precio de Pedidos Ya), tocá Cambiar precio en su renglón, escribí el precio nuevo y tocá Usar. Con Volver al del menú lo deshacés. Al cobrar se pide el Motivo del precio cambiado, y la venta queda marcada con precio a mano.',
          'Docena variada: las facturas sueltas se juntan solas. Cada 12 se cobra la docena y, si sobran 6 o más, la media docena, siempre que así le salga menos al cliente. Esas facturas dicen «por cantidad», y abajo se ve cómo se cobran y cuánto ahorra el cliente.',
          'Abajo de todo, el total y Cobrar.',
        ],
      },
      {
        titulo: 'Cobrar',
        puntos: [
          'Cobrar abre una ventana con el total a la vista.',
          'Tipo de venta: viene elegido Local. Si es de Pedidos Ya, Cheaf u otro, tocá el suyo. Salen en el orden de Tipos de venta.',
          'Cómo paga: efectivo, débito, crédito, QR o transferencia. Con Paga con dos medios elegís el segundo y escribís cuánto va con el primero: el resto va con el segundo.',
          'Con Hacer un descuento elegís porcentaje, monto fijo o Total final (lo que se cobra en total), escribís el valor y el motivo: el total a cobrar ya lo descuenta. Si falta algo, abajo dice qué, y no se cobra hasta completarlo o sacar el descuento.',
          'Confirmar cobro guarda la venta, de hoy y en la caja del turno, y te lleva a Ventas. Si fue en efectivo, ahí se abre Calcular vuelto: escribís con cuánto te pagaron y muestra el vuelto. Si no la tocás, se cierra sola a los 5 segundos.',
        ],
      },
      {
        titulo: 'Qué tenés que saber',
        puntos: [
          'Lo vendido está en Ventas. Al cargar el cierre, la caja se cuenta a ciegas: no te muestra cuánto debería haber.',
          'Si te equivocaste, en Ventas podés editar la venta durante la hora siguiente a cobrarla, o anularla si es de hoy y su turno no tiene cierre, siempre con un motivo. Después, avisale al encargado o a un admin.',
          'A la hora de cierre de cada turno, Vender se traba hasta que cargues el cierre. Si hay gente esperando, tocá Postergar 10 min: lo vendido mientras tanto queda en el turno que vas a cerrar. Cada postergación queda registrada.',
          'Después del cierre de la noche no se vende hasta el día siguiente.',
          'Si se corta internet al cobrar, la venta queda en este equipo y se manda sola cuando vuelve la conexión: arriba avisa cuántas faltan mandar. Se ve también en Cargar cierre: esperá a que entren antes de guardarlo.',
          'Si una de esas ventas no se puede guardar (cambió un precio, un producto ya no se vende), queda con el motivo y las demás entran igual. Con Corregir vuelve a la cuenta y se cobra de nuevo; con Descartar no se guarda, y Auditoría anota quién y por qué. La que cobró otra persona no se manda sola: la mandás a tu nombre o la descartás.',
          'Si cambió un precio mientras armabas la cuenta, la venta no se guarda y aparece el precio nuevo.',
        ],
      },
    ],
  },
  ventas: {
    titulo: 'Cómo funciona Ventas',
    introduccion:
      'Todo lo que se vendió, con su total. Las ventas se cobran en Vender, el mostrador: acá se miran, se filtran, se editan y se anulan.',
    temas: [
      {
        titulo: 'La lista',
        puntos: [
          'Arranca en el día de hoy. Con Semana (los últimos 7 días) o Mes (del 1 a hoy) cambiás el período de un toque; prendiendo Personalizado elegís desde y hasta en el calendario.',
          'Filtrá también por medio de pago, tipo de venta, empleado (quién la cobró) y estado (cerradas o anuladas). La lista y las tarjetas se actualizan solas.',
          'Cada fila dice la fecha y la hora, el tipo de venta (Local, Pedidos Ya…), quién la cobró, el medio, el descuento si tuvo, el estado y el total. Si se editó, al lado del estado dice Editada.',
          'Entre las ventas, una raya dice a qué turno pertenecen las de abajo: Cierre del Mediodía o de la Noche, que se toca para abrir ese cierre, o sin cerrar todavía.',
          'Con descuento, al lado del total queda tachado lo que sumaba antes. Una anulada va con todo tachado.',
          'Van de a 25 por página. Tocá cualquier parte de la fila para abrir la venta.',
        ],
      },
      {
        titulo: 'El detalle de una venta',
        puntos: [
          'Lo que llevó, en una tabla: producto, cantidad, precio y subtotal. Al lado, el total y los datos: con qué se cobró (y cuánto con cada medio, si fueron dos), el tipo de venta, el comentario si lo tiene y quién la cargó. Si se editó, cuándo, el motivo y su historial.',
          'Si tuvo descuento, se ve cuál fue, el motivo y cuánto se restó. Un producto con el precio cambiado a mano lo dice debajo de su nombre.',
          'Las facturas cobradas como docena variada dicen por cantidad, y se ve lo cobrado y cuánto se ahorró.',
          'Si fue anulada, arriba lo dice en rojo con el motivo: ya no cuenta en los totales.',
          'Las ventas viejas que vinieron sin productos muestran solo el total.',
        ],
      },
      {
        titulo: 'Las tarjetas de arriba',
        puntos: [
          'Cobrado: lo que entró en el período, ya con los descuentos y sin lo anulado, y cuántas ventas fueron.',
          'Ticket promedio: lo cobrado dividido la cantidad de ventas.',
          'Anuladas: cuánto y cuántas se anularon.',
          'Siguen a los filtros. Con un medio de pago elegido, suman solo lo que se pagó con ese medio.',
        ],
      },
      {
        titulo: 'Editar y anular',
        puntos: [
          'Abrí la venta y tocá Editar: se abre el mostrador con la venta cargada. Cambiá productos, cantidades o precios y tocá Revisar y guardar; ahí cambiás el tipo de venta, el medio o el descuento, escribís el motivo y tocás Guardar cambios. Lo que ya estaba conserva el precio con que se cobró, aunque el menú haya cambiado; lo que ya no está en el menú queda igual. Lo que sumás va al precio de hoy.',
          'La venta queda marcada como Editada, y Auditoría guarda cómo estaba antes, cómo quedó, quién la cambió y el motivo.',
          'Caja ve todas las ventas del local y las edita durante la hora siguiente a cobrarlas. Después, solo el encargado o el admin.',
          'Cada venta cuenta en la caja del turno en que se cobró. Si ese turno ya tenía el cierre cargado, el cierre vuelve a calcular lo que debería haber y puede quedar con diferencia.',
          'Se anula con un motivo: la venta deja de contar y queda en el historial. Caja anula las de hoy, antes del cierre de su turno; el encargado y el admin, cualquiera. Las viejas que vinieron sin productos solo se miran: no se cambian ni se anulan desde acá.',
        ],
      },
      {
        titulo: 'Vender y los tipos de venta',
        puntos: [
          'Vender abre el mostrador: se cobra en el momento, con los productos y los precios del menú, y siempre con la fecha de hoy.',
          'El tipo de venta viene Local y se cambia al cobrar. Los tipos se suman, se ordenan y se apagan en Tipos de venta.',
        ],
      },
    ],
  },
  canales: {
    titulo: 'Cómo funciona Tipos de venta',
    introduccion:
      'Por dónde se vende: Local, PedidosYa, Mayorista o el que armes. Se elige en Vender al cobrar, y sirve para filtrar Ventas y para controlar cada tipo en el cierre.',
    temas: [
      {
        titulo: 'Qué podés hacer',
        puntos: [
          'Sumá un tipo escribiendo su nombre y tocando Sumar. No se repite un nombre.',
          'Ordenalos arrastrando desde la manija de la izquierda, o con las flechas del teclado: es el orden de los botones en Vender. Se guarda solo.',
          'Con el interruptor de cada fila lo prendés o lo apagás: apagado queda desactivado, no se ofrece en Vender y conserva sus ventas.',
          'Con el lápiz lo abrís para renombrarlo: el nombre nuevo sale también en sus ventas anteriores.',
          'Con el tacho se borra, si nunca se usó.',
        ],
      },
      {
        titulo: 'Qué tenés que saber',
        puntos: [
          'Local es el tipo del mostrador: viene elegido en Vender y no se renombra, no se apaga ni se borra.',
          'Con el interruptor Se controla en el cierre elegís qué tipos pide el cierre de caja: quien cierra escribe cuánto facturó cada uno según su propio sistema, y el cierre lo compara con lo cargado en Vender. Prendelo solo en los que tienen un sistema donde mirar el total, como Pedidos Ya. Un tipo nuevo arranca con el control prendido, y Local no se controla.',
          'Si apagás un tipo, el cierre deja de pedirlo y de compararlo; los cierres ya guardados conservan lo que se anotó, y al editarlos ya no se pide.',
          'Cada tipo tiene su color, en Vender y en Ventas; Otro va en gris.',
        ],
      },
    ],
  },
  menu: {
    titulo: 'Cómo funciona el Menú',
    introduccion:
      'Lo que ve el cliente en la carta: categorías, productos y precios. Cada cambio sale en la carta al guardar, sin borrador.',
    temas: [
      {
        titulo: 'Los números de arriba',
        puntos: [
          'En la carta: cuántos productos ve hoy el cliente, de todos los que hay cargados.',
          'Categorías: cuántas hay y cuántas están a la vista.',
          'Ocultos o sin precio: los productos que no salen en la carta. Se pone en rojo si alguno no tiene precio.',
        ],
      },
      {
        titulo: 'Cómo se lee la lista',
        puntos: [
          'Cada categoría es una tarjeta, en el orden de la carta, con su ícono, su subtítulo, cuántos productos tiene y cómo se vende. Si está oculta, lo dice al lado de su nombre.',
          'Cada producto muestra sus precios, su etiqueta y su estado: En la carta (verde), Oculto (gris) o Sin precio (rojo).',
          'El precio propio del producto va marcado; el que toma de la categoría va más suave. Así sabés de dónde sale cada precio.',
        ],
      },
      {
        titulo: 'Categorías',
        puntos: [
          'Cada categoría tiene nombre, subtítulo, foto, ícono y su lugar en la carta. La foto es de la categoría: los productos no tienen foto propia.',
          'En Cómo se vende ponés las formas en que se vende lo de adentro: Docena, Media docena, Unidad, Mediano, Grande.',
          'Cada forma dice cuánto es: en ¿Cómo se cuenta? elegís Por unidades (Docena = 12), Por peso, en gramos (Por cuarto = 250), o No se cuenta si se vende entera, como un café. Es el único lugar donde se carga: Vender la usa para la docena variada y la balanza, y Costos la toma de acá. Si falta, Inicio avisa.',
          'Con Mismo precio para todos los productos, el precio lo pone la categoría y lo toman todos sus productos que no tengan uno propio. Es el caso de Facturas.',
          'Una categoría y un producto nuevos arrancan con la carta activada. La categoría aparece apenas tenga un producto visible con precio; si no querés mostrar algo, ocultalo.',
        ],
      },
      {
        titulo: 'Productos',
        puntos: [
          'Cada producto tiene nombre, descripción, categoría, precios y una etiqueta opcional: Más vendido, Artesanal o Nuevo.',
          'En Precios, cada forma de venta de la categoría tiene su interruptor Se vende en: un café puede ir solo en Grande. Una forma apagada no sale en la carta, en Vender ni en Costos. La pantalla dice de dónde sale el precio que ves.',
          'Si le ponés un precio propio donde la categoría tiene uno para todos, antes de guardar te avisa que el producto está tomando el de la categoría y te pregunta si querés pisarlo.',
          'Un producto que se vende en el mostrador pero no va en la carta (una botella de agua) se carga igual, sin marcar que se muestre.',
          'Si lo pasás a una categoría que se vende de otra forma, queda sin precio y se oculta hasta que le cargues uno.',
        ],
      },
      {
        titulo: 'Crear y editar',
        puntos: [
          'Crear, arriba, te pregunta si es un Producto o una Categoría. Para editar uno que ya está, tocalo en la lista o usá el lápiz.',
          'Aumentar precios sube o baja de una vez los precios de todo el menú o de una categoría. Tiene su propia ayuda.',
        ],
      },
      {
        titulo: 'Ordenar, ocultar y desactivar',
        puntos: [
          'Cada categoría y cada producto tienen sus botones redondos: las flechas lo suben y lo bajan en la carta, el ojo lo oculta o lo muestra, el lápiz lo edita y el tacho lo desactiva.',
          'Ocultar saca algo de la carta sin borrarlo. Una categoría oculta esconde todos sus productos. Un producto sin precio no se puede mostrar.',
          'Desactivar es para lo que ya no se usa, y antes te pregunta: no se ofrece más y conserva su historial. En Ver desactivados lo reactivás, y vuelve oculto para que lo revises.',
          'Una categoría con productos no se desactiva hasta mover o desactivar sus productos.',
        ],
      },
      {
        titulo: 'Precios',
        puntos: [
          'Los precios van en pesos enteros.',
          'Son los mismos con los que se cobra en Vender: un cambio vale desde la próxima venta.',
          'Cada cambio de precio queda en la Auditoría, con el anterior y el nuevo.',
        ],
      },
      {
        titulo: 'Lo que Inicio avisa',
        puntos: [
          'Inicio avisa del Menú: formas de venta sin medida, productos sin receta, de los 5 más vendidos del mes los que tienen poco recargo, productos de la carta sin precio, precios que parecen mal tipeados y categorías visibles sin productos. Cada uno suma en Menú o en Costos, según dónde se resuelve, en el menú de la izquierda.',
        ],
      },
    ],
  },
  aumento: {
    titulo: 'Cómo funciona Aumentar precios',
    introduccion:
      'Sube o baja de una vez todos los precios del menú o de una categoría, con un porcentaje.',
    temas: [
      {
        titulo: 'Cómo se usa',
        puntos: [
          'Elegí el alcance: todo el menú o una categoría.',
          'Escribí el porcentaje. Para bajar precios, usá uno negativo (por ejemplo -10).',
          'Elegí el redondeo, al más cercano: $10, $50, $100 o $500. Viene marcado $100.',
          'Tocá Ver cambios: aparece la tabla con el precio actual y el nuevo de cada uno, y todavía no se cambió nada.',
          'La columna Diferencia dice cuánto cambia cada precio: con + y en verde si sube, con - y en azul si baja.',
          'Revisá la tabla y recién ahí tocá Aplicar aumento. Si tocás el alcance, el porcentaje o el redondeo, la tabla se borra y hay que volver a Ver cambios.',
        ],
      },
      {
        titulo: 'Qué tenés que saber',
        puntos: [
          'También entran los productos ocultos, para que no queden con el precio viejo cuando los muestres.',
          'En una categoría con el mismo precio para todos, cambia ese precio y no el de cada producto: en la tabla figura como precio para todos.',
          'Si al redondear dos precios quedan iguales, se muestran así: corregilos a mano si hace falta.',
          'No hay deshacer: un error se corrige con otro aumento o editando el precio.',
        ],
      },
    ],
  },
};
