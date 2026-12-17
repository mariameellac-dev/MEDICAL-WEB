import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { resolvePeriod } from "./period";
import type { SessionUser } from "./auth";

export type ReportParams = { periode?: string; du?: string; au?: string; medecin?: string; specialite?: string };

/** Statistiques agrégées d'une période (aucune donnée nominative). */
export async function buildReport(sp: ReportParams, user: SessionUser) {
  const period = resolvePeriod(sp, "mois");
  const where: Prisma.AppointmentWhereInput = { startAt: { gte: period.from, lt: period.to } };
  if (user.role === "DOCTOR") where.doctorId = user.doctorId ?? "—";
  else if (sp.medecin) where.doctorId = sp.medecin;
  if (sp.specialite) where.specialtyId = sp.specialite;

  const [appts, doctors, specialties, newPatients] = await Promise.all([
    db.appointment.findMany({ where, select: { startAt: true, status: true, channel: true, doctorId: true, specialtyId: true, patientId: true } }),
    db.doctor.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true, title: true, active: true } }),
    db.specialty.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    db.patient.count({ where: { createdAt: { gte: period.from, lt: period.to }, isDemo: false } }),
  ]);

  const count = (list: typeof appts, s: string) => list.filter((a) => a.status === s).length;
  const summarize = (list: typeof appts) => {
    const honored = count(list, "HONORED");
    const noShow = count(list, "NO_SHOW");
    return {
      total: list.length,
      pending: count(list, "PENDING"),
      confirmed: count(list, "CONFIRMED"),
      arrived: count(list, "ARRIVED"),
      honored,
      noShow,
      cancelled: count(list, "CANCELLED"),
      refused: count(list, "REFUSED"),
      inConsultation: count(list, "IN_CONSULTATION"),
      online: list.filter((a) => a.channel === "ONLINE").length,
      manual: list.filter((a) => a.channel !== "ONLINE").length,
      noShowRate: honored + noShow > 0 ? Math.round((noShow / (honored + noShow)) * 1000) / 10 : 0,
    };
  };

  const byDoctor = doctors
    .map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim(), ...summarize(appts.filter((a) => a.doctorId === d.id)) }))
    .filter((d) => d.total > 0);
  const bySpecialty = specialties.map((s) => ({ id: s.id, name: s.name, ...summarize(appts.filter((a) => a.specialtyId === s.id)) })).filter((s) => s.total > 0);
  const none = appts.filter((a) => !a.specialtyId);
  if (none.length) bySpecialty.push({ id: "", name: "Non précisée", ...summarize(none) });

  return {
    period,
    appts,
    totals: { ...summarize(appts), patients: new Set(appts.map((a) => a.patientId).filter(Boolean)).size, newPatients },
    byDoctor,
    bySpecialty,
    doctors,
    specialties,
  };
}
