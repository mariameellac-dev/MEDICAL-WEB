import "server-only";
import nodemailer from "nodemailer";
import { db } from "./db";
import { getSettings, type Settings } from "./settings";
import { formatDate, formatTime } from "./time";

export type NotifType = "CONFIRMATION" | "REMINDER" | "CANCELLATION" | "RESCHEDULE" | "NEW_BOOKING";
type Channel = "EMAIL" | "WHATSAPP" | "SMS";
type SendResult = { status: "SENT" | "FAILED" | "SKIPPED" | "SIMULATED"; providerId?: string; error?: string };

type ApptForNotif = {
  id: string;
  startAt: Date;
  firstName: string;
  lastName: string;
  phone: string;
  email: string | null;
  cancelToken: string;
  channel: string;
  doctor: { title: string; name: string };
  specialty?: { name: string } | null;
};

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const manageUrl = (token: string) => `${siteUrl()}/rendez-vous/gerer/${token}`;

function buildMessage(type: NotifType, a: ApptForNotif, s: Settings) {
  const date = formatDate(a.startAt);
  const time = formatTime(a.startAt);
  const doc = `${a.doctor.title} ${a.doctor.name}`.trim();
  const link = manageUrl(a.cancelToken);
  const sign = `\n\n${s.clinicName}\n${s.address}\nTél. : ${s.phone}`;
  const delay = s.cancelDelayHours;
  switch (type) {
    case "CONFIRMATION":
      return {
        subject: `Rendez-vous confirmé – ${date} à ${time}`,
        text: `Bonjour ${a.firstName},\n\nVotre rendez-vous est confirmé le ${date} à ${time} avec ${doc}.\n\nPour annuler ou reporter (jusqu'à ${delay} h avant) : ${link}${sign}`,
        params: [a.firstName, date, time, doc, link],
      };
    case "REMINDER":
      return {
        subject: `Rappel : rendez-vous demain à ${time}`,
        text: `Bonjour ${a.firstName},\n\nNous vous rappelons votre rendez-vous demain, ${date} à ${time}, avec ${doc}.\n\nEmpêchement ? Annulez ou reportez ici : ${link}${sign}`,
        params: [a.firstName, date, time, doc, link],
      };
    case "CANCELLATION":
      return {
        subject: `Rendez-vous annulé – ${date} à ${time}`,
        text: `Bonjour ${a.firstName},\n\nVotre rendez-vous du ${date} à ${time} avec ${doc} est annulé.\n\nPour reprendre rendez-vous : ${siteUrl()}/rendez-vous${sign}`,
        params: [a.firstName, date, time, doc],
      };
    case "RESCHEDULE":
      return {
        subject: `Rendez-vous reporté – ${date} à ${time}`,
        text: `Bonjour ${a.firstName},\n\nVotre rendez-vous est déplacé au ${date} à ${time} avec ${doc}.\n\nGérer votre rendez-vous : ${link}${sign}`,
        params: [a.firstName, date, time, doc, link],
      };
    case "NEW_BOOKING":
      return {
        subject: `Nouveau rendez-vous en ligne – ${date} à ${time}`,
        // Pas de nom ni de téléphone dans le message au secrétariat : consultation dans l'agenda sécurisé.
        text: `Un nouveau rendez-vous a été réservé en ligne.\n\nDate : ${date} à ${time}\nMédecin : ${doc}${a.specialty ? `\nSpécialité : ${a.specialty.name}` : ""}\n\nDétails dans l'agenda : ${siteUrl()}/admin`,
        params: [date, time, doc],
      };
  }
}

// ---------- Canaux ----------
let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
async function sendEmail(to: string, subject: string, text: string): Promise<SendResult> {
  if (!process.env.SMTP_HOST) return { status: "SIMULATED" };
  try {
    transporter ??= nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    const info = await transporter.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
    return { status: "SENT", providerId: info.messageId };
  } catch (e) {
    return { status: "FAILED", error: (e as Error).message.slice(0, 300) };
  }
}

const WA_TEMPLATES: Record<NotifType, string | undefined> = {
  CONFIRMATION: process.env.WHATSAPP_TPL_CONFIRMATION,
  REMINDER: process.env.WHATSAPP_TPL_REMINDER,
  CANCELLATION: process.env.WHATSAPP_TPL_CANCELLATION,
  RESCHEDULE: process.env.WHATSAPP_TPL_RESCHEDULE,
  NEW_BOOKING: process.env.WHATSAPP_TPL_NEW_BOOKING,
};

