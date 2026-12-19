"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkPerm, type SessionUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { normalizeCiPhone } from "@/lib/phone";
import { ALL_STATUSES, bookAppointment, createPatient, isSlotStillFree, rescheduleAppointment, setAppointmentStatus, SlotTakenError } from "@/lib/slots";
import { notifyPatient } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { formatCiPhone } from "@/lib/phone";
import { formatDateTime } from "@/lib/time";
import { STATUS_LABELS } from "@/lib/labels";
import { readInsurance } from "@/lib/insurance";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseLocal(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const d = new Date(`${date}T${time}:00.000Z`);
  return isNaN(d.getTime()) ? null : d;
}

/** Un compte Médecin n'agit que sur ses propres rendez-vous. */
async function loadScoped(user: SessionUser, id: string) {
  const a = await db.appointment.findUnique({ where: { id }, include: { doctor: true, specialty: true } });
  if (!a) return { error: "Rendez-vous introuvable." } as const;
  if (user.role === "DOCTOR" && a.doctorId !== user.doctorId) return { error: "Ce rendez-vous ne fait pas partie de votre planning." } as const;
  if (a.anonymizedAt) return { error: "Rendez-vous anonymisé : modification impossible." } as const;
  return { appt: a } as const;
}

const refresh = () => revalidatePath("/admin", "layout");

// ------------------------------------------------------------------ Création (assistant en modale)
const createSchema = z.object({
  patientId: z.string().optional(),
  lastName: z.string().optional(),
  firstName: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().optional(),
  doctorId: z.string().min(1, "Choisissez un médecin."),
  specialtyId: z.string().optional(),
  serviceId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choisissez une date."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Choisissez un créneau."),
  reason: z.string().max(200, "Motif : 200 caractères maximum.").optional(),
});

export async function createAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const parsed = createSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (user.role === "DOCTOR" && d.doctorId !== user.doctorId) return { error: "Vous ne pouvez créer des rendez-vous que dans votre planning." };

  let patient = d.patientId ? await db.patient.findUnique({ where: { id: d.patientId } }) : null;
  if (!patient) {
    const lastName = (d.lastName ?? "").trim().toUpperCase();
    const firstName = (d.firstName ?? "").trim();
    if (lastName.length < 2 || firstName.length < 2) return { error: "Nom et prénom du patient obligatoires." };
    const phone = normalizeCiPhone(d.phone ?? "");
    if (!phone) return { error: "Téléphone invalide (10 chiffres, ex. 07 58 30 87 81)." };
    const email = (d.email ?? "").trim();
    if (email && !EMAIL.test(email)) return { error: "Email invalide." };
    patient = await createPatient({ lastName, firstName, phone, email: email || null });
    await audit(user.id, "CREATE", "Patient", patient.id, patient.code);
  }
  const startAt = parseLocal(d.date, d.time)!;
  try {
    const appt = await bookAppointment({
      doctorId: d.doctorId,
      specialtyId: d.specialtyId || (await db.doctor.findUnique({ where: { id: d.doctorId }, include: { specialties: true } }))?.specialties[0]?.id || null,
      serviceId: d.serviceId || null,
      startAt,
      patientId: patient.id,
      lastName: patient.lastName,
      firstName: patient.firstName,
      phone: patient.phone,
      email: patient.email,
      reason: d.reason?.trim() || null,
      channel: "MANUAL",
      consent: form.get("consent") === "on",
      createdById: user.id,
      ignoreSchedule: form.get("force") === "on",
    });
    await audit(user.id, "CREATE", "Appointment", appt.id, `Création – ${formatDateTime(appt.startAt)}`);
    if (form.get("notify") === "on") void notifyPatient("CONFIRMATION", appt);
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: "Ce créneau n'est plus disponible (déjà réservé, bloqué ou hors horaires). Choisissez-en un autre." };
    return { error: (e as Error).message };
  }
  refresh();
  return { ok: `Rendez-vous créé pour ${patient.lastName} ${patient.firstName} le ${formatDateTime(startAt)}.` };
}

