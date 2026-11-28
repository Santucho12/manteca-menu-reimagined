/** Los seis apartados de Reportes, en el orden en que se muestran, con lo que responde cada uno. */
export const REPORTES = [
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
    pregunta: 'Qué productos y categorías se vendieron, cuánto dejaron y cuáles no se vendieron.',
  },
  {
    ruta: '/admin/reportes/gastos',
    titulo: 'Gastos',
    pregunta: 'En qué se fue la plata: cada día o cada mes, por categoría y por proveedor.',
  },
  {
    ruta: '/admin/reportes/caja',
    titulo: 'Caja y equipo',
    pregunta: 'Dónde no cierra la caja, lo de cada persona y lo que se dejó de cobrar.',
  },
  {
    ruta: '/admin/reportes/resultado',
    titulo: 'Balance',
    pregunta: 'Ventas menos gastos, mes a mes, y cuánto hay que vender para cubrir los fijos.',
  },
] as const;
