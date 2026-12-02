import { Wallet } from 'lucide-react';
import Link from 'next/link';
import { Aviso } from '@/components/bento/Pildoras';
import { enlaceDeLaCompra } from '@/lib/compras/destino';
import { loQueTeDebe, textoDeLoQueTeDebe, type Debe } from '@/lib/compras/nueva';

type Props = { aFavor: Debe[]; proveedorId: string };

/**
 * Si el proveedor elegido te debe dinero o mercadería de una compra anterior, se recuerda al
 * pedirle (pedido 203). La compra se abre aparte, para no perder lo que se está cargando.
 */
export function LoQueTeDebe({ aFavor, proveedorId }: Props) {
  const casos = loQueTeDebe(aFavor, proveedorId);
  const texto = textoDeLoQueTeDebe(casos);
  if (!texto) return null;
  return (
    <Aviso tono="naranja" icono={Wallet}>
      {texto}{' '}
      <Link
        href={enlaceDeLaCompra(casos[0]!.compraId)}
        target="_blank"
        className="font-semibold underline underline-offset-2"
      >
        Ver la compra
      </Link>
    </Aviso>
  );
}