/** Recherche de patients pour l'assistant (POST, jamais dans l'URL). */
export async function searchPatientsAction(q: string) {
  const { ok } = await checkPerm("appointments");
  if (!ok) return [];
  const term = q.trim().slice(0, 60);
  if (term.length < 2) return [];
  const digits = term.replace(/\D/g, "");
  const ci = { contains: term, mode: "insensitive" as const };
  const list = await db.patient.findMany({
    where: { status: "ACTIVE", OR: [{ lastName: ci }, { firstName: ci }, { code: ci }, ...(digits.length >= 4 ? [{ phone: { contains: digits.slice(-8) } }] : [])] },
    orderBy: { updatedAt: "desc" },
    take: 8,
  });
  return list.map((p) => ({ id: p.id, code: p.code, name: `${p.lastName} ${p.firstName}`, phone: formatCiPhone(p.phone), email: p.email ?? "" }));
}

// ------------------------------------------------------------------ Statuts
export async function setStatusAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const status = g(form, "status");
  if (!ALL_STATUSES.includes(status)) return { error: "Statut invalide." };
  const r = await loadScoped(user, g(form, "id"));
  if ("error" in r) return { error: r.error };
  const before = r.appt;
  if (before.status === status) return { ok: "Statut inchangé." };
  if (status === "CONFIRMED" && before.status === "PENDING") {
    const check = await isSlotStillFree(before);
    if (!check.free) return { error: `${check.reason} Proposez une autre date.` };
  }
  try {
    const appt = await setAppointmentStatus(before.id, status, { cancelReason: g(form, "cancelReason").slice(0, 200) || null });
    await audit(user.id, status === "CANCELLED" || status === "REFUSED" ? "CANCEL" : "STATUS", "Appointment", before.id, `${STATUS_LABELS[before.status] ?? before.status} → ${STATUS_LABELS[status] ?? status}`);
    const s = await getSettings();
    // Case « prévenir le patient » si le formulaire la propose ; sinon prévenir par défaut.
    const notify = form.get("notifyAsked") ? form.get("notify") === "on" : true;
    if (notify && (status === "CANCELLED" || status === "REFUSED") && appt.startAt > new Date() && s.notifyCancellation !== "false") void notifyPatient("CANCELLATION", appt);
    if (notify && status === "CONFIRMED" && before.status === "PENDING" && s.notifyConfirmation !== "false") void notifyPatient("CONFIRMATION", appt);
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: "Le créneau a été repris entre-temps : impossible de réactiver ce rendez-vous." };
    return { error: (e as Error).message };
  }
  refresh();
  return { ok: `Rendez-vous ${(STATUS_LABELS[status] ?? status).toLowerCase()}.` };
}

// ------------------------------------------------------------------ Modifier / reporter (médecin, date, créneau, motif)
export async function editAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const r = await loadScoped(user, g(form, "id"));
  if ("error" in r) return { error: r.error };
  const a = r.appt;
  if (["CANCELLED", "REFUSED"].includes(a.status)) return { error: "Rendez-vous annulé ou refusé : rétablissez-le avant de le modifier." };
  const doctorId = g(form, "doctorId") || a.doctorId;
  if (user.role === "DOCTOR" && doctorId !== user.doctorId) return { error: "Vous ne pouvez pas transférer ce rendez-vous." };
  const reason = g(form, "reason").slice(0, 200) || null;
  const date = g(form, "date");
  const time = g(form, "time");
  const moved = !!(date && time);
  try {
    if (moved) {
      const startAt = parseLocal(date, time);
      if (!startAt) return { error: "Date ou heure invalide." };
      const changed = startAt.getTime() !== a.startAt.getTime() || doctorId !== a.doctorId;
      if (changed) {
        const appt = await rescheduleAppointment(a.id, startAt, { doctorId, ignoreSchedule: form.get("force") === "on" });
        await audit(user.id, "UPDATE", "Appointment", a.id, `Report au ${formatDateTime(startAt)}${doctorId !== a.doctorId ? " (changement de médecin)" : ""}`);
        if (form.get("notify") === "on") void notifyPatient("RESCHEDULE", appt);
      }
    }
    if (reason !== a.reason) {
      await db.appointment.update({ where: { id: a.id }, data: { reason } });
      await audit(user.id, "UPDATE", "Appointment", a.id, "Motif modifié");
    }
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: "Créneau indisponible (déjà pris, bloqué ou hors horaires)." };
    return { error: (e as Error).message };
  }
  refresh();
  return { ok: "Rendez-vous mis à jour." };
}

