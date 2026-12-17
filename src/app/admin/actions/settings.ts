"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { can, checkPerm } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { saveImage } from "@/lib/upload";
import { CLINIC_SETTING_KEYS, DEFAULT_SETTINGS, type SettingKey } from "@/lib/settings";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

const NUMBERS: Partial<Record<SettingKey, [number, number, string]>> = {
  cancelDelayHours: [0, 72, "Délai d'annulation"],
  bookingWindowDays: [1, 180, "Délai maximum de réservation"],
  purgeMonths: [1, 120, "Anonymisation"],
  reminderHour: [0, 23, "Heure du rappel"],
  defaultDuration: [5, 240, "Durée par défaut"],
  minLeadMinutes: [0, 10080, "Délai minimum de réservation"],
};
const URLS: SettingKey[] = ["facebookUrl", "tiktokUrl", "mapsUrl"];

/**
 * Enregistre uniquement les champs présents dans le formulaire envoyé (une section à la fois).
 * Les cases à cocher sont déclarées par un champ caché « _bools » : décochées = "false".
 */
export async function saveSettingsAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm(["settings", "clinicSettings"]);
  if (!ok) return { error };
  const full = can(user, "settings");
  // Sans le droit « Paramètres complets », seuls les réglages courants sont modifiables (le reste est ignoré).
  const keys = full ? (Object.keys(DEFAULT_SETTINGS) as SettingKey[]) : CLINIC_SETTING_KEYS;
  const bools = new Set(g(f, "_bools").split(",").filter(Boolean));
  const changes: Record<string, string> = {};

  for (const k of keys) {
    if (bools.has(k)) {
      changes[k] = f.get(k) === "on" ? "true" : "false";
      continue;
    }
    if (!f.has(k)) continue;
    const v = g(f, k);
    const range = NUMBERS[k];
    if (range) {
      const n = Number(v);
      if (!Number.isInteger(n) || n < range[0] || n > range[1]) return { error: `${range[2]} : valeur entre ${range[0]} et ${range[1]}.` };
    }
    if (URLS.includes(k) && v && !/^https:\/\//.test(v)) return { error: "Les liens doivent commencer par https://" };
    if ((k === "email" || k === "email2") && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { error: "Adresse email invalide." };
    changes[k] = v;
  }

  if (!full) {
    // pas de logo pour les paramètres courants
  } else if (f.get("logo") instanceof File && (f.get("logo") as File).size > 0) {
    try {
      const url = await saveImage(f.get("logo") as File, 600);
      if (url) changes.logoUrl = url;
    } catch (e) {
      return { error: (e as Error).message };
    }
  } else if (f.get("removeLogo") === "on") {
    changes.logoUrl = "";
  }

  const entries = Object.entries(changes);
  if (entries.length === 0) return { error: "Aucune modification à enregistrer." };
  await db.$transaction(entries.map(([key, value]) => db.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
  await audit(user.id, "UPDATE", "Settings", null, `Section « ${g(f, "_section") || "générale"} » : ${entries.map(([k]) => k).join(", ")}`);
  revalidatePath("/", "layout");
  return { ok: "Paramètres enregistrés." };
}

/** Durée de consultation de chaque médecin (champs « dur_<id> », en minutes). */
export async function saveConsultDurationsAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm(["settings", "clinicSettings", "doctors"]);
  if (!ok) return { error };
  const doctors = await db.doctor.findMany({ select: { id: true, name: true, consultDuration: true } });
  const updates: { id: string; name: string; v: number }[] = [];
  for (const d of doctors) {
    if (!f.has(`dur_${d.id}`)) continue;
    const v = Number(g(f, `dur_${d.id}`));
    if (!Number.isInteger(v) || v < 5 || v > 240) return { error: `Durée de ${d.name} : entre 5 et 240 minutes.` };
    if (v !== d.consultDuration) updates.push({ id: d.id, name: d.name, v });
  }
  if (!updates.length) return { error: "Aucune modification à enregistrer." };
  await db.$transaction(updates.map((u) => db.doctor.update({ where: { id: u.id }, data: { consultDuration: u.v } })));
  await audit(user.id, "UPDATE", "Doctor", null, `Durées de consultation : ${updates.map((u) => `${u.name} ${u.v} min`).join(", ")}`);
  revalidatePath("/", "layout");
  return { ok: "Durées enregistrées." };
}
