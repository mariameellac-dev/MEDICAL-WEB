/**
 * Fuseau Africa/Abidjan = UTC+0 sans heure d'été (CDC §5).
 * Toutes les dates sont stockées en UTC ; l'heure UTC EST l'heure locale de la clinique.
 */
export const TZ = "Africa/Abidjan";

export function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function parseYmd(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00.000Z`);
  return isNaN(d.getTime()) ? null : d;
}

export function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * 86_400_000);
}

export function addMinutes(d: Date, n: number) {
  return new Date(d.getTime() + n * 60_000);
}

export function startOfDay(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Lundi de la semaine de d */
export function startOfWeek(d: Date) {
  const s = startOfDay(d);
  const wd = (s.getUTCDay() + 6) % 7;
  return addDays(s, -wd);
}

export function hmToMinutes(hm: string) {
  const [h, m] = hm.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minutesToHm(min: number) {
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, ...o });

export const formatDate = (d: Date) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
export const formatDateShort = (d: Date) => fmt({ weekday: "short", day: "numeric", month: "short" }).format(d);
export const formatTime = (d: Date) => fmt({ hour: "2-digit", minute: "2-digit" }).format(d);
export const formatDateTime = (d: Date) => `${formatDate(d)} à ${formatTime(d)}`;
export const formatDayMonth = (d: Date) => fmt({ day: "numeric", month: "long", year: "numeric" }).format(d);

export const WEEKDAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

/** "Lundi, Mardi…" ou "Tous les jours" à partir des plages horaires d'un médecin */
export function daysLabel(schedules: { weekday: number }[]) {
  const days = [...new Set(schedules.map((s) => s.weekday))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (days.length === 7) return "Tous les jours";
  if (days.length === 0) return "Sur rendez-vous";
  return days.map((d) => WEEKDAYS[d]).join(", ");
}
