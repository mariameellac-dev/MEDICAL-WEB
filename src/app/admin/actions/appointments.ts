"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { normalizeCiPhone } from "@/lib/phone";
import { bookAppointment, rescheduleAppointment, setAppointmentStatus, SlotTakenError } from "@/lib/slots";
import { notifyPatient } from "@/lib/notify";
import { formatDateTime } from "@/lib/time";
import type { ActionState } from "./types";

const STATUSES = ["CONFIRMED", "HONORED", "NO_SHOW", "CANCELLED"];

function parseLocal(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00.000Z`);
  return isNaN(d.getTime()) ? null : d;
}

export async function createManualAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const g = (k: string) => String(form.get(k) ?? "").trim();
  const startAt = parseLocal(g("date"), g("time"));
  if (!g("doctorId")) return { error: "Choisissez un médecin." };
  if (!startAt) return { error: "Date ou heure invalide." };
  if (g("lastName").length < 2 || g("firstName").length < 2) return { error: "Nom et prénom obligatoires." };
  const phone = normalizeCiPhone(g("phone"));
  if (!phone) return { error: "Téléphone invalide (10 chiffres, ex. 07 58 30 87 81)." };
  const email = g("email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Email invalide." };

  let id: string;
  try {
    const doctor = await db.doctor.findUnique({ where: { id: g("doctorId") }, include: { specialties: true } });
    const appt = await bookAppointment({
      doctorId: g("doctorId"),
      specialtyId: doctor?.specialties[0]?.id ?? null,
      startAt,
      lastName: g("lastName").toUpperCase(),
      firstName: g("firstName"),
      phone,
      email: email || null,
      reason: g("reason").slice(0, 200) || null,
      channel: "MANUAL",
      consent: form.get("consent") === "on",
      createdById: me.id,
      ignoreSchedule: form.get("force") === "on",
    });
    id = appt.id;
    await audit(me.id, "CREATE", "Appointment", appt.id, `Création manuelle – ${formatDateTime(appt.startAt)}`);
    if (form.get("notify") === "on") void notifyPatient("CONFIRMATION", appt);
  } catch (e) {
    if (e instanceof SlotTakenError)
      return { error: "Créneau indisponible (déjà pris, bloqué ou hors des horaires). Cochez « hors horaires » pour forcer un horaire libre." };
    return { error: (e as Error).message };
  }
  revalidatePath("/admin");
  redirect(`/admin?medecin=${g("doctorId")}&date=${g("date")}&cree=${id}`);
}

export async function setStatusAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = String(form.get("id") ?? "");
  const status = String(form.get("status") ?? "");
  if (!STATUSES.includes(status)) return { error: "Statut invalide." };
  const before = await db.appointment.findUnique({ where: { id } });
  if (!before) return { error: "Rendez-vous introuvable." };
  if (before.anonymizedAt) return { error: "Rendez-vous anonymisé : modification impossible." };
  try {
    const appt = await setAppointmentStatus(id, status);
    await audit(me.id, status === "CANCELLED" ? "CANCEL" : "STATUS", "Appointment", id, `${before.status} → ${status}`);
    if (status === "CANCELLED" && before.status !== "CANCELLED" && appt.startAt > new Date() && form.get("notify") !== "off") {
      void notifyPatient("CANCELLATION", appt);
    }
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: "Le créneau a été repris entre-temps : impossible de réactiver ce rendez-vous." };
    return { error: (e as Error).message };
  }
  revalidatePath("/admin", "layout");
  return { ok: "Statut mis à jour." };
}

export async function rescheduleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = String(form.get("id") ?? "");
  const startAt = parseLocal(String(form.get("date") ?? ""), String(form.get("time") ?? ""));
  if (!startAt) return { error: "Date ou heure invalide." };
  try {
    const appt = await rescheduleAppointment(id, startAt, { ignoreSchedule: form.get("force") === "on" });
    await audit(me.id, "UPDATE", "Appointment", id, `Report au ${formatDateTime(startAt)}`);
    if (form.get("notify") === "on") void notifyPatient("RESCHEDULE", appt);
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: "Créneau indisponible (déjà pris, bloqué ou hors horaires)." };
    return { error: (e as Error).message };
  }
  revalidatePath("/admin", "layout");
  return { ok: "Rendez-vous déplacé." };
}

export async function updatePatientAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const g = (k: string) => String(form.get(k) ?? "").trim();
  const phone = normalizeCiPhone(g("phone"));
  if (!phone) return { error: "Téléphone invalide." };
  if (g("lastName").length < 2 || g("firstName").length < 2) return { error: "Nom et prénom obligatoires." };
  const email = g("email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Email invalide." };
  await db.appointment.update({
    where: { id: g("id") },
    data: { lastName: g("lastName").toUpperCase(), firstName: g("firstName"), phone, email: email || null, reason: g("reason").slice(0, 200) || null },
  });
  await audit(me.id, "UPDATE", "Appointment", g("id"), "Coordonnées patient modifiées");
  revalidatePath("/admin", "layout");
  return { ok: "Coordonnées enregistrées." };
}

/** Recherche par nom ou téléphone – via POST pour ne jamais placer de données patient dans l'URL. */
export async function searchAppointmentsAction(q: string) {
  await requireUser();
  const term = q.trim();
  if (term.length < 2) return [];
  const digits = term.replace(/\D/g, "");
  const results = await db.appointment.findMany({
    where: {
      anonymizedAt: null,
      OR: [
        { lastName: { contains: term.toUpperCase() } },
        { firstName: { contains: term } },
        ...(digits.length >= 4 ? [{ phone: { contains: digits.slice(-8) } }] : []),
      ],
    },
    include: { doctor: true },
    orderBy: { startAt: "desc" },
    take: 50,
  });
  return results.map((a) => ({
    id: a.id,
    when: formatDateTime(a.startAt),
    past: a.startAt < new Date(),
    patient: `${a.lastName} ${a.firstName}`,
    phone: a.phone,
    doctor: `${a.doctor.title} ${a.doctor.name}`.trim(),
    status: a.status,
    channel: a.channel,
  }));
}

// ---------------------------------------------------------------- Indisponibilités
export async function createUnavailabilityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const g = (k: string) => String(form.get(k) ?? "").trim();
  const allDay = form.get("allDay") === "on";
  const startAt = parseLocal(g("startDate"), allDay ? "00:00" : g("startTime") || "00:00");
  const endBase = parseLocal(g("endDate") || g("startDate"), allDay ? "00:00" : g("endTime") || "23:59");
  if (!startAt || !endBase) return { error: "Dates invalides." };
  const endAt = allDay ? new Date(endBase.getTime() + 86_400_000) : endBase;
  if (endAt <= startAt) return { error: "La fin doit être après le début." };
  const doctorId = g("doctorId") || null;
  const u = await db.unavailability.create({ data: { doctorId, startAt, endAt, reason: g("reason").slice(0, 200) } });

  const conflicts = await db.appointment.count({
    where: {
      status: "CONFIRMED",
      startAt: { lt: endAt },
      endAt: { gt: startAt },
      ...(doctorId ? { doctorId } : {}),
    },
  });
  await audit(me.id, "CREATE", "Unavailability", u.id, `${g("reason") || "Blocage"} – ${formatDateTime(startAt)}`);
  revalidatePath("/admin", "layout");
  return {
    ok:
      conflicts > 0
        ? `Blocage enregistré. Attention : ${conflicts} rendez-vous confirmé(s) déjà sur cette période – à traiter dans l'agenda.`
        : "Blocage enregistré.",
  };
}

export async function deleteUnavailabilityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = String(form.get("id") ?? "");
  await db.unavailability.delete({ where: { id } }).catch(() => null);
  await audit(me.id, "DELETE", "Unavailability", id);
  revalidatePath("/admin", "layout");
  return { ok: "Blocage supprimé." };
}

export async function markMessageHandledAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const id = String(form.get("id") ?? "");
  await db.contactMessage.update({ where: { id }, data: { handled: true } });
  await audit(me.id, "UPDATE", "ContactMessage", id, "Traité");
  revalidatePath("/admin/messages");
  return { ok: "Message marqué comme traité." };
}
