"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { checkAntiBot } from "@/lib/antibot";
import { normalizeCiPhone } from "@/lib/phone";
import { getSettings } from "@/lib/settings";
import { bookAppointment, canModify, rescheduleAppointment, SlotTakenError } from "@/lib/slots";
import { notifyPatient, notifySecretariat, sendContactEmail } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { addDays, formatDateTime, startOfDay } from "@/lib/time";

export type FormState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; data?: Record<string, string> };

// ------------------------------------------------------------------ Contact
const contactSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom.").max(100),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.literal(""), z.string().trim().email("Adresse email invalide.")]).optional(),
  message: z.string().trim().min(10, "Votre message est trop court (10 caractères minimum).").max(2000),
});

export async function sendContactAction(_prev: FormState, form: FormData): Promise<FormState> {
  const bot = await checkAntiBot(form);
  if (bot) return { error: bot };
  const parsed = contactSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: flatten(parsed.error) };
  const { name, phone, email, message } = parsed.data;
  if (!phone && !email) return { fieldErrors: { phone: "Indiquez un téléphone ou un email pour que nous puissions vous répondre." } };

  await db.contactMessage.create({ data: { name, phone: phone || null, email: email || null, message } });
  await sendContactEmail(
    `Message du site – ${name}`,
    `Nom : ${name}\nTéléphone : ${phone || "-"}\nEmail : ${email || "-"}\n\n${message}`
  ).catch(() => null);
  return { ok: true };
}

// ------------------------------------------------------------------ Réservation en ligne
const bookingSchema = z.object({
  doctorId: z.string().min(1, "Choisissez un médecin."),
  specialtyId: z.string().optional(),
  startAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choisissez un créneau."),
  lastName: z.string().trim().min(2, "Indiquez votre nom.").max(60),
  firstName: z.string().trim().min(2, "Indiquez votre prénom.").max(60),
  phone: z.string().trim().min(8, "Indiquez votre numéro de téléphone."),
  email: z.union([z.literal(""), z.string().trim().email("Adresse email invalide.").max(120)]).optional(),
  reason: z.string().trim().max(200, "200 caractères maximum.").optional(),
  consent: z.literal("on", { message: "Votre accord est nécessaire pour enregistrer le rendez-vous." }),
});

export type BookingResult = FormState & {
  appointment?: { token: string; date: string; doctor: string };
};

export async function bookOnlineAction(_prev: BookingResult, form: FormData): Promise<BookingResult> {
  const bot = await checkAntiBot(form);
  if (bot) return { error: bot };
  const raw = Object.fromEntries(form) as Record<string, string>;
  const parsed = bookingSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: flatten(parsed.error) };
  const d = parsed.data;
  const phone = normalizeCiPhone(d.phone);
  if (!phone) return { fieldErrors: { phone: "Numéro invalide : 10 chiffres, ex. 07 58 30 87 81." } };

  const startAt = new Date(`${d.startAt}:00.000Z`);
  const s = await getSettings();
  const now = new Date();
  if (startAt < now || startAt > addDays(startOfDay(now), Number(s.bookingWindowDays) + 1)) {
    return { error: "Ce créneau n'est pas réservable en ligne." };
  }

  try {
    const appt = await bookAppointment({
      doctorId: d.doctorId,
      specialtyId: d.specialtyId || null,
      startAt,
      lastName: d.lastName.toUpperCase(),
      firstName: d.firstName,
      phone,
      email: d.email || null,
      reason: d.reason || null,
      channel: "ONLINE",
      consent: true,
    });
    await audit(null, "CREATE", "Appointment", appt.id, "Réservation en ligne");
    // Les notifications partent sans bloquer la réponse au patient.
    void Promise.allSettled([notifyPatient("CONFIRMATION", appt), notifySecretariat(appt)]);
    return {
      ok: true,
      appointment: {
        token: appt.cancelToken,
        date: formatDateTime(appt.startAt),
        doctor: `${appt.doctor.title} ${appt.doctor.name}`.trim(),
      },
    };
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: e.message, fieldErrors: { startAt: e.message } };
    console.error("[booking] erreur", (e as Error).message);
    return { error: "Une erreur est survenue. Réessayez ou appelez-nous." };
  }
}

// ------------------------------------------------------------------ Annulation / report par lien unique
async function loadByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  return db.appointment.findUnique({ where: { cancelToken: token }, include: { doctor: true, specialty: true } });
}

export async function cancelByTokenAction(_prev: FormState, form: FormData): Promise<FormState> {
  const appt = await loadByToken(String(form.get("token") ?? ""));
  if (!appt || appt.status !== "CONFIRMED") return { error: "Ce rendez-vous ne peut plus être modifié." };
  if (!(await canModify(appt.startAt))) {
    const s = await getSettings();
    return { error: `L'annulation en ligne est possible jusqu'à ${s.cancelDelayHours} h avant le rendez-vous. Appelez-nous au ${s.phone}.` };
  }
  const updated = await db.appointment.update({
    where: { id: appt.id },
    data: { status: "CANCELLED", slotKey: null },
    include: { doctor: true, specialty: true },
  });
  await audit(null, "CANCEL", "Appointment", appt.id, "Annulation par le patient (lien)");
  void notifyPatient("CANCELLATION", updated);
  return { ok: true };
}

export async function rescheduleByTokenAction(_prev: FormState, form: FormData): Promise<FormState> {
  const appt = await loadByToken(String(form.get("token") ?? ""));
  const start = String(form.get("startAt") ?? "");
  if (!appt || appt.status !== "CONFIRMED") return { error: "Ce rendez-vous ne peut plus être modifié." };
  if (!(await canModify(appt.startAt))) {
    const s = await getSettings();
    return { error: `Le report en ligne est possible jusqu'à ${s.cancelDelayHours} h avant le rendez-vous. Appelez-nous au ${s.phone}.` };
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)) return { error: "Choisissez un nouveau créneau." };
  try {
    const updated = await rescheduleAppointment(appt.id, new Date(`${start}:00.000Z`));
    await audit(null, "UPDATE", "Appointment", appt.id, "Report par le patient (lien)");
    void notifyPatient("RESCHEDULE", updated);
    return { ok: true, data: { date: formatDateTime(updated.startAt) } };
  } catch (e) {
    if (e instanceof SlotTakenError) return { error: e.message };
    return { error: "Une erreur est survenue. Réessayez ou appelez-nous." };
  }
}

function flatten(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}