/** Glisser-déposer dans le planning : déplace un rendez-vous (vérifie les conflits). */
export async function moveAppointmentAction(id: string, date: string, time: string, doctorId?: string): Promise<ActionState> {
  const f = new FormData();
  f.set("id", id);
  f.set("date", date);
  f.set("time", time);
  if (doctorId) f.set("doctorId", doctorId);
  return editAppointmentAction({}, f);
}

/** Coordonnées saisies sur le rendez-vous (et sur la fiche patient liée). */
export async function updatePatientAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const r = await loadScoped(user, g(form, "id"));
  if ("error" in r) return { error: r.error };
  const phone = normalizeCiPhone(g(form, "phone"));
  if (!phone) return { error: "Téléphone invalide." };
  if (g(form, "lastName").length < 2 || g(form, "firstName").length < 2) return { error: "Nom et prénom obligatoires." };
  const email = g(form, "email");
  if (email && !EMAIL.test(email)) return { error: "Email invalide." };
  const data = { lastName: g(form, "lastName").toUpperCase(), firstName: g(form, "firstName"), phone, email: email || null };
  await db.appointment.update({ where: { id: r.appt.id }, data: { ...data, reason: g(form, "reason").slice(0, 200) || null } });
  if (r.appt.patientId) await db.patient.update({ where: { id: r.appt.patientId }, data });
  await audit(user.id, "UPDATE", "Appointment", r.appt.id, "Coordonnées patient modifiées");
  refresh();
  return { ok: "Coordonnées enregistrées." };
}

// ------------------------------------------------------------------ Blocages, pauses, congés
export async function createUnavailabilityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("planning");
  if (!ok) return { error };
  const allDay = form.get("allDay") === "on";
  const startAt = parseLocal(g(form, "startDate"), allDay ? "00:00" : g(form, "startTime") || "00:00");
  const endBase = parseLocal(g(form, "endDate") || g(form, "startDate"), allDay ? "00:00" : g(form, "endTime") || "23:59");
  if (!startAt || !endBase) return { error: "Dates invalides." };
  const endAt = allDay ? new Date(endBase.getTime() + 86_400_000) : endBase;
  if (endAt <= startAt) return { error: "La fin doit être après le début." };
  let doctorId = g(form, "doctorId") || null;
  if (user.role === "DOCTOR") doctorId = user.doctorId;
  const kind = ["BLOCK", "BREAK", "LEAVE", "HOLIDAY", "CLOSURE"].includes(g(form, "kind")) ? g(form, "kind") : "BLOCK";
  const u = await db.unavailability.create({ data: { doctorId, startAt, endAt, kind, reason: g(form, "reason").slice(0, 200) } });
  const conflicts = await db.appointment.count({
    where: { status: { in: ["PENDING", "CONFIRMED"] }, startAt: { lt: endAt }, endAt: { gt: startAt }, ...(doctorId ? { doctorId } : {}) },
  });
  await audit(user.id, "CREATE", "Unavailability", u.id, `${kind} – ${formatDateTime(startAt)}`);
  refresh();
  return {
    ok: conflicts > 0
      ? `Enregistré. Attention : ${conflicts} rendez-vous déjà prévu(s) sur cette période – à reporter dans le planning.`
      : "Période bloquée : ces créneaux ne sont plus proposés sur le site.",
  };
}

export async function deleteUnavailabilityAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("planning");
  if (!ok) return { error };
  const id = g(form, "id");
  const u = await db.unavailability.findUnique({ where: { id } });
  if (!u) return { error: "Élément introuvable." };
  if (user.role === "DOCTOR" && u.doctorId !== user.doctorId) return { error: "Non autorisé." };
  await db.unavailability.delete({ where: { id } });
  await audit(user.id, "DELETE", "Unavailability", id);
  refresh();
  return { ok: "Blocage supprimé : les créneaux sont de nouveau proposés." };
}

