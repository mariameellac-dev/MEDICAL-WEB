import "server-only";
import { z } from "zod";
import { db } from "./db";
import { audit } from "./audit";
import { normalizeCiPhone } from "./phone";
import { getSettings } from "./settings";
import { OTHER_INSURER, withInsurance } from "./insurance";
import { bookAppointment, canModify, rescheduleAppointment, SlotTakenError } from "./slots";
import { notifyPatient, notifySecretariat } from "./notify";
import { addDays, startOfDay } from "./time";

/**
 * Règles de la réservation publique, partagées par le formulaire du site (server action)
 * et l'API REST /api/v1 : validation, fenêtre de réservation, double réservation impossible,
 * confirmation automatique ou manuelle, annulation / report par lien unique.
 */

export const bookingSchema = z.object({
  doctorId: z.string().min(1, "Choisissez un médecin."),
  specialtyId: z.string().optional(),
  serviceId: z.string().optional(),
  startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choisissez un créneau."),
  lastName: z.string().trim().min(2, "Indiquez votre nom.").max(60),
  firstName: z.string().trim().min(2, "Indiquez votre prénom.").max(60),
  phone: z.string().trim().min(8, "Indiquez votre numéro de téléphone."),
  email: z.union([z.literal(""), z.string().trim().email("Adresse email invalide.").max(120)]).optional(),
  reason: z.string().trim().max(200, "200 caractères maximum.").optional(),
  // Assurance (facultative pour l'API, demandée par le formulaire du site)
  insured: z.enum(["oui", "non"], { message: "Indiquez si vous êtes assuré." }).optional(),
  insurer: z.string().trim().max(60).optional(),
  insurerOther: z.string().trim().max(60, "60 caractères maximum.").optional(),
  consent: z.union([z.literal("on"), z.literal(true), z.literal("true")], { message: "Votre accord est nécessaire pour enregistrer le rendez-vous." }),
});

export type PublicResult<T> = { ok: true; data: T } | { ok: false; status: number; code: string; error: string; fields?: Record<string, string> };

export function flatten(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

const fail = (status: number, code: string, error: string, fields?: Record<string, string>) => ({ ok: false as const, status, code, error, fields });

export async function publicBook(raw: unknown) {
  const parsed = bookingSchema.safeParse(raw);
  if (!parsed.success) return fail(422, "VALIDATION", "Certains champs sont invalides.", flatten(parsed.error));
  const d = parsed.data;
  if (d.insured === "oui" && !d.insurer) return fail(422, "VALIDATION", "Choisissez votre assurance.", { insurer: "Choisissez votre assurance." });
  if (d.insured === "oui" && d.insurer === OTHER_INSURER) {
    // « Autre assurance » : le patient écrit lui-même le nom de son assurance.
    const other = (d.insurerOther ?? "").replace(/[[\]]/g, "").trim();
    if (!other) return fail(422, "VALIDATION", "Écrivez le nom de votre assurance.", { insurerOther: "Écrivez le nom de votre assurance." });
    d.insurer = `Autre : ${other}`;
  }
  const phone = normalizeCiPhone(d.phone);
  if (!phone) return fail(422, "VALIDATION", "Numéro invalide.", { phone: "Numéro invalide : 10 chiffres, ex. 07 58 30 87 81." });

  const startAt = new Date(`${d.startAt}:00.000Z`);
  const s = await getSettings();
  const now = new Date();
  if (Number.isNaN(startAt.getTime()) || startAt < now || startAt > addDays(startOfDay(now), Number(s.bookingWindowDays) + 1)) {
    return fail(422, "OUT_OF_WINDOW", "Ce créneau n'est pas réservable en ligne.", { startAt: "Ce créneau n'est pas réservable en ligne." });
  }
  // La spécialité doit être publiée et pratiquée par ce médecin ; la prestation publiée.
  if (d.specialtyId) {
    const ok = await db.specialty.count({ where: { id: d.specialtyId, published: true, doctors: { some: { id: d.doctorId, active: true } } } });
    if (!ok) return fail(422, "VALIDATION", "Spécialité indisponible pour ce médecin.", { specialtyId: "Spécialité indisponible." });
  }
  if (d.serviceId) {
    const ok = await db.service.count({ where: { id: d.serviceId, published: true } });
    if (!ok) return fail(422, "VALIDATION", "Prestation indisponible.", { serviceId: "Prestation indisponible." });
  }

  try {
    const appt = await bookAppointment({
      doctorId: d.doctorId,
      specialtyId: d.specialtyId || null,
      serviceId: d.serviceId || undefined,
      startAt,
      lastName: d.lastName.toUpperCase(),
      firstName: d.firstName,
      phone,
      email: d.email || null,
      reason: withInsurance(d.reason, d.insured ?? "", d.insurer ?? ""),
      channel: "ONLINE",
      consent: true,
      status: s.autoConfirm === "false" ? "PENDING" : "CONFIRMED",
    });
    await audit(null, "CREATE", "Appointment", appt.id, appt.status === "PENDING" ? "Demande en ligne (à confirmer)" : "Réservation en ligne");
    // Notifications sans bloquer la réponse. Confirmation manuelle : patient prévenu à la confirmation.
    void Promise.allSettled([
      appt.status === "CONFIRMED" && s.notifyConfirmation !== "false" ? notifyPatient("CONFIRMATION", appt) : null,
      notifySecretariat(appt),
    ]);
    return { ok: true as const, data: appt };
  } catch (e) {
    if (e instanceof SlotTakenError) return fail(409, "SLOT_TAKEN", e.message, { startAt: e.message });
    console.error("[booking] erreur", (e as Error).message);
    return fail(500, "SERVER", "Une erreur est survenue. Réessayez ou appelez-nous.");
  }
}

export async function loadByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  return db.appointment.findUnique({ where: { cancelToken: token }, include: { doctor: true, specialty: true } });
}

