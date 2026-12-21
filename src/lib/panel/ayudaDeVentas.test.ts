import { describe, expect, it } from 'vitest';
import { AYUDAS } from './ayudas';

describe('la ayuda de Ventas', () => {
  it('dice que arranca en el día de hoy (Santiago, 2026-11-20, pedido 102)', () => {
    const texto = AYUDAS.ventas.temas.flatMap((t) => t.puntos).join(' ');
    expect(texto).toContain('Arranca en el día de hoy');
    expect(texto).not.toContain('mes de hoy');
  });
});

describe('sin carga a mano (Santiago, 2026-11-20, pedido 102)', () => {
  const textoDe = (clave: 'ventas' | 'canales' | 'control' | 'reportes') => {
    const ayuda = AYUDAS[clave];
    return [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(' ');
  };

  it.each(['ventas', 'canales', 'control', 'reportes'] as const)(
    'la ayuda de %s no habla de cargar ventas a mano',
    (clave) => {
      expect(textoDe(clave)).not.toMatch(/cargás a mano|cargar una venta a mano|cargala de nuevo/i);
    },
  );

  // El origen ya no se muestra: es el tipo de venta (Santiago, 2026-11-20).
  it('Ventas no habla del origen', () => {
    expect(textoDe('ventas')).not.toMatch(/origen/i);
  });
});

describe('la ayuda de Tipos de venta', () => {
  it('dice cómo se ordenan (pedido 102)', () => {
    const texto = AYUDAS.canales.temas.flatMap((t) => t.puntos).join(' ');
    expect(texto).toContain('arrastrando');
    expect(texto).toContain('orden de los botones en Vender');
  });
});

describe('la ayuda de Ventas al día (pedido 102)', () => {
  const ayuda = AYUDAS.ventas;
  const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(
    ' ',
  );

  it('cuenta la caja por turno, los botones de arriba y las viejas sin productos', () => {
    for (const parte of [
      'caja del turno',
      'Tipos de venta',
      'sin productos',
      'con la fecha de hoy',
    ])
      expect(texto).toContain(parte);
  });

  it('no repite el total de arriba: son las tarjetas', () => {
    expect(texto).not.toContain('El total de arriba');
  });
});

describe('la ayuda de Vender con el frente nuevo (2026-11-21)', () => {
  const ayuda = AYUDAS.vender;
  const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(
    ' ',
  );

  it('cuenta la cuenta, la ventana de cobro, el peso y la docena variada', () => {
    for (const parte of [
      'La cuenta',
      'Cobrar',
      'Confirmar cobro',
      'balanza',
      'docena',
      'Tipo de venta',
    ])
      expect(texto).toContain(parte);
  });

  it('ya no habla de los tres pasos ni de Siguiente', () => {
    expect(texto).not.toContain('tres pasos');
    expect(texto).not.toContain('Siguiente');
  });

  it('cuenta el precio a mano y el total final, con motivo', () => {
    for (const parte of ['Cambiar precio', 'Total final', 'precio a mano'])
      expect(texto).toContain(parte);
  });

  it('ya no manda a cargar a mano lo que no se pudo cobrar', () => {
    expect(texto).not.toContain('el admin la carga después');
  });
});

describe('la ayuda de Ventas con la edición (pedido 102)', () => {
  const ayuda = AYUDAS.ventas;
  const texto = [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(
    ' ',
  );

  it('cuenta cómo se edita, quién y que queda marcada', () => {
    for (const parte of ['Editar', 'motivo', 'Editada', 'la hora siguiente', 'Auditoría'])
      expect(texto).toContain(parte);
    expect(texto).not.toContain('no se edita');
  });

  it('cuenta quién anula y hasta cuándo (pedido 231)', () => {
    expect(texto).toContain('Caja anula las de hoy');
    expect(texto).not.toContain('solo del admin');
  });
});

describe('las ayudas de Vender y Ventas al día (pedido 102)', () => {
  const texto = (clave: 'vender' | 'ventas') =>
    AYUDAS[clave].temas.flatMap((t) => t.puntos).join(' ');

  it('Vender cuenta el descuento y que sin internet la venta queda en el equipo', () => {
    for (const parte of ['Hacer un descuento', 'porcentaje', 'queda en este equipo'])
      expect(texto('vender')).toContain(parte);
  });

  it('Vender cuenta qué hacer con una venta sin mandar y que corregir conserva el precio (239)', () => {
    for (const parte of ['Corregir', 'Descartar', 'no se manda sola'])
      expect(texto('vender')).toContain(parte);
    expect(texto('vender')).not.toContain('No cierres la pestaña');
    expect(texto('vender')).not.toContain('Sin motivo no se aplica');
    expect(texto('ventas')).toContain('conserva el precio con que se cobró');
    expect(texto('ventas')).not.toContain('Se cobra con los precios del menú de hoy');
  });

  it('Ventas cuenta el filtro por empleado, el descuento y el precio por cantidad', () => {
    for (const parte of ['empleado', 'descuento', 'por cantidad'])
      expect(texto('ventas')).toContain(parte);
  });
});

describe('las ayudas de Ventas y Tipos de venta con el frente nuevo (2026-11-21)', () => {
  const texto = (clave: 'ventas' | 'canales') => {
    const ayuda = AYUDAS[clave];
    return [ayuda.introduccion, ...ayuda.temas.flatMap((t) => [t.titulo, ...t.puntos])].join(' ');
  };

  it('Ventas cuenta los períodos rápidos y el personalizado', () => {
    for (const parte of ['Semana', 'Mes', 'Personalizado', 'calendario'])
      expect(texto('ventas')).toContain(parte);
  });

  it('Ventas cuenta la tabla del detalle; Cobrado ya no lleva gráfico (2026-11-21)', () => {
    expect(texto('ventas')).toContain('subtotal');
    expect(texto('ventas')).not.toContain('gráfico');
  });

  it('Tipos de venta cuenta el interruptor, el lápiz y el tacho de cada fila', () => {
    for (const parte of ['interruptor', 'lápiz', 'tacho'])
      expect(texto('canales')).toContain(parte);
  });
});
