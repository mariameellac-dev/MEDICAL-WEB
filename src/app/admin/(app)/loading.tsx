/** Affiché instantanément au clic sur un menu, pendant que la page se charge (le menu reste en place). */
export default function AdminLoading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Chargement de la page…</span>
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg bg-gray-200" />
          <div className="h-4 w-72 max-w-full rounded bg-gray-100" />
        </div>
        <div className="hidden h-10 w-40 rounded-full bg-gray-200 sm:block" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card h-28 p-4">
            <div className="h-4 w-24 rounded bg-gray-100" />
            <div className="mt-3 h-7 w-12 rounded bg-gray-200" />
          </div>
        ))}
      </div>
      <div className="card mt-6 space-y-3 p-5">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="size-9 shrink-0 rounded-full bg-gray-100" />
            <div className="h-4 flex-1 rounded bg-gray-100" />
            <div className="hidden h-4 w-24 rounded bg-gray-100 sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
