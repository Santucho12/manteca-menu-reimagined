import { exigirPagina } from '@/lib/acceso/servidor';

// El frente se rehace desde cero (Santiago, 2026-11-21): por ahora, vacía. La lógica y las
// acciones siguen en su lugar.
export default async function Pagina() {
  await exigirPagina('admin');
  return null;
}
