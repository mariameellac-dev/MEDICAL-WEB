import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can, getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { fileResponse, type Cell } from "@/lib/export";
import { STATUS_LABELS } from "@/lib/labels";
import { formatCiPhone } from "@/lib/phone";
import { buildReport } from "@/lib/reports";
import { addDays, parseYmd } from "@/lib/time";

export const dynamic = "force-dynamic";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });

/**
 * Exports du back-office.
 *  - type=synthese : statistiques agrégées par médecin et spécialité (permission « rapports »)
 *  - type=rdv      : liste des rendez-vous filtrée comme la page Rendez-vous (permission « rendez-vous », nominatif, tracé)
 * format=csv (défaut) ou xls (Excel).
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  const url = new URL(req.url);
  const sp = Object.fromEntries(url.searchParams) as Record<string, string | undefined>;
  const format = sp.format === "xls" ? "xls" : "csv";
  const type = sp.type === "rdv" ? "rdv" : "synthese";

  if (type === "synthese") {
    if (!can(user, "reports")) return new Response("Accès refusé", { status: 403 });
    const r = await buildReport(sp, user);
    const head = ["", "Total", "En attente", "Confirmés", "Arrivés", "Terminés", "Absents", "Annulés", "Taux d'absence (%)", "En ligne", "Secrétariat"];
    const line = (name: string, s: (typeof r.byDoctor)[number] | typeof r.totals): Cell[] => [name, s.total, s.pending, s.confirmed, s.arrived, s.honored, s.noShow, s.cancelled, s.noShowRate, s.online, s.manual];
    const summary: Cell[][] = [
      ["Indicateur", "Valeur"],
      ["Période", `${r.period.du} → ${r.period.au}`],
      ["Rendez-vous", r.totals.total],
      ["Patients distincts", r.totals.patients],
      ["Nouveaux patients", r.totals.newPatients],
      ["Confirmés", r.totals.confirmed],
      ["Terminés", r.totals.honored],
      ["Absents", r.totals.noShow],
      ["Annulés", r.totals.cancelled],
      ["Taux d'absence (%)", r.totals.noShowRate],
      ["En ligne", r.totals.online],
      ["Secrétariat", r.totals.manual],
    ];
    await audit(user.id, "EXPORT", "Appointment", null, `Rapport ${r.period.du} → ${r.period.au} (${format.toUpperCase()})`);
    return fileResponse(format, `rapport-${r.period.du}_${r.period.au}`, [
      { name: "Synthèse", rows: summary },
      { name: "Par médecin", rows: [["Médecin", ...head.slice(1)], ...r.byDoctor.map((d) => line(d.name, d)), line("TOTAL", r.totals)] },
      { name: "Par spécialité", rows: [["Spécialité", ...head.slice(1)], ...r.bySpecialty.map((s) => line(s.name, s))] },
    ]);
  }

  // ---- Liste des rendez-vous (mêmes filtres que la page Rendez-vous)
  if (!can(user, "appointments")) return new Response("Accès refusé", { status: 403 });
  const where: Prisma.AppointmentWhereInput = { anonymizedAt: null };
  if (user.role === "DOCTOR") where.doctorId = user.doctorId ?? "—";
  else if (sp.medecin) where.doctorId = sp.medecin;
  if (sp.specialite) where.specialtyId = sp.specialite;
  if (sp.statut && sp.statut in STATUS_LABELS) where.status = sp.statut;
  if (sp.canal === "ONLINE" || sp.canal === "MANUAL") where.channel = sp.canal;
  const du = parseYmd(sp.du ?? "");
  const au = parseYmd(sp.au ?? "");
  const quand = sp.quand ?? "avenir";
  if (du || au) where.startAt = { ...(du ? { gte: du } : {}), ...(au ? { lt: addDays(au, 1) } : {}) };
  else if (quand === "avenir") where.startAt = { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) };
  else if (quand === "passes") where.startAt = { lt: new Date() };
  const term = (sp.q ?? "").trim();
  if (term.length >= 2) {
    const digits = term.replace(/\D/g, "");
    const ci = { contains: term, mode: "insensitive" as const };
    where.OR = [{ lastName: ci }, { firstName: ci }, { reason: ci }, ...(digits.length >= 4 ? [{ phone: { contains: digits.slice(-8) } }] : [])];
  }
  const list = await db.appointment.findMany({ where, include: { doctor: true, specialty: true, service: true }, orderBy: { startAt: "asc" }, take: 5000 });
  const rows: Cell[][] = [
    ["Référence", "Date", "Heure", "Nom", "Prénom", "Téléphone", "Médecin", "Spécialité", "Prestation", "Motif", "Statut", "Canal"],
    ...list.map((a) => [
      a.id.slice(-6).toUpperCase(),
      dateFmt.format(a.startAt),
      timeFmt.format(a.startAt),
      a.lastName,
      a.firstName,
      formatCiPhone(a.phone),
      `${a.doctor.title} ${a.doctor.name}`.trim(),
      a.specialty?.name ?? "",
      a.service?.name ?? "",
      a.reason ?? "",
      STATUS_LABELS[a.status] ?? a.status,
      a.channel === "ONLINE" ? "En ligne" : "Secrétariat",
    ]),
  ];
  await audit(user.id, "EXPORT", "Appointment", null, `Liste de ${list.length} rendez-vous (${format.toUpperCase()})`);
  return fileResponse(format, `rendez-vous-${new Date().toISOString().slice(0, 10)}`, [{ name: "Rendez-vous", rows }]);
}
