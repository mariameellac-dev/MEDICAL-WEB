"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { checkAntiBot } from "@/lib/antibot";
import { flatten, publicBook, publicCancel, publicReschedule } from "@/lib/public-booking";
import { sendContactEmail } from "@/lib/notify";
import { formatDateTime } from "@/lib/time";
import { moodSubject } from "@/lib/feedback";

export type FormState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; data?: Record<string, string> };

// ------------------------------------------------------------------ Contact
const contactSchema = z.object({
  name: z.string().trim().min(2, "Indiquez votre nom.").max(100),
  subject: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.union([z.literal(""), z.string().trim().email("Adresse email invalide.")]).optional(),
  message: z.string().trim().min(10, "Votre message est trop court (10 caractères minimum).").max(2000),
});

export async function sendContactAction(_prev: FormState, form: FormData): Promise<FormState> {
  const bot = await checkAntiBot(form);
  if (bot) return { error: bot };
  const parsed = contactSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: flatten(parsed.error) };
  const { name, phone, email, message, subject } = parsed.data;
  if (!phone && !email) return { fieldErrors: { phone: "Indiquez un téléphone ou un email pour que nous puissions vous répondre." } };

  await db.contactMessage.create({ data: { name, subject: subject || "Renseignement", phone: phone || null, email: email || null, message } });
  await sendContactEmail(
    `${subject || "Message du site"} – ${name}`,
    `Nom : ${name}\nTéléphone : ${phone || "-"}\nEmail : ${email || "-"}\n\n${message}`
  ).catch(() => null);
  return { ok: true };
}

// ------------------------------------------------------------------ Réservation en ligne (règles : lib/public-booking)
export type BookingResult = FormState & {
  appointment?: { token: string; date: string; doctor: string; pending?: boolean };
};

export async function bookOnlineAction(_prev: BookingResult, form: FormData): Promise<BookingResult> {
  const bot = await checkAntiBot(form);
  if (bot) return { error: bot };
  const r = await publicBook(Object.fromEntries(form));
  if (!r.ok) return r.code === "VALIDATION" ? { fieldErrors: r.fields } : { error: r.error, fieldErrors: r.fields };
  const appt = r.data;
  return {
    ok: true,
    appointment: {
      token: appt.cancelToken,
      date: formatDateTime(appt.startAt),
      doctor: `${appt.doctor.title} ${appt.doctor.name}`.trim(),
      pending: appt.status === "PENDING",
    },
  };
}

// ------------------------------------------------------------------ Annulation / report par lien unique
export async function cancelByTokenAction(_prev: FormState, form: FormData): Promise<FormState> {
  const r = await publicCancel(String(form.get("token") ?? ""));
  return r.ok ? { ok: true } : { error: r.error };
}

export async function rescheduleByTokenAction(_prev: FormState, form: FormData): Promise<FormState> {
  const r = await publicReschedule(String(form.get("token") ?? ""), String(form.get("startAt") ?? ""));
  return r.ok ? { ok: true, data: { date: formatDateTime(r.data.startAt) } } : { error: r.error };
}

// ------------------------------------------------------------------ Enquête de satisfaction (émoticônes)
const surveySchema = z.object({
  mood: z.enum(["LOVE", "GOOD", "NEUTRAL", "ANGRY"], { message: "Choisissez une émoticône." }),
  service: z.string().trim().max(80).optional(),
  comment: z.string().trim().max(1500, "1 500 caractères maximum.").optional(),
  name: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
});

export async function sendSurveyAction(_prev: FormState, form: FormData): Promise<FormState> {
  const bot = await checkAntiBot(form);
  if (bot) return { error: bot };
  const parsed = surveySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: flatten(parsed.error) };
  const { mood, service, comment, name, phone } = parsed.data;
  if (mood === "ANGRY" && (!comment || comment.length < 5)) {
    return { fieldErrors: { comment: "Dites-nous ce qui ne va pas, pour que nous puissions corriger." } };
  }
  const subject = moodSubject(mood);
  const message = [`Service : ${service || "Non précisé"}`, comment ? `\n${comment}` : "\n(Pas de commentaire)"].join("\n");
  await db.contactMessage.create({ data: { name: name || "Patient anonyme", subject, phone: phone || null, email: null, message } });
  if (mood === "ANGRY") {
    await sendContactEmail(`Plainte patient – ${service || "service non précisé"}`, `${subject}\nNom : ${name || "-"}\nTéléphone : ${phone || "-"}\n\n${message}`).catch(() => null);
  }
  return { ok: true, data: { mood } };
}

// ------------------------------------------------------------------ Avis patient (publié après validation)
const reviewSchema = z.object({
  author: z.string().trim().min(2, "Indiquez votre prénom ou vos initiales.").max(60),
  rating: z.coerce.number().int().min(1, "Choisissez une note.").max(5),
  text: z.string().trim().min(10, "Votre avis est trop court (10 caractères minimum).").max(800, "800 caractères maximum."),
});

export async function sendReviewAction(_prev: FormState, form: FormData): Promise<FormState> {
  const bot = await checkAntiBot(form);
  if (bot) return { error: bot };
  const parsed = reviewSchema.safeParse({ ...Object.fromEntries(form), rating: form.get("rating") || 0 });
  if (!parsed.success) return { fieldErrors: flatten(parsed.error) };
  await db.review.create({ data: { ...parsed.data, status: "PENDING", visible: false } });
  return { ok: true };
}
