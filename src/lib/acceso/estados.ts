export type Rol = 'invitado' | 'caja' | 'encargado' | 'admin';

export type PerfilDeAcceso = {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  debe_cambiar_contrasena: boolean;
};

export type EstadoDeAcceso = 'sin-sesion' | 'desactivado' | 'cambiar-contrasena' | Rol;

/**
 * Lo que pide cada pagina: publica (ingreso y registro), panel, cuenta, caja (vender, las ventas y
 * los cierres del local), encargado (operar el local), admin o el cambio obligado (pedido 231).
 */
export type Pagina =
  'publica' | 'panel' | 'cuenta' | 'caja' | 'encargado' | 'admin' | 'cambiar-contrasena';

export type EnlaceDelPanel = {
  clave:
    | 'inicio'
    | 'menu'
    | 'ventas'
    | 'proveedores'
    | 'compras'
    | 'materia-prima'
    | 'costos'
    | 'gastos'
    | 'caja'
    | 'reportes'
    | 'cierres'
    | 'usuarios'
    | 'auditoria'
    | 'cuenta';
  href: string;
  texto: string;
  /** El titulo del grupo de la barra lateral; Mi cuenta no lleva: va aparte, abajo. */
  grupo?: 'Día a día' | 'Plata' | 'Mercadería' | 'Ajustes';
};

const INGRESAR = '/admin/ingresar';
const PANEL = '/admin';
const RUTAS_ABIERTAS = ['/admin/ingresar', '/admin/registro'];

// Quien entra a cada pagina que exige sesion.
const PERMITIDOS: Record<Exclude<Pagina, 'publica'>, readonly EstadoDeAcceso[]> = {
  panel: ['invitado', 'encargado', 'caja', 'admin'],
  cuenta: ['caja', 'encargado', 'admin'],
  caja: ['caja', 'encargado', 'admin'],
  encargado: ['encargado', 'admin'],
  admin: ['admin'],
  'cambiar-contrasena': ['cambiar-contrasena'],
};

// Sin Vender ni Cargar cierre: al lado de Ventas y Cierres parecían repetidos, y cada uno es el
// botón de arriba de su sección (Santiago, 2026-12-19, pedido 236).
const DE_CAJA: EnlaceDelPanel[] = [
  { clave: 'ventas', href: '/admin/ventas', texto: 'Ventas' },
  { clave: 'cierres', href: '/admin/caja/mis-cierres', texto: 'Cierres' },
  { clave: 'cuenta', href: '/admin/cuenta', texto: 'Mi cuenta' },
];

const DE_ADMIN: EnlaceDelPanel[] = [
  // Sin Vender: el admin entra desde Ventas, y la barra entra entera en una pantalla baja.
  { clave: 'inicio', href: '/admin', texto: 'Inicio', grupo: 'Día a día' },
  { clave: 'ventas', href: '/admin/ventas', texto: 'Ventas', grupo: 'Día a día' },
  { clave: 'caja', href: '/admin/caja/control', texto: 'Caja', grupo: 'Día a día' },
  { clave: 'gastos', href: '/admin/gastos', texto: 'Gastos', grupo: 'Plata' },
  // Segunda fase: por ahora la navegación solo avisa "Próximamente" (src/lib/acceso/proximamente.ts).
  { clave: 'costos', href: '/admin/costos', texto: 'Costos', grupo: 'Plata' },
  { clave: 'reportes', href: '/admin/reportes', texto: 'Reportes', grupo: 'Plata' },
  // Compras vuelve a ser una sección (pedido 199).
  { clave: 'compras', href: '/admin/compras', texto: 'Compras', grupo: 'Mercadería' },
  { clave: 'proveedores', href: '/admin/proveedores', texto: 'Proveedores', grupo: 'Mercadería' },
  {
    clave: 'materia-prima',
    href: '/admin/materia-prima',
    texto: 'Materia prima',
    grupo: 'Mercadería',
  },
  { clave: 'menu', href: '/admin/menu', texto: 'Menú', grupo: 'Ajustes' },
  { clave: 'usuarios', href: '/admin/usuarios', texto: 'Usuarios', grupo: 'Ajustes' },
  { clave: 'auditoria', href: '/admin/auditoria', texto: 'Auditoría', grupo: 'Ajustes' },
  { clave: 'cuenta', href: '/admin/cuenta', texto: 'Mi cuenta' },
];

// El encargado opera el local: todo menos los reportes y las cuentas (Santiago, 2026-12-18).
const SOLO_DEL_ADMIN: EnlaceDelPanel['clave'][] = ['reportes', 'usuarios'];

const ENLACES: Partial<Record<EstadoDeAcceso, EnlaceDelPanel[]>> = {
  caja: DE_CAJA,
  encargado: DE_ADMIN.filter(({ clave }) => !SOLO_DEL_ADMIN.includes(clave)),
  admin: DE_ADMIN,
};

export function estadoDeAcceso(perfil: PerfilDeAcceso | null): EstadoDeAcceso {
  if (!perfil) return 'sin-sesion';
  if (!perfil.activo) return 'desactivado';
  if (perfil.debe_cambiar_contrasena) return 'cambiar-contrasena';
  return perfil.rol;
}

/** Si alguien con ese estado entra a lo que pide ese permiso: tambien decide si ve un boton. */
export const puedeEntrar = (estado: EstadoDeAcceso, pagina: Exclude<Pagina, 'publica'>): boolean =>
  PERMITIDOS[pagina].includes(estado);

/** Adonde mandar a alguien que pide una pagina, o null si puede verla. */
export function destinoDe(estado: EstadoDeAcceso, pagina: Pagina): string | null {
  if (pagina === 'publica') {
    return estado === 'sin-sesion' || estado === 'desactivado' ? null : PANEL;
  }
  if (estado === 'sin-sesion') return INGRESAR;
  if (estado === 'desactivado') return '/admin/salir?motivo=desactivada';
  if (puedeEntrar(estado, pagina)) return null;
  return estado === 'cambiar-contrasena' ? '/admin/cambiar-contrasena' : PANEL;
}

/** Si una ruta exige sesion. Ingreso y registro quedan abiertos. */
export function requiereSesion(ruta: string): boolean {
  if (RUTAS_ABIERTAS.some((abierta) => ruta === abierta || ruta.startsWith(`${abierta}/`))) {
    return false;
  }
  return ruta === PANEL || ruta.startsWith(`${PANEL}/`);
}

export function enlacesDelPanel(estado: EstadoDeAcceso): EnlaceDelPanel[] {
  return ENLACES[estado] ?? [];
}
