import { diaEnArgentina } from '../src/lib/fechas';
import { clienteSecretoDePruebas } from '../tests/clientes';
import { leerEntornoPruebas } from '../tests/entorno-pruebas';
import { iniciarSesion } from '../tests/iniciar-sesion';
import { idDelLocalPrincipal } from '../tests/locales';
import { prepararBaseDePruebas } from '../tests/preparar';
import { escribirCierres, escribirGastos, escribirVentas } from './ejemplos/escribir';
import { formasDelLocal, idsPorNombre } from './ejemplos/local';
import { planDeEjemplo } from './ejemplos/plan';

// Llena diciembre en el local principal de la base de pruebas (Santiago, 2026-12-10): ventas,
// cierres por turno, retiros y gastos de cada día hasta ayer. El resto de las tablas lo siembra
// supabase/semillas/diciembre.sql. Solo en pruebas: el cliente secreto lo comprueba.
await prepararBaseDePruebas();
const secreto = clienteSecretoDePruebas();
const contrasena = leerEntornoPruebas().CONTRASENA_USUARIOS_PRUEBA;
const admin = await iniciarSesion('prueba.admin@manteca.test', contrasena);
const caja = await iniciarSesion('prueba.caja@manteca.test', contrasena);
const local = await idDelLocalPrincipal(secreto);
// HASTA (sin incluir) y DIAS llenan otro período: HASTA=2026-12-01 DIAS=30 es noviembre.
const hoy = process.env.HASTA ?? diaEnArgentina(new Date());
const dias = Number(process.env.DIAS ?? Number(hoy.slice(8, 10)) - 1);

const usuario = async (email: string) => {
  const { data } = await secreto.auth.admin.listUsers({ perPage: 1000 });
  return data.users.find((u) => u.email === email)!.id;
};
const [adminId, cajaId] = await Promise.all([
  usuario('prueba.admin@manteca.test'),
  usuario('prueba.caja@manteca.test'),
]);

// Lo de diciembre que ya estaba: sus días y turnos con cierre no se vuelven a cerrar.
const { data: yaCerrados } = await secreto
  .from('cierres_de_caja')
  .select('fecha, turno')
  .eq('local_id', local)
  .lte('fecha', hoy);
const cerrado = new Set((yaCerrados ?? []).map((c) => `${c.fecha}:${c.turno}`));

const plan = planDeEjemplo(
  Number(process.env.SEMILLA ?? 1212),
  hoy,
  await formasDelLocal(caja),
  dias,
);
const canales = await idsPorNombre(secreto, 'canales_de_venta', local);
const soloGastos = process.env.SOLO === 'gastos';
const canalLocal = canales.get('Local')!;
if (!soloGastos)
  await escribirVentas(
    secreto,
    { local, creadoPor: cajaId, origen: 'mostrador', enLaCaja: true, canalDe: () => canalLocal },
    plan.ventas,
  );
if (!soloGastos)
  await escribirVentas(
    secreto,
    {
      local,
      creadoPor: adminId,
      origen: 'manual',
      enLaCaja: false,
      canalDe: (v) => canales.get(v.tipo) ?? canales.get('Otro')!,
    },
    plan.aMano,
  );
if (!soloGastos)
  await escribirCierres(
    caja,
    plan.cierres.filter((c) => !cerrado.has(`${c.fecha}:${c.turno}`)),
  );
// Los proveedores del plan, con los nombres que tienen en este local.
const NOMBRES: Record<string, string> = {
  'Molino San Jorge': 'Molino San José',
  'Distribuidora La Dulce': 'Distribuidora Dulce',
};
const proveedores = await idsPorNombre(secreto, 'proveedores', local);
if (!proveedores.has('Envases del Centro')) {
  await admin
    .from('proveedores')
    .insert({ nombre: 'Envases del Centro', que_compra: 'Cajas, bolsas y vasos' });
}
const gastos = plan.gastos.map((g) => ({
  ...g,
  proveedor: g.proveedor ? (NOMBRES[g.proveedor] ?? g.proveedor) : null,
}));
await escribirGastos(admin, local, gastos);

console.log(
  `Diciembre sembrado en Manteca: ${plan.ventas.length + plan.aMano.length} ventas, ` +
    `${plan.cierres.length} cierres y ${plan.gastos.length} gastos.`,
);
