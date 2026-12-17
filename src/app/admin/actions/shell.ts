"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { can, getCurrentUser } from "@/lib/auth";
import { formatCiPhone } from "@/lib/phone";
import { formatDateTime } from "@/lib/time";
import { STATUS_LABELS } from "@/lib/labels";

export type SearchItem = { title: string; sub: string; href: string };
export type SearchResults = { patients: SearchItem[]; appointments: SearchItem[]; doctors: SearchItem[] };

/** Recherche globale (en-tête) : patients, rendez-vous, médecins – selon les permissions. Requête en POST, jamais dans l'URL. */
export async function globalSearchAction(q: string): Promise<SearchResults> {
  const empty = { patients: [], appointments: [], doctors: [] };
  const u = await getCurrentUser();
  if (!u) return empty;
  const term = q.trim().slice(0, 60);
  if (term.length < 2) return empty;
  const digits = term.replace(/\D/g, "");
  const byPhone = digits.length >= 4 ? [{ phone: { contains: digits.slice(-8) } }] : [];
  const ci = { contains: term, mode: "insensitive" as const };

  const [patients, appointments, doctors] = await Promise.all([
    can(u, "patients")
      ? db.patient.findMany({
          where: { OR: [{ lastName: ci }, { firstName: ci }, { code: ci }, { email: ci }, ...byPhone] },
          orderBy: { updatedAt: "desc" },
          take: 6,
        })
      : [],
    can(u, "appointments")
      ? db.appointment.findMany({
          where: {
            anonymizedAt: null,
            ...(u.role === "DOCTOR" && u.doctorId ? { doctorId: u.doctorId } : {}),
            OR: [{ lastName: ci }, { firstName: ci }, ...byPhone],
          },
          include: { doctor: true },
          orderBy: { startAt: "desc" },
          take: 6,
        })
      : [],
    can(u, ["doctors", "doctorsView"]) || can(u, "planning")
      ? db.doctor.findMany({ where: { name: ci }, include: { specialties: true }, take: 4 })
      : [],
  ]);

  return {
    patients: patients.map((p) => ({ title: `${p.lastName} ${p.firstName}`, sub: `${p.code} · ${formatCiPhone(p.phone)}`, href: `/admin/patients/${p.id}` })),
    appointments: appointments.map((a) => ({
      title: `${a.lastName} ${a.firstName}`,
      sub: `${formatDateTime(a.startAt)} · ${`${a.doctor.title} ${a.doctor.name}`.trim()} · ${STATUS_LABELS[a.status] ?? a.status}`,
      href: `/admin/rendez-vous/${a.id}`,
    })),
    doctors: doctors.map((d) => ({
      title: `${d.title} ${d.name}`.trim(),
      sub: d.specialties.map((s) => s.name).join(", ") || "Médecin",
      href: can(u, ["doctors", "doctorsView"]) ? `/admin/medecins/${d.id}` : `/admin/planning?medecin=${d.id}`,
    })),
  };
}

export async function markNotificationsSeenAction() {
  const u = await getCurrentUser();
  if (!u) return;
  await db.user.update({ where: { id: u.id }, data: { notifSeenAt: new Date() } });
}

/** Variante formulaire (page Notifications) : tout marquer comme lu. */
export async function markAllSeenAction(): Promise<{ ok?: string; error?: string }> {
  const u = await getCurrentUser();
  if (!u) return { error: "Session expirée : reconnectez-vous." };
  await db.user.update({ where: { id: u.id }, data: { notifSeenAt: new Date() } });
  revalidatePath("/admin", "layout");
  return { ok: "Notifications marquées comme lues." };
}