// ------------------------------------------------------------------ Accueil secrétariat : valider toutes les demandes en attente
export async function confirmAllPendingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const ids = form.getAll("ids").map(String).filter(Boolean);
  if (ids.length === 0) return { error: "Aucune demande à valider." };
  const list = await db.appointment.findMany({
    where: { id: { in: ids }, status: "PENDING", startAt: { gte: new Date() }, ...(user.role === "DOCTOR" ? { doctorId: user.doctorId ?? "—" } : {}) },
  });
  const s = await getSettings();
  let done = 0;
  for (const a of list) {
    try {
      if (!(await isSlotStillFree(a)).free) continue;
      const appt = await setAppointmentStatus(a.id, "CONFIRMED");
      await audit(user.id, "STATUS", "Appointment", a.id, "En attente → Confirmé (validation groupée)");
      if (s.notifyConfirmation !== "false") void notifyPatient("CONFIRMATION", appt);
      done++;
    } catch {
      // créneau repris entre-temps : la demande reste en attente
    }
  }
  refresh();
  if (done < list.length) return { ok: `${done} demande(s) validée(s) ; ${list.length - done} n'a pas pu l'être (créneau indisponible).` };
  return { ok: `${done} demande(s) validée(s). Les patients sont prévenus.` };
}

// ------------------------------------------------------------------ Traitement d'une demande (modale de validation)
/**
 * op = confirm  : vérifie la disponibilité puis confirme ; le patient reçoit sa confirmation.
 * op = modify   : déplace sur le nouveau créneau choisi puis confirme.
 * op = propose  : déplace sur le créneau proposé, la demande reste « En attente » ; le patient est prévenu.
 * op = refuse   : statut « Refusé » avec motif ; créneau libéré ; patient prévenu si demandé.
 */
export async function handleRequestAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const r = await loadScoped(user, g(form, "id"));
  if ("error" in r) return { error: r.error };
  const a = r.appt;
  const op = g(form, "op");
  if (a.status !== "PENDING") return { error: `Cette demande a déjà été traitée (${(STATUS_LABELS[a.status] ?? a.status).toLowerCase()}).` };
  const s = await getSettings();
  const notify = form.get("notifyAsked") ? form.get("notify") === "on" : true;

  try {
    if (op === "confirm") {
      if (a.startAt < new Date()) return { error: "La date de cette demande est passée : proposez une autre date." };
      const check = await isSlotStillFree(a);
      if (!check.free) return { error: `${check.reason} Proposez une autre date.` };
      const appt = await setAppointmentStatus(a.id, "CONFIRMED");
      await audit(user.id, "STATUS", "Appointment", a.id, "En attente → Confirmé");
      if (notify && s.notifyConfirmation !== "false") void notifyPatient("CONFIRMATION", appt);
      refresh();
      return { ok: notify ? "Rendez-vous confirmé. Le patient est prévenu." : "Rendez-vous confirmé." };
    }

    if (op === "modify" || op === "propose") {
      const startAt = parseLocal(g(form, "date"), g(form, "time"));
      if (!startAt) return { error: "Choisissez une date et un créneau." };
      if (startAt < new Date()) return { error: "Ce créneau est déjà passé." };
      const doctorId = g(form, "doctorId") || a.doctorId;
      if (user.role === "DOCTOR" && doctorId !== user.doctorId) return { error: "Vous ne pouvez pas transférer ce rendez-vous." };
      const moved = startAt.getTime() !== a.startAt.getTime() || doctorId !== a.doctorId;
      let appt = moved ? await rescheduleAppointment(a.id, startAt, { doctorId, ignoreSchedule: form.get("force") === "on" }) : a;
      const note = g(form, "message").slice(0, 300);
      if (op === "modify") {
        appt = await setAppointmentStatus(a.id, "CONFIRMED");
        await audit(user.id, "UPDATE", "Appointment", a.id, `Créneau modifié et confirmé : ${formatDateTime(startAt)}${doctorId !== a.doctorId ? " (changement de médecin)" : ""}`);
        if (notify && s.notifyConfirmation !== "false") void notifyPatient("CONFIRMATION", appt);
        refresh();
        return { ok: "Créneau modifié et rendez-vous confirmé." };
      }
      await audit(user.id, "UPDATE", "Appointment", a.id, `Autre date proposée : ${formatDateTime(startAt)}${note ? ` – ${note}` : ""}`);
      if (notify) void notifyPatient("RESCHEDULE", appt);
      refresh();
      return { ok: "Nouvelle date proposée. La demande reste en attente de la réponse du patient." };
    }

    if (op === "refuse") {
      const reason = g(form, "cancelReason").slice(0, 200) || "Demande non retenue";
      const appt = await setAppointmentStatus(a.id, "REFUSED", { cancelReason: reason });
      await audit(user.id, "CANCEL", "Appointment", a.id, `Demande refusée : ${reason}`);
      if (notify && appt.startAt > new Date() && s.notifyCancellation !== "false") void notifyPatient("CANCELLATION", appt);
      refresh();
      return { ok: "Demande refusée. Le créneau est de nouveau disponible." };
    }
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: "Créneau indisponible (déjà pris, bloqué ou hors horaires). Choisissez-en un autre." };
    return { error: (e as Error).message };
  }
  return { error: "Action inconnue." };
}

