import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// La nota de una cifra puede ocupar dos líneas (Productos, pedido 155): el punto va junto a la
// primera, redondo, sin que el texto lo achate.
const cifra = readFileSync('src/components/bento/Cifra.tsx', 'utf8');

describe('la nota de una cifra', () => {
  it('el punto no se achica y va a la altura de la primera línea', () => {
    expect(cifra).toContain('mt-2 flex items-start gap-2 text-[13px] leading-snug text-slate-500');
    expect(cifra).toContain("'mt-[7px] size-1.5 shrink-0 rounded-full'");
  });
});
