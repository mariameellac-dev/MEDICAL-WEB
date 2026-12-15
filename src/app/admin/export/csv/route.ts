import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Export mensuel agrégé (aucune donnée nominative) : RDV, honorés, absences, annulations, canal, par médecin. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  const mois = new URL(req.url).searchParams.get("mois") ?? "";
  if (!/^\d{4}-\d{2}$/.test(mois)) return new Response("Mois invalide", { status: 400 });
  const [y, m] = mois.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 1));

  const [doctors, appts] = await Promise.all([
    db.doctor.findMany({ orderBy: { order: "asc" } }),
    db.appointment.findMany({ where: { startAt: { gte: from, lt: to } }, select: { doctorId: true, status: true, channel: true } }),
  ]);

  const header = ["Médecin", "Total rendez-vous", "Confirmés (à venir)", "Honorés", "Absences", "Annulés", "Taux d'absence (%)", "En ligne", "Manuels"];
  const rowFor = (name: string, list: typeof appts) => {
    const c = (f: (a: (typeof appts)[number]) => boolean) => list.filter(f).length;
    const honored = c((a) => a.status === "HONORED");
    const noShow = c((a) => a.status === "NO_SHOW");
    const rate = honored + noShow > 0 ? ((noShow / (honored + noShow)) * 100).toFixed(1) : "0";
    return [name, list.length, c((a) => a.status === "CONFIRMED"), honored, noShow, c((a) => a.status === "CANCELLED"), rate, c((a) => a.channel === "ONLINE"), c((a) => a.channel === "MANUAL")];
  };

  const rows: (string | number)[][] = [header];
  for (const d of doctors) {
    const list = appts.filter((a) => a.doctorId === d.id);
    if (list.length || d.active) rows.push(rowFor(`${d.title} ${d.name}`.trim(), list));
  }
  rows.push(rowFor("TOTAL", appts));

  const esc = (v: string | number) => {
    const s = String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // Séparateur « ; » et BOM UTF-8 : ouverture directe dans Excel en français
  const csv = "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
  await audit(user.id, "EXPORT", "Appointment", null, `Export CSV ${mois}`);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rendez-vous-${mois}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