// ------------------------------------------------------------------ Détail en modale (icône « œil » de la colonne Actions)
export type AppointmentDetail = {
  id: string; ref: string; patient: string; phone: string; email: string | null; doctor: string; specialty: string | null;
  when: string; status: string; statusLabel: string; channel: string; insurance: string | null; reason: string;
  cancelReason: string | null; createdAt: string; patientId: string | null;
};

export async function getAppointmentDetailAction(id: string): Promise<{ error: string } | { detail: AppointmentDetail }> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const a = await db.appointment.findUnique({ where: { id }, include: { doctor: true, specialty: true } });
  if (!a) return { error: "Rendez-vous introuvable (il a peut-être été supprimé)." };
  if (user.role === "DOCTOR" && a.doctorId !== user.doctorId) return { error: "Ce rendez-vous ne fait pas partie de votre planning." };
  const ins = readInsurance(a.reason);
  return {
    detail: {
      id: a.id, ref: a.id.slice(-6).toUpperCase(), patient: `${a.lastName} ${a.firstName}`, phone: formatCiPhone(a.phone), email: a.email,
      doctor: `${a.doctor.title} ${a.doctor.name}`.trim(), specialty: a.specialty?.name ?? null, when: formatDateTime(a.startAt),
      status: a.status, statusLabel: STATUS_LABELS[a.status] ?? a.status, channel: a.channel === "ONLINE" ? "Demande du site" : "Saisie secrétariat",
      insurance: ins.insurance, reason: ins.reason, cancelReason: a.cancelReason, createdAt: formatDateTime(a.createdAt), patientId: a.patientId,
    },
  };
}

// ------------------------------------------------------------------ Suppression définitive (icône « poubelle »)
export async function deleteAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("appointments");
  if (!ok) return { error };
  const id = g(form, "id");
  const a = await db.appointment.findUnique({ where: { id }, select: { id: true, doctorId: true, status: true } });
  if (!a) return { error: "Rendez-vous introuvable (déjà supprimé ?)." };
  if (user.role === "DOCTOR" && a.doctorId !== user.doctorId) return { error: "Ce rendez-vous ne fait pas partie de votre planning." };
  // Les notifications liées gardent leur trace (appointmentId passe à null) ; le créneau est libéré avec la ligne.
  await db.appointment.delete({ where: { id } });
  await audit(user.id, "DELETE", "Appointment", id, `Statut au moment de la suppression : ${STATUS_LABELS[a.status] ?? a.status}`);
  refresh();
  return { ok: "Rendez-vous supprimé." };
}
