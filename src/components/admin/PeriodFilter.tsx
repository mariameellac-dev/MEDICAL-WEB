import Link from "next/link";
import { PERIOD_LABELS, type PeriodKey } from "@/lib/period";

/** Filtres de période sur une ligne, au-dessus des graphiques : liens rapides + période personnalisée. */
export function PeriodFilter({ base, current, du, au, keys = ["jour", "semaine", "mois", "annee"], extra }: { base: string; current: PeriodKey; du: string; au: string; keys?: PeriodKey[]; extra?: Record<string, string> }) {
  const q = (o: Record<string, string>) => `${base}?${new URLSearchParams({ ...extra, ...o })}`;
  return (
    <div className="no-print mb-6 flex flex-col gap-3 rounded-xl border border-line bg-white p-2 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-1">
        {keys.map((k) => (
          <Link
            key={k}
            href={q({ periode: k })}
            aria-current={current === k ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${current === k ? "bg-med-600 text-white" : "text-ink/75 hover:bg-med-50"}`}
          >
            {PERIOD_LABELS[k]}
          </Link>
        ))}
      </div>
      <form action={base} className="flex flex-wrap items-center gap-2 text-sm">
        {extra && Object.entries(extra).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <input type="hidden" name="periode" value="perso" />
        <label htmlFor="pf-du" className="text-muted">Du</label>
        <input id="pf-du" type="date" name="du" defaultValue={du} className="input min-h-9 w-auto py-1 text-sm" />
        <label htmlFor="pf-au" className="text-muted">au</label>
        <input id="pf-au" type="date" name="au" defaultValue={au} className="input min-h-9 w-auto py-1 text-sm" />
        <button type="submit" className={`btn-sm btn ${current === "perso" ? "bg-med-600 text-white" : "btn-outline"}`}>Appliquer</button>
      </form>
    </div>
  );
}
