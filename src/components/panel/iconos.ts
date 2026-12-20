import {
  ShoppingCart,
  Calculator,
  Search,
  House,
  ChartColumn,
  ListChecks,
  Receipt,
  ShoppingBag,
  Truck,
  UserCog,
  UtensilsCrossed,
  CircleDollarSign,
  Users,
  Package,
  type LucideIcon,
} from 'lucide-react';
import type { EnlaceDelPanel } from '@/lib/acceso/estados';

// Plan Reminder Pro no tiene estas secciones: los eligio Claude (skill estetica-panel).
export const ICONOS_DEL_PANEL: Record<EnlaceDelPanel['clave'], LucideIcon> = {
  inicio: House,
  menu: UtensilsCrossed,
  ventas: ShoppingBag,
  compras: ShoppingCart,
  proveedores: Truck,
  'materia-prima': Package,
  costos: Calculator,
  gastos: Receipt,
  caja: CircleDollarSign,
  reportes: ChartColumn,
  cierres: ListChecks,
  usuarios: Users,
  auditoria: Search,
  cuenta: UserCog,
};
