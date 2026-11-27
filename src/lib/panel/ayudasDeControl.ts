import type { Ayuda, ClaveDeAyuda } from './ayudasDeLaBase';

/** Las ayudas de los modulos para controlar el negocio: reportes, usuarios y auditoria. */
export const AYUDAS_DE_CONTROL: Partial<Record<ClaveDeAyuda, Ayuda>> = {
  reportes: {
    titulo: 'Cómo funciona Reportes',
    introduccion:
      'Para entender por qué un mes fue mejor o peor, en qué se fue la plata y dónde no cierra la caja. Inicio muestra cómo viene el mes; acá se busca el porqué.',
    temas: [
      {
        titulo: 'Qué reportes hay',
        puntos: [
          'Ventas por período: cuánto se vendió cada día, cuántas ventas y el ticket promedio.',
          'Ventas por producto: cuánto dejó cada producto y cuántos se vendieron de cada forma de venta.',
          'Ganancia por producto: cuánto dejó cada producto después de lo que costó hacerlo, con el costo guardado en cada venta. Lo vendido sin costo se cuenta aparte.',
          'Ventas por categoría: cuánto dejó cada categoría del menú.',
          'Por producto, por categoría y en la ganancia se cuenta lo cobrado: el descuento de una venta se reparte entre sus productos según lo que sumó cada uno, así los totales dan igual que en Ventas por período.',
          'Ventas por tipo de venta: cuánto entró por el mostrador (Local) y cuánto por encargos, comercios y los demás tipos, con la parte del total de cada uno.',
          'Gastos por categoría y Gastos por período: en qué se fue la plata y cuánto se gastó cada día o cada mes.',
          'Caja: los cierres de cada día, quién los cargó y los días sin cierre.',
          'Balance: ventas menos gastos, con los gastos abiertos por categoría.',
        ],
      },
      {
        titulo: 'El período',
        puntos: [
          'Sin fechas elegidas, va del 1 del mes a hoy. Elegí otras fechas o usá un atajo: Este mes, Mes pasado o Últimos 7 días.',
          'Hasta 62 días se ve día por día; un período más largo, por mes.',
        ],
      },
      {
        titulo: 'La comparación',
        puntos: [
          'Un período que empieza el día 1 se compara con los mismos días del mes anterior, igual que en Inicio. Cualquier otro, con el anterior del mismo largo.',
          'En Comparar podés elegir otro período a mano, por ejemplo el mismo mes del año pasado.',
          'Cada número muestra cuánto cambió, en pesos y en porcentaje. Si el otro período no tiene datos, dice que no hay con qué comparar.',
          'En el gráfico los dos períodos van superpuestos: el día 1 con el día 1.',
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
