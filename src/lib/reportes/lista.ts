/**
 * Los seis apartados de Reportes, en el orden en que se muestran, con lo que responde cada uno.
 * De lo general a lo particular, en tres filas de dos (Santiago, 2026-11-28, pedido 162): cómo
 * terminó (Balance y Ventas), cómo se vende (Cobros y Productos) y la plata que sale con el
 * control de la caja (Gastos y Caja y equipo).
 */
export const REPORTES = [
  {
    ruta: '/admin/reportes/resultado',
    titulo: 'Balance',
    pregunta:
      'Lo que vendiste, lo que gastaste y lo que te quedó; lo que retiraste, lo que debés y cada día.',
  },
  {
    ruta: '/admin/reportes/ventas',
    titulo: 'Ventas',
    pregunta:
      'Cuánto se vendió, cada día o cada mes, qué día de la semana, a qué hora y en qué turno.',
  },
  {
    ruta: '/admin/reportes/cobros',
    titulo: 'Cobros',
    pregunta: 'Cuánto entró por cada medio de pago y por cada tipo de venta.',
  },
  {
    ruta: '/admin/reportes/productos',
    titulo: 'Productos',
    pregunta: 'Qué categorías y productos se vendieron, cuánto dejaron y cuáles no se vendieron.',
  },
  {
    ruta: '/admin/reportes/gastos',
    titulo: 'Gastos',
    pregunta: 'En qué se fue la plata: cada día o cada mes, por categoría y por proveedor.',
  },
  {
    ruta: '/admin/reportes/caja',
    titulo: 'Caja y equipo',
    pregunta: 'Dónde no cierra la caja, lo de cada turno y de cada persona, y cada cierre.',
  },
] as const;
