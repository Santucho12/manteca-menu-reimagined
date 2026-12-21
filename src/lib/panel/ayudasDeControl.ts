import type { Ayuda, ClaveDeAyuda } from './ayudasDeLaBase';

/** Las ayudas de los modulos para controlar el negocio: reportes, usuarios y auditoria. */
export const AYUDAS_DE_CONTROL: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  reportes: {
    titulo: 'Cómo funciona Reportes',
    introduccion:
      'Para entender cómo se vende, en qué se fue la plata, dónde no cierra la caja y cómo terminó el período. Inicio muestra cómo viene el mes; acá se busca el porqué.',
    temas: [
      {
        titulo: 'Los seis apartados',
        puntos: [
          'Ventas: cuánto se vendió, cuántas ventas y el ticket promedio, día por día o por mes; qué día de la semana se vende más (con el promedio por día que vendió, porque un mes puede tener cinco sábados y cuatro martes; los días sin ventas no lo bajan), a qué hora y en qué turno: cada turno con su color (el Mediodía en amarillo y la Noche en violeta), su ticket promedio y su Hora pico, la hora con más ventas sumando todos los días. Al pasar el mouse por el gráfico Día a día, el cartel dice el monto y cuántas ventas hubo. En la tabla Por día, cada día dice qué día de la semana fue, el que más vendió lleva Mejor día, la barra mide cada día contra ese y el ticket en verde quedó arriba del ticket del período. Las ventas viejas cargadas con otra fecha que la de su cobro quedan sin hora: el bloque dice cuántas son.',
          'Cobros: cuánto entró por cada medio de pago (efectivo, tarjetas, QR, transferencia y fuera de la caja) y por cada tipo de venta, cada uno en una torta, con lo que representa del total: en la tabla, cada fila lleva el color de su tajada, y Sin medio, Sin tipo, Otro y lo juntado en Otros van en gris. Una venta pagada con dos medios suma a cada uno lo suyo. Sin medio es lo que los pagos de una venta no cubren, como alguna venta vieja.',
          'Productos: Los diez que más vendieron, en un gráfico, y debajo ventas, costo y ganancia de cada producto, con cada forma vendida en una pastilla. Entre las cifras y el gráfico, elegí Por producto o Por categoría: cambia el gráfico y la tabla. La ganancia de Productos no resta los gastos: eso está en Balance. Deja es qué parte de lo cobrado queda de ganancia; Sin costo, que se vendió cuando no tenía receta o un insumo no tenía precio. Abajo, Lo que no se vendió: lo visible en la carta, con precio, sin ninguna venta en el período.',
          'Gastos: cuánto se gastó y cuántos gastos se cargaron; lo de cada día está en el gráfico, día por día o por mes. Abajo, por categoría en una torta y por proveedor en barras, cada fila con su color; Sin clasificar y Sin proveedor, en gris y al final.',
          'Caja y equipo: arriba, cuántos cierres tuvieron diferencia, cuánto faltó y sobró, y los retiros, ingresos y gastos que pasaron por la caja. Dónde no cierra muestra cada medio que pasa la tolerancia en cada cierre (si son muchos, los 31 más grandes), en rojo lo que faltó y en naranja lo que sobró. Después, Por turno y Por persona (lo que cobró, lo que descontó, sus ventas anuladas, lo que editó y su caja). Cierres por día lista cada cierre con quién lo cargó, los turnos sin cierre y los días marcados como No abrió. Tocá un cierre de Cierres por día para ver su detalle.',
          'Balance es la cuenta del dueño. La cuenta: lo que vendiste menos lo que gastaste es lo que te quedó, y debajo, De cada $100 que vendiste, cuánto te quedó. En qué se fue cada $100: una barra con cada categoría de gasto y lo que quedó.',
          'Además, lo que no se resta de lo que te quedó: Retiraste de la caja (salió del cajón: no es un gasto), Todavía debés (lo por pagar que vence hasta el fin del mes del período, lo mismo que dice Gastos) y Faltó en la caja. Cada uno lleva a su pantalla.',
          'Si falta algo, un aviso dice Para que los números sean reales, revisá: los turnos sin cierre, los pagos vencidos sin marcar y los gastos sin clasificar.',
          'Día por día (o mes por mes, en un período largo): lo que vendiste, gastaste y retiraste. Mes a mes muestra siempre los últimos seis meses hasta el del período.',
        ],
      },
      {
        titulo: 'Cómo se calcula',
        puntos: [
          'Por producto, por categoría y en la ganancia se cuenta lo cobrado: el descuento de una venta se reparte entre sus productos según lo que sumó cada uno, así los totales dan igual que en Ventas.',
          'Las facturas surtidas suman a su categoría y, por producto, van en su propia fila, con el nombre de su categoría («Facturas surtidas»). Lo viejo sin producto ni categoría va junto en Sin vincular, al final. Lo que no se vendió marca los productos cuya categoría vendió surtidas, porque una surtida no dice cuáles se llevó, y no lista lo que se creó después del período.',
          'Si hay ventas sin el detalle de sus productos, como las viejas cargadas sin productos, Productos avisa cuánto suman: no están en su tabla.',
          'En la caja, un medio no compensa a otro: si falta efectivo y sobra tarjeta, el cierre tiene diferencia. Lo que queda dentro de la tolerancia cierra, pero cuenta en lo que faltó o sobró.',
        ],
      },
      {
        titulo: 'El período',
        puntos: [
          'Sin fechas elegidas, va del 1 del mes a hoy. Elegí Hoy, Semana o Mes, o prendé Personalizado para poner otras fechas, como los últimos tres meses o el año.',
          'Hasta 62 días se ve día por día; un período más largo, por mes.',
          'La tabla principal de cada apartado va de a 50 por página; las de los otros bloques muestran las primeras 10, y Ver todos abre el bloque entero.',
          'Al cambiar el período se conserva la vista de la tabla de Productos.',
        ],
      },
      {
        titulo: 'Qué tenés que saber',
        puntos: [
          'Los números salen del mismo cálculo que Inicio: el mismo dato no da distinto en dos pantallas.',
          'Lo anulado no cuenta. Las ventas son todas las cargadas en el sistema.',
          'Un producto que cambió de categoría cuenta en la que tiene hoy.',
          'En Balance, un período o un mes sin gastos cargados muestra solo las ventas: el balance no se calcula.',
        ],
      },
    ],
  },
  usuarios: {
    titulo: 'Cómo funciona Usuarios',
    introduccion:
      'Quién entra al sistema y qué puede hacer. Cada uno entra con su cuenta, y todo lo que carga queda a su nombre. Solo el Admin ve esta pantalla.',
    temas: [
      {
        titulo: 'Los roles',
        puntos: [
          'Invitado: se acaba de registrar y no ve nada hasta que le des un rol. Solo ve un aviso de que un administrador tiene que darle acceso.',
          'Caja: vende en el mostrador, ve las ventas y los cierres del local, anota retiros, ingresos y gastos de la caja y carga el cierre de su turno. Corrige una venta durante la hora siguiente a cobrarla y anula las de hoy, antes del cierre de su turno, siempre con motivo. No ve lo demás.',
          'Encargado: hace todo lo del día a día, como el admin, y también cambia precios. No ve Reportes, la plata del mes en Inicio ni los recargos en Costos, y no entra a Usuarios ni cambia los ajustes: horas de cierre, tolerancia, categorías de gasto, tipos de venta y recargos.',
          'Admin: ve y hace todo, incluida esta pantalla.',
          'Quien se registra queda como Invitado. La primera cuenta que se creó en el sistema es la única que nació Admin.',
        ],
      },
      {
        titulo: 'Los números de arriba',
        puntos: [
          'Esperando rol: cuántos se registraron y todavía no pueden entrar. Se pinta de naranja si hay alguien esperando.',
          'Activas: las cuentas que entran al sistema. Desactivadas: las que quedaron sin acceso.',
        ],
      },
      {
        titulo: 'La lista',
        puntos: [
          'Cada cuenta es una tarjeta con su inicial, su nombre, su email, su estado y, si es la tuya, la etiqueta Vos.',
          'Cada rol y cada estado tiene su color, así se distinguen de un vistazo. El rol tiñe la inicial y la píldora Rol: violeta Admin, azul Encargado, turquesa Caja y amarillo Pendiente. La etiqueta del estado: naranja Pendiente, verde Activa, gris Desactivada y rojo Rechazada.',
          'Los estados son Pendiente (invitado que espera un rol), Activa y Desactivada. Rechazada queda solo en cuentas viejas: desde la pantalla ya no se puede rechazar a nadie, y a quien no le das un rol queda Pendiente sin ver nada.',
          'Los que esperan un rol van primero, y el menú de la izquierda muestra cuántos son. La cantidad de resultados se ve arriba a la derecha de Las cuentas.',
          'En Buscar por nombre o email la lista se filtra mientras escribís. El estado filtra Todos, Esperando rol, Activos o Desactivados. La lista se pagina de a 25, con las flechas del pie, y si nada coincide aparece Sin cuentas.',
        ],
      },
      {
        titulo: 'Qué podés hacer con una cuenta',
        puntos: [
          'El rol se elige en la píldora Rol, al pie de la tarjeta: Caja, Encargado o Admin a quien se registró, o el cambio de rol de alguien que ya entra. Se asigna en el momento, sin pedir confirmación. Pendiente le saca el rol y lo deja esperando.',
          'A quien espera un rol solo se le ve la píldora Rol: el interruptor y los tres puntos aparecen cuando ya tiene uno.',
          'Con el interruptor Cuenta activa, Desactivar le saca el acceso en el momento, aunque tenga la sesión abierta, y Reactivar se lo devuelve con el rol que tenía.',
          'En los tres puntos, Resetear contraseña muestra una temporal una sola vez: pasásela a la persona, que la cambia apenas entra. Después no la vas a poder ver de nuevo, y un reseteo nuevo reemplaza al anterior.',
          'En los tres puntos, Corregir datos cambia el nombre y el email. El email no se puede repetir.',
          'Desactivar y Resetear piden confirmación antes de hacerse, en un recuadro naranja dentro de la misma tarjeta. Con Cancelar no pasa nada.',
        ],
      },
      {
        titulo: 'Límites',
        puntos: [
          'Sobre tu propia cuenta solo corregís los datos, desde los tres puntos: no te cambiás el rol ni te desactivás. Si necesitás otra contraseña, la cambiás desde Mi cuenta.',
          'Tiene que quedar al menos un administrador activo: el sistema rechaza cualquier cambio que deje cero. Conviene tener dos, por si uno se olvida la contraseña.',
          'Nada se borra: una cuenta desactivada conserva todo lo que cargó, y sigue a su nombre en las ventas, los cierres y la Auditoría.',
        ],
      },
      {
        titulo: 'Qué queda anotado',
        puntos: [
          'En la Auditoría quedan el alta de cada cuenta, cada cambio de rol (con el anterior y el nuevo), cada desactivación y reactivación, y cada corrección de nombre o email.',
          'Cada reseteo queda anotado: quién lo pidió y para quién. La contraseña nunca se guarda.',
        ],
      },
    ],
  },
  auditoria: {
    titulo: 'Cómo funciona la Auditoría',
    introduccion:
      'Todo lo que se cargó o se cambió en el sistema, quién lo hizo y cuándo. La anota el sistema solo, en cada cambio. La ven el encargado y el admin; lo de las cuentas y los recargos, solo el admin.',
    temas: [
      {
        titulo: 'Cómo se lee',
        puntos: [
          'Va de lo más nuevo a lo más viejo, de a 50 por página, y arranca en los últimos 7 días. Con las flechas del pie pasás de página.',
          'Cada movimiento es una tarjeta: su título («Retiro cargado», «Venta anulada»), una línea con sus datos principales, quién lo hizo y de qué módulo es. A la derecha, el día y la hora, y el botón Ver detalle.',
          'El ícono de la izquierda dice qué se hizo: verde un alta, rojo una anulación, gris una desactivación o una baja, azul una reactivación y violeta un cambio, un reseteo o un cambio de contraseña.',
          'Lo que se carga junto es una sola tarjeta: una venta con lo que llevó y cómo se pagó, un cierre con sus retiros, ingresos, gastos y tipos de venta, una compra con lo que trajo. Esas partes no se listan aparte, salvo que se cambien o se anulen.',
          'Lo que hace el sistema solo (como cargar un gasto fijo) figura como El sistema.',
        ],
      },
      {
        titulo: 'Filtros',
        puntos: [
          'Filtrá por período (Hoy, Semana, Mes o Personalizado, con calendario), por persona y por módulo: Usuarios, Menú, Proveedores, Materia prima, Compras, Costos, Gastos, Ventas o Caja.',
          'En Persona están todos los usuarios, también los desactivados, y El sistema para lo automático.',
          'La cantidad de resultados se ve arriba a la derecha de la tarjeta Movimientos. Si nada coincide con los filtros, aparece Sin movimientos.',
        ],
      },
      {
        titulo: 'El detalle de un movimiento',
        puntos: [
          'Ver detalle abre el movimiento. El título dice qué dato es y su nombre, con el módulo debajo, y con Auditoría, arriba, volvés a la lista.',
          'El detalle tiene tres partes: quién y cuándo (la persona, el día, la hora y la acción), qué se hizo y en qué repercutió.',
          'Qué se hizo lo cuenta con los datos: «Cobró una venta de $8.400 el 21/11, en el turno Noche»; un cierre se muestra en tabla; un cambio dice de qué a qué cambió, con nombres y pesos (el valor anterior y el nuevo).',
          'En qué repercutió dice qué otra parte del sistema cambia por eso: por ejemplo, que una venta suma a las ventas y entra en lo esperado del cierre de su turno, o que anular un cierre libera el turno.',
          'Ver el dato, arriba a la derecha, te lleva a su pantalla. Si el dato no tiene pantalla propia, el botón no aparece.',
        ],
      },
      {
        titulo: 'Qué queda anotado',
        puntos: [
          'Altas, cambios, anulaciones, desactivaciones y reactivaciones de todos los módulos, con el motivo cuando lo hay.',
          'Un aumento de precios deja un registro por cada precio que cambió.',
          'Los reseteos y cambios de contraseña quedan anotados, pero nunca la contraseña.',
          'Los ingresos al sistema no se anotan. Un cambio que no modifica nada tampoco.',
        ],
      },
      {
        titulo: 'Qué tenés que saber',
        puntos: [
          'La auditoría no se puede editar ni borrar, ni siquiera un admin, y no vence.',
          'Si una persona se desactiva o cambia de nombre, sus movimientos siguen a su nombre.',
          'Cada gasto, venta, proveedor, insumo y producto muestra en su ficha Cargado por: quién lo cargó y cuándo. La historia completa está acá.',
          'Una venta editada deja anotado cómo estaba y cómo quedó, con el motivo; su historial también se ve en el detalle de la venta.',
        ],
      },
    ],
  },
};
