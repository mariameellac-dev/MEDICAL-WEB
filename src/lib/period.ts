import { addDays, parseYmd, startOfDay, startOfWeek, ymd } from "./time";

export type PeriodKey = "jour" | "semaine" | "mois" | "annee" | "perso";
export const PERIOD_LABELS: Record<PeriodKey, string> = {
  jour: "Aujourd'hui",
  semaine: "Cette semaine",
  mois: "Ce mois",
  annee: "Cette année",
  perso: "Période personnalisée",
};

/** Période [from, to[ à partir des paramètres ?periode=&du=&au= (heure d'Abidjan = UTC). */
export function resolvePeriod(sp: { periode?: string; du?: string; au?: string }, fallback: PeriodKey = "mois") {
  const today = startOfDay(new Date());
  const key = (sp.periode && sp.periode in PERIOD_LABELS ? sp.periode : fallback) as PeriodKey;
  let from: Date;
  let to: Date;
  switch (key) {
    case "jour":
      from = today;
      to = addDays(today, 1);
      break;
    case "semaine":
      from = startOfWeek(today);
      to = addDays(from, 7);
      break;
    case "annee":
      from = new Date(Date.UTC(today.getUTCFullYear(), 0, 1));
      to = new Date(Date.UTC(today.getUTCFullYear() + 1, 0, 1));
      break;
    case "perso": {
      const a = parseYmd(sp.du ?? "") ?? addDays(today, -29);
      const b = parseYmd(sp.au ?? "") ?? today;
      from = a <= b ? a : b;
      to = addDays(a <= b ? b : a, 1);
      if (to.getTime() - from.getTime() > 400 * 86_400_000) to = addDays(from, 400);
      break;
    }
    default:
      from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
      to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  }
  return { key, from, to, du: ymd(from), au: ymd(addDays(to, -1)), label: PERIOD_LABELS[key] };
}

const dayFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "short" });
const longFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Regroupe des dates par jour (ou par mois si > 62 jours) pour un histogramme. */
export function bucketize(dates: Date[], from: Date, to: Date) {
  const days = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  if (days > 62) {
    const out: { label: string; value: number; tip: string }[] = [];
    const idx = new Map<string, number>();
    for (let d = new Date(from); d < to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
      idx.set(ymd(d).slice(0, 7), out.length);
      out.push({ label: monthFmt.format(d), value: 0, tip: new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "long", year: "numeric" }).format(d) });
    }
    for (const d of dates) {
      const i = idx.get(ymd(d).slice(0, 7));
      if (i !== undefined) out[i].value++;
    }
    return out;
  }
  const out = Array.from({ length: days }, (_, i) => {
    const d = addDays(from, i);
    return { label: dayFmt.format(d), value: 0, tip: longFmt.format(d) };
  });
  for (const d of dates) {
    const i = Math.floor((startOfDay(d).getTime() - from.getTime()) / 86_400_000);
    if (i >= 0 && i < out.length) out[i].value++;
  }
  return out;
}
