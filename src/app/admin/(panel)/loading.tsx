// Sin esto, el clic queda quieto hasta que el servidor termina, y Next no puede precargar
// ninguna seccion: con la carga, la pantalla cambia al instante y los datos llegan despues.
export default function CargandoLaSeccion() {
  const bloque = 'rounded-[28px] bg-slate-200/60 animate-pulse';
  return (
    <div role="status" aria-label="Cargando la sección" className="space-y-7">
      <div className="flex items-center gap-4">
        <div className="size-14 shrink-0 animate-pulse rounded-[20px] bg-slate-200/80" />
        <div className="space-y-2">
          <div className="h-8 w-48 animate-pulse rounded-full bg-slate-200/80" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded-full bg-slate-200/60" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-6 md:gap-5 xl:grid-cols-12">
        <div className={`${bloque} h-36 md:col-span-6 xl:col-span-6`} />
        <div className={`${bloque} h-36 md:col-span-3 xl:col-span-3`} />
        <div className={`${bloque} h-36 md:col-span-3 xl:col-span-3`} />
        <div className={`${bloque} h-80 md:col-span-6 xl:col-span-12`} />
      </div>
    </div>
  );
}
