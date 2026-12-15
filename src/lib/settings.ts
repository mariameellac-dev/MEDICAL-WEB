import "server-only";
import { cache } from "react";
import { db } from "./db";

/** Valeurs par défaut – modifiables dans Back-office › Paramètres. */
export const DEFAULT_SETTINGS = {
  clinicName: "Clinique Société Médicale de Songon",
  shortName: "Société Médicale de Songon",
  tagline: "Des soins de qualité, près de chez vous, 24 h/24.",
  intro:
    "La Société Médicale de Songon accueille enfants et adultes pour la médecine générale, la pédiatrie, l'ophtalmologie et la cardiologie. Notre équipe vous reçoit 7 jours sur 7, sur rendez-vous ou en urgence.",
  phone: "+225 07 58 30 87 81",
  emergencyPhone: "+225 07 58 30 87 81",
  whatsapp: "2250758308781",
  email: "Societemedicaledesongon@gmail.com",
  email2: "equipemedicale0102@gmail.com",
  address: "Adiapo-To, Songon – Abidjan, Côte d'Ivoire",
  mapsUrl: "https://maps.app.goo.gl/MXbzc4eSPkcSGwaA6",
  mapsEmbedQuery: "8RC4+F6 Société Médicale de Songon, Adiapo-To",
  facebookUrl: "",
  tiktokUrl: "",
  openingSummary: "Médecine générale 24 h/24 – 7 j/7",
  cancelDelayHours: "2",
  bookingWindowDays: "30",
  purgeMonths: "12",
  smsFallback: "false",
  whatsappEnabled: "true",
  emailEnabled: "true",
  reminderHour: "18",
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;
export type Settings = Record<SettingKey, string>;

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
