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
          'Ventas: cuánto se vendió, cuántas ventas y el ticket promedio, día por día o por mes; qué día de la semana se vende más (con el promedio por día que vendió, porque un mes puede tener cinco sábados y cuatro martes; los días sin ventas no lo bajan), a qué hora y en qué turno.',
          'Cobros: cuánto entró por cada medio de pago (efectivo, tarjetas, QR, transferencia y fuera de la caja) y por cada tipo de venta, con la parte del total. Una venta pagada con dos medios suma a cada uno lo suyo.',
          'Productos: ventas, costo y ganancia de cada producto en una sola tabla; Por categoría la cambia a categorías. Abajo, Lo que no se vendió: lo visible en la carta, con precio, sin ninguna venta en el período.',
          'Gastos: cuánto se gastó día por día o por mes, por categoría y por proveedor.',
          'Caja y equipo: los cierres de cada día, quién los cargó y los turnos sin cierre; dónde no cierra, medio por medio y turno por turno; lo de cada persona (lo que cobró, lo que descontó, sus ventas anuladas, lo que editó y su caja) y Lo que se dejó de cobrar.',
          'Balance: ventas menos gastos, mes a mes, y Fijos y variables: lo que pagaron los gastos fijos, lo demás, y cuánto hay que vender para cubrir los fijos.',
        ],
      },
      {
        titulo: 'Cómo se calcula',
        puntos: [
          'Por producto, por categoría y en la ganancia se cuenta lo cobrado: el descuento de una venta se reparte entre sus productos según lo que sumó cada uno, así los totales dan igual que en Ventas.',
          'Las facturas surtidas suman a su categoría y, por producto, van en su propia fila («Facturas surtidas»). Lo que no se vendió marca los productos cuya categoría vendió surtidas, porque una surtida no dice cuáles se llevó, y no lista lo que se creó después del período.',
          'Si hay ventas sin el detalle de sus productos, como las viejas cargadas sin productos, Productos avisa cuánto suman: no están en su tabla.',
          'En la caja, un medio no compensa a otro: si falta efectivo y sobra tarjeta, el cierre tiene diferencia. Lo que queda dentro de la tolerancia cierra, pero cuenta en lo que faltó o sobró.',
          'Lo que se dejó de cobrar suma los descuentos, los precios bajados a mano contra el precio que tenía el menú al cobrar (un aumento posterior no los agranda; las ventas de antes del 28/11/2026, contra el de hoy; cobrar más caro, como Pedidos Ya, no cuenta), las ventas anuladas, y cuenta las editadas, cada una con quién y el motivo.',
          'Lo que hay que vender para cubrir los fijos supone que los variables crecen con lo vendido: fijos dividido lo que queda de cada peso después de los variables.',
        ],
      },
      {
        titulo: 'El período',
        puntos: [
          'Sin fechas elegidas, va del 1 del mes a hoy. Elegí Hoy, Semana o Mes, 3 meses (desde el 1 de hace dos meses) o Año (desde el 1 de enero), o prendé Personalizado para poner otras fechas.',
          'Hasta 62 días se ve día por día; un período más largo, por mes.',
          'Las tablas de cada bloque muestran las primeras 10; Ver todos abre el bloque entero.',
        ],
      },
      {
        titulo: 'Qué tenés que saber',
        puntos: [
          'Los números salen del mismo cálculo que Inicio: el mismo dato no da distinto en dos pantallas.',
          'Lo anulado no cuenta. Las ventas son todas las cargadas en el sistema.',
          'Un producto que cambió de categoría cuenta en la que tiene hoy.',
          'En Balance, un mes sin gastos cargados muestra solo las ventas, sin balance.',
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
          'Caja: vende en el mostrador, carga el cierre de su turno y ve sus propios cierres. No ve lo vendido en el día, para contar la caja a ciegas, y no anula. Solo ve sus ventas de los últimos 30 minutos y puede editarlas en ese tiempo, con motivo.',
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
          'Cada rol y cada estado tiene su color, así se distinguen de un vistazo. El rol tiñe la inicial y la píldora Rol: violeta Admin, turquesa Caja y amarillo Pendiente. La etiqueta del estado: naranja Pendiente, verde Activa, gris Desactivada y rojo Rechazada.',
          'Los estados son Pendiente (invitado que espera un rol), Activa y Desactivada. Rechazada queda solo en cuentas viejas: desde la pantalla ya no se puede rechazar a nadie, y a quien no le das un rol queda Pendiente sin ver nada.',
          'Los que esperan un rol van primero, y el menú de la izquierda muestra cuántos son. La cantidad de resultados se ve arriba a la derecha de Las cuentas.',
          'En Buscar por nombre o email la lista se filtra mientras escribís. El estado filtra Todos, Esperando rol, Activos o Desactivados. La lista se pagina de a 25, con las flechas del pie, y si nada coincide aparece Sin cuentas.',
        ],
      },
      {
        titulo: 'Qué podés hacer con una cuenta',
        puntos: [
          'El rol se elige en la píldora Rol, al pie de la tarjeta: Caja o Admin a quien se registró, o el cambio de rol de alguien que ya entra. Se asigna en el momento, sin pedir confirmación. Pendiente le saca el rol y lo deja esperando.',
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
      'Todo lo que se cargó o se cambió en el sistema, quién lo hizo y cuándo. La anota el sistema solo, en cada cambio. Solo la ve el Admin.',
    temas: [
      {
        titulo: 'Cómo se lee',
        puntos: [
          'Va de lo más nuevo a lo más viejo, de a 50 por página, y arranca en los últimos 7 días. Con las flechas del pie pasás de página.',
          'Cada movimiento es una tarjeta: su título («Retiro cargado», «Venta anulada»), una línea con sus datos principales, quién lo hizo y de qué módulo es. A la derecha, el día y la hora, y el botón Ver detalle.',
          'El ícono de la izquierda dice qué se hizo: verde un alta, rojo una anulación, gris una desactivación, azul una reactivación y violeta un cambio, un reseteo o un cambio de contraseña.',
          'Lo que se carga junto es una sola tarjeta: una venta con lo que llevó y cómo se pagó, un cierre con sus retiros, ingresos, gastos y tipos de venta. Esas partes no se listan aparte, salvo que se cambien o se anulen.',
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
