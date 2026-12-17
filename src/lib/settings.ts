import "server-only";
import { cache } from "react";
import { db } from "./db";

/** Valeurs par défaut – modifiables dans Back-office › Paramètres. */
export const DEFAULT_SETTINGS = {
  clinicName: "Clinique Société Médicale de Songon",
  shortName: "Société Médicale de Songon",
  tagline: "Des soins de qualité, près de chez vous, 24 h/24.",
  intro:
    "La Société Médicale de Songon accueille enfants et adultes : médecine générale, maternité et gynécologie, consultation prénatale, laboratoire, échographie, pédiatrie, ORL, ophtalmologie, cardiologie et d'autres spécialités sur rendez-vous. Notre équipe vous reçoit 7 jours sur 7.",
  phone: "+225 07 58 34 87 81",
  phone2: "+225 07 79 16 75 96", // second numéro d'appel (vide = masqué)
  emergencyPhone: "+225 07 58 34 87 81",
  whatsapp: "2250705468326", // +225 07 05 46 83 26
  email: "Societemedicaledesongon@gmail.com",
  email2: "equipemedicale0102@gmail.com",
  address: "Adiapo-To, Songon – Abidjan, Côte d'Ivoire",
  mapsUrl: "https://maps.app.goo.gl/MXbzc4eSPkcSGwaA6",
  mapsEmbedQuery: "8RC4+F6 Société Médicale de Songon, Adiapo-To",
  facebookUrl: "",
  tiktokUrl: "",
  openingSummary: "Médecine générale, maternité et laboratoire 24 h/24 – 7 j/7",
  cancelDelayHours: "2",
  bookingWindowDays: "30",
  purgeMonths: "12",
  smsFallback: "false",
  whatsappEnabled: "true",
  emailEnabled: "true",
  reminderHour: "18",
  // Rendez-vous
  defaultDuration: "30",
  minLeadMinutes: "60",
  autoConfirm: "false", // les demandes du site arrivent « En attente » et le secrétariat les valide
  cancelPolicy: "Annulation ou report gratuits jusqu'à 2 h avant le rendez-vous, depuis le lien reçu par message.",
  // Notifications
  notifyConfirmation: "true",
  notifyReminder: "true",
  notifyCancellation: "true",
  // Logo (URL, vide = logo par défaut)
  logoUrl: "",
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
export type Settings = Record<SettingKey, string>;

/** Réglages courants modifiables par le secrétariat (permission « clinicSettings »). */
export const CLINIC_SETTING_KEYS: SettingKey[] = [
  "phone", "phone2", "emergencyPhone", "whatsapp", "email", "email2", "address",
  "openingSummary", "defaultDuration",
  "emailEnabled", "whatsappEnabled", "smsFallback", "notifyConfirmation", "notifyReminder", "notifyCancellation",
];

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await db.setting.findMany();
  const out: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in DEFAULT_SETTINGS) out[r.key] = r.value;
  return out as Settings;
});

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

export function waHref(number: string, text?: string) {
  const n = number.replace(/\D/g, "");
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Numéro WhatsApp stocké « 2250705468326 » → affiché « +225 07 05 46 83 26 ». */
export function waDisplay(number: string) {
  const d = number.replace(/\D/g, "");
  const local = d.startsWith("225") ? d.slice(3) : d;
  return `+225 ${local.replace(/(\d{2})(?=\d)/g, "$1 ")}`;
}