async function modifiable(appt: Awaited<ReturnType<typeof loadByToken>>, verb: string) {
  if (!appt || !["PENDING", "CONFIRMED"].includes(appt.status)) return fail(409, "NOT_MODIFIABLE", "Ce rendez-vous ne peut plus être modifié.");
  if (!(await canModify(appt.startAt))) {
    const s = await getSettings();
    return fail(409, "TOO_LATE", `${verb} en ligne est possible jusqu'à ${s.cancelDelayHours} h avant le rendez-vous. Appelez-nous au ${s.phone}.`);
  }
  return null;
}

export async function publicCancel(token: string) {
  const appt = await loadByToken(token);
  const err = await modifiable(appt, "L'annulation");
  if (err || !appt) return err ?? fail(404, "NOT_FOUND", "Rendez-vous introuvable.");
  const updated = await db.appointment.update({
    where: { id: appt.id },
    data: { status: "CANCELLED", slotKey: null, cancelReason: "Annulé par le patient" },
    include: { doctor: true, specialty: true },
  });
  await audit(null, "CANCEL", "Appointment", appt.id, "Annulation par le patient (lien)");
  if ((await getSettings()).notifyCancellation !== "false") void notifyPatient("CANCELLATION", updated);
  return { ok: true as const, data: updated };
}

export async function publicReschedule(token: string, start: string) {
  const appt = await loadByToken(token);
  const err = await modifiable(appt, "Le report");
  if (err || !appt) return err ?? fail(404, "NOT_FOUND", "Rendez-vous introuvable.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)) return fail(422, "VALIDATION", "Choisissez un nouveau créneau.", { startAt: "Format attendu : AAAA-MM-JJTHH:MM" });
  try {
    const updated = await rescheduleAppointment(appt.id, new Date(`${start}:00.000Z`));
    await audit(null, "UPDATE", "Appointment", appt.id, "Report par le patient (lien)");
    void notifyPatient("RESCHEDULE", updated);
    return { ok: true as const, data: updated };
  } catch (e) {
    if (e instanceof SlotTakenError) return fail(409, "SLOT_TAKEN", e.message);
    return fail(500, "SERVER", "Une erreur est survenue. Réessayez ou appelez-nous.");
  }
}
