import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Santiago no quiere ver nunca el ícono de destellos, en ninguna parte del sistema (2026-11-21).
const PROHIBIDOS = /\b(Sparkles?|WandSparkles|SparklesIcon)\b/;

const archivosDelCodigo = (carpeta: string) =>
  readdirSync(carpeta, { recursive: true, encoding: 'utf8' })
    .filter((archivo) => /\.(ts|tsx)$/.test(archivo) && !/\.test\.tsx?$/.test(archivo))
    .map((archivo) => join(carpeta, archivo));

describe('los íconos prohibidos', () => {
  it('ningún archivo del sistema usa el ícono de destellos', () => {
    const conDestellos = archivosDelCodigo('src').filter((archivo) =>
      PROHIBIDOS.test(readFileSync(archivo, 'utf8')),
    );
    expect(conDestellos).toEqual([]);
  });
});
