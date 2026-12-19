import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

describe('ayudas', () => {
  it('cada ayuda tiene titulo, introduccion y al menos un tema con puntos', () => {
    for (const ayuda of Object.values(AYUDAS)) {
      expect(ayuda.titulo).toMatch(/^Cómo funciona /);
      expect(ayuda.introduccion.length).toBeGreaterThan(0);
      expect(ayuda.temas.length).toBeGreaterThan(0);
      for (const tema of ayuda.temas) expect(tema.puntos.length).toBeGreaterThan(0);
    }
  });

  it('Inicio y Mi cuenta tienen la suya', () => {
    expect(AYUDAS.inicio.titulo).toBe('Cómo funciona Inicio');
    expect(AYUDAS.cuenta.titulo).toBe('Cómo funciona Mi cuenta');
  });

  it('la ayuda de Inicio cuenta todo lo que se ve en la pantalla', () => {
    const texto = AYUDAS.inicio.temas.flatMap((t) => [t.titulo, ...t.puntos]).join(' ');
    for (const parte of [
      'ayer sin cierre',
      'pagos vencidos',
      'No abrió',
      'en pesos',
      'La barra dice',
      'Ventas:',
      'Gastos:',
      'Balance:',
      'Ticket promedio:',
      'las ventas menos los gastos',
      'dividido',
      'hoy y los 6 días anteriores',
      'acumulado',
      'torta',
      'medallas',
      'Otras',
    ]) {
      expect(texto).toContain(parte);
    }
  });

  it.each([
    [
      'gastos',
      [
        'Pagados',
        'flechas',
        'Próximos pagos',
        'Falta pagar este mes',
        'Para clasificar',
        'Listo',
        'Fijo',
        'De caja',
        'Ayer',
        'Se repite',
        'Ya lo pagaste',
        'no puede ser futura',
        'Todavía no',
        'Pagado',
        'Anotar el pago',
        'No se paga',
        'vuelve a Próximos pagos',
        'Pide proveedor',
        'Sin clasificar',
        'motivo',
        'Efectivo de la caja',
        'monto, la fecha ni el medio',
        '12.345,50',
        'Cargar igual',
        'no sale de la caja',
        'Filtrá por categoría',
        'se cargan en Compras',
        'Editar la compra',
      ],
    ],
    [
      'fijos',
      [
        'por pagar',
        'Pagado',
        'antes de que venza',
        'último día del mes',
        'próximos',
        'próximo pago',
        'Pausado',
        'atrasado',
        'seis',
      ],
    ],
    [
      'ventas',
      // Sin carga a mano desde el pedido 102: se vende solo en Vender.
      ['mostrador', 'Vender', 'tipo de venta', 'motivo', 'quién la cobró'],
    ],
    ['canales', ['Vender', 'PedidosYa', 'desactivado']],
    ['inicio-encargado', ['cierres con diferencia', 'Tocá un aviso', 'Con el tacho']],
    ['costos', ['El encargado ve lo que cuesta y a cuánto se vende']],
    [
      'caja',
      [
        'Fondo inicial',
        'Efectivo contado',
        'a ciegas',
        'Retiros',
        // El gasto de la caja lleva su categoría desde el pedido 105.
        'su categoría',
        'un cierre por turno',
        'día anterior',
        'Avisale al encargado o a un administrador',
        'En Cierres ves',
      ],
    ],
    [
      'control',
      [
        'Pendiente',
        'Cierra',
        'Con diferencia',
        'Fondo distinto',
        'tolerancia',
        'pendientes',
        'anula',
        'gastos',
        'No abrió',
        'Deshacer',
        'cada medio por separado',
        'Editar',
      ],
    ],
    [
      'menu',
      [
        'Cómo se vende',
        'Mismo precio para todos los productos',
        'pisarlo',
        'Más vendido',
        'Artesanal',
        'Nuevo',
        'foto',
        'Ocultar',
        'Desactivar',
        'al guardar',
      ],
    ],
    [
      'aumento',
      [
        'negativo',
        '$100',
        'Ver cambios',
        'Aplicar aumento',
        'ocultos',
        'precio para todos',
        'deshacer',
      ],
    ],
    [
      'reportes',
      [
        'Hoy, Semana o Mes',
        'Personalizado',
        'seis apartados',
        'Cobros',
        'medio de pago',
        'día de la semana',
        'Por categoría',
        'Lo que no se vendió',
        'proveedor',
        'Caja y equipo',
        'no compensa',
        'tolerancia',
        'surtidas suman a su categoría',
        'creó después del período',
        'sin el detalle de sus productos',
        'Ver todos',
        'Balance',
        'por mes',
        'Inicio',
      ],
    ],
    [
      'usuarios',
      [
        'Invitado',
        'Caja: vende',
        'Encargado: ',
        'Admin',
        'Desactivar',
        'Reactivar',
        'Resetear',
        'una sola vez',
        'al menos un administrador',
        'Buscar por nombre o email',
      ],
    ],
    [
      'auditoria',
      [
        'últimos 7 días',
        'El sistema',
        'anterior',
        'nuevo',
        'no se puede editar ni borrar',
        'contraseña',
        'Cargado por',
        'el encargado y el admin',
      ],
    ],
    ['cuenta', ['6 caracteres', 'administrador', 'Salir', 'temporal']],
  ] as const)('la ayuda de %s cuenta lo que hace su pantalla', (clave, partes) => {
    const ayuda = AYUDAS[clave];
    const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(
      ' ',
    );
    for (const parte of partes) expect(texto).toContain(parte);
  });

  it('Reportes no compara contra otro período (pedido 127)', () => {
    const { temas } = AYUDAS.reportes;
    const texto = temas.flatMap((t) => [t.titulo, ...t.puntos]).join(' ');
    expect(texto).not.toMatch(/compar/i);
  });

  it('Inicio ya no ata el aviso de ayer a las ventas, y Caja no edita', () => {
    const inicio = AYUDAS.inicio.temas.flatMap((t) => t.puntos).join(' ');
    expect(inicio).not.toContain('no hubo ventas');
    const caja = AYUDAS.caja.temas.flatMap((t) => t.puntos).join(' ');
    expect(caja).not.toContain('tocá Editar');
  });

  it('la ayuda de Vender cuenta cómo se arma el ticket y cómo se cobra', () => {
    const ayuda = AYUDAS.vender;
    const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => t.puntos)].join(' ');
    for (const parte of ['Tocá', 'dos medios', 'precio del menú', 'a ciegas', 'admin']) {
      expect(texto).toContain(parte);
    }
  });

  it('Vender, Caja y el control cuentan los turnos y la traba del cierre (pedido 98)', () => {
    const texto = (clave: 'vender' | 'caja' | 'control') =>
      AYUDAS[clave].temas.flatMap((t) => t.puntos).join(' ');
    expect(texto('vender')).toContain('Postergar 10 min');
    expect(texto('caja')).toContain('un cierre por turno');
    expect(texto('caja')).not.toContain('un cierre por día');
    expect(texto('control')).toContain('Horas de cierre');
  });

  it('ninguna ayuda habla de Fudo: Manteca lo dejó (pedido 89)', () => {
    for (const ayuda of Object.values(AYUDAS)) {
      const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])];
      expect(texto.join(' ')).not.toContain('Fudo');
    }
  });

  it('Reportes no ofrece atajos que la pantalla no tiene', () => {
    const texto = AYUDAS.reportes.temas.flatMap((t) => t.puntos).join(' ');
    expect(texto).not.toContain('esta semana');
    expect(texto).not.toContain('Mes pasado');
    expect(texto).not.toContain('Últimos 7 días');
  });

  it('cada pantalla del panel tiene su ayuda', () => {
    const claves = [
      'inicio',
      'inicio-encargado',
      'cuenta',
      'proveedores',
      'compras',
      'materia-prima',
      'costos',
      'gastos',
      'fijos',
      'vender',
      'ventas',
      'canales',
      'caja',
      'control',
      'menu',
      'aumento',
      'reportes',
      'usuarios',
      'auditoria',
    ];
    expect(Object.keys(AYUDAS).sort()).toEqual([...claves].sort());
  });
});
