export default function StudioLoading() {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-label="Cargando"><span className="sr-only">Cargando…</span>
      <div className="h-8 w-48 animate-pulse rounded-xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-3xl bg-slate-100" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-3xl bg-slate-100" />
    </div>
  );
}
