import { TRABAJADOR } from '@/lib/sinConexion/trabajador';

// El trabajador del navegador que deja abrir el panel sin internet (pedido 247). Se registra solo
// para /admin/; no-cache hace que el navegador pregunte siempre si cambió.
export const dynamic = 'force-static';

export function GET(): Response {
  return new Response(TRABAJADOR, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
}