/** WhatsApp Business Cloud API (Meta) – messages modèles validés. */
async function sendWhatsApp(toE164: string, type: NotifType, params: string[]): Promise<SendResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const template = WA_TEMPLATES[type];
  if (!token || !phoneId) return { status: "SIMULATED" };
  if (!template) return { status: "SKIPPED", error: "Modèle WhatsApp non configuré" };
  try {
    const res = await fetch(
      `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || "v21.0"}/${phoneId}/messages`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: toE164.replace(/\D/g, ""),
          type: "template",
          template: {
            name: template,
            language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "fr" },
            components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: p })) }],
          },
        }),
      }
    );
    const j = (await res.json().catch(() => ({}))) as { messages?: { id: string }[]; error?: { message?: string } };
    if (!res.ok) return { status: "FAILED", error: j.error?.message?.slice(0, 300) || `HTTP ${res.status}` };
    return { status: "SENT", providerId: j.messages?.[0]?.id };
  } catch (e) {
    return { status: "FAILED", error: (e as Error).message.slice(0, 300) };
  }
}

/** SMS de secours – API HTTP générique (adapter au fournisseur retenu : Orange, MTN, Twilio…). */
async function sendSms(toE164: string, text: string): Promise<SendResult> {
  const url = process.env.SMS_API_URL;
  if (!url) return { status: "SIMULATED" };
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.SMS_API_KEY ?? ""}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.SMS_SENDER, to: toE164, text: text.slice(0, 459) }),
    });
    if (!res.ok) return { status: "FAILED", error: `HTTP ${res.status}` };
    return { status: "SENT" };
  } catch (e) {
    return { status: "FAILED", error: (e as Error).message.slice(0, 300) };
  }
}

async function log(appointmentId: string | null, type: NotifType, channel: Channel, r: SendResult) {
  await db.notification.create({
    data: { appointmentId, type, channel, status: r.status, providerId: r.providerId ?? null, error: r.error ?? null },
  });
  return r;
}

/** Envoie un message au patient par email + WhatsApp (SMS en secours si activé). Ne lève jamais d'erreur. */
export async function notifyPatient(type: Exclude<NotifType, "NEW_BOOKING">, a: ApptForNotif) {
  try {
    const s = await getSettings();
    const msg = buildMessage(type, a, s);
    const jobs: Promise<unknown>[] = [];

    if (a.email && s.emailEnabled === "true") {
      jobs.push(sendEmail(a.email, msg.subject, msg.text).then((r) => log(a.id, type, "EMAIL", r)));
    }

    jobs.push(
      (async () => {
        let wa: SendResult = { status: "SKIPPED", error: "WhatsApp désactivé" };
        if (s.whatsappEnabled === "true") wa = await sendWhatsApp(a.phone, type, msg.params);
        await log(a.id, type, "WHATSAPP", wa);
        if (s.smsFallback === "true" && (wa.status === "FAILED" || wa.status === "SKIPPED")) {
          await log(a.id, type, "SMS", await sendSms(a.phone, msg.text));
        }
      })()
    );
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error(`[notify] échec ${type} rdv=${a.id}: ${(e as Error).message}`);
  }
}

/** Alerte secrétariat pour chaque réservation en ligne. */
export async function notifySecretariat(a: ApptForNotif) {
  try {
    const s = await getSettings();
    const msg = buildMessage("NEW_BOOKING", a, s);
    const to = (process.env.SECRETARIAT_EMAILS || s.email).split(",").map((x) => x.trim()).filter(Boolean);
    if (to.length) await log(a.id, "NEW_BOOKING", "EMAIL", await sendEmail(to.join(","), msg.subject, msg.text));
    const waNum = process.env.WHATSAPP_SECRETARIAT_NUMBER;
    if (waNum) await log(a.id, "NEW_BOOKING", "WHATSAPP", await sendWhatsApp(waNum, "NEW_BOOKING", msg.params));
  } catch (e) {
    console.error(`[notify] échec NEW_BOOKING rdv=${a.id}: ${(e as Error).message}`);
  }
}

/** Réponse du secrétariat à un message du site (email simple). */
export async function sendPlainEmail(to: string, subject: string, text: string) {
  return sendEmail(to, subject, text);
}

/** Message de contact → boîte de la clinique */
export async function sendContactEmail(subject: string, text: string) {
  const s = await getSettings();
  const to = (process.env.SECRETARIAT_EMAILS || s.email).split(",").map((x) => x.trim()).filter(Boolean).join(",");
  return sendEmail(to, subject, text);
}
