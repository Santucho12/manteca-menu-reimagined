/**
 * El texto sin tildes ni diéresis y en minúscula: igual que la columna `busqueda` de la base, así
 * «cafe» encuentra «Café» (Santiago, 2026-11-28).
 */
export const sinAcentos = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
