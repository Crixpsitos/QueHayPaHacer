/** Esqueleto del Studio mientras se resuelven cookies/tokens: misma estructura que el marco real (menú de 248 px y contenido). */
export function StudioShellFallback() {
  return (
    <div className="studio-theme flex min-h-screen bg-background" aria-busy="true">
      <div className="hidden w-[248px] shrink-0 border-r border-border bg-white p-6 lg:block">
        <div className="h-6 w-40 animate-pulse rounded bg-zinc-100" />
        <div className="mt-3 h-6 w-28 animate-pulse rounded-full bg-zinc-100" />
        <div className="mt-8 space-y-3">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-10 w-full animate-pulse rounded-xl bg-zinc-100" />)}
        </div>
      </div>
      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
          <div className="h-9 w-72 animate-pulse rounded bg-zinc-100" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-zinc-100" />)}
          </div>
          <div className="mt-6 h-80 animate-pulse rounded-3xl bg-zinc-100" />
        </div>
      </main>
    </div>
  );
}
