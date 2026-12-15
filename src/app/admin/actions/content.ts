"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { saveImage } from "@/lib/upload";
import { DEFAULT_SETTINGS, type SettingKey } from "@/lib/settings";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

function uniqueError(e: unknown): ActionState | null {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Cette adresse (slug) ou cet email est déjà utilisé." };
  return null;
}

// ---------------------------------------------------------------- Médecins
function parseSchedules(f: FormData) {
  const out: { weekday: number; startTime: string; endTime: string }[] = [];
  for (let wd = 0; wd < 7; wd++) {
    const raw = g(f, `day_${wd}`);
    if (!raw) continue;
    for (const part of raw.split(/[,;]/)) {
      const m = part.trim().replace(/h/gi, ":").match(/^(\d{1,2}):?(\d{2})?\s*[-–à]\s*(\d{1,2}):?(\d{2})?$/);
      if (!m) throw new Error(`Plage horaire illisible pour le jour ${wd} : « ${part.trim()} ». Format attendu : 08:00-12:00`);
      const s = `${m[1].padStart(2, "0")}:${m[2] ?? "00"}`;
      const e = `${m[3].padStart(2, "0")}:${m[4] ?? "00"}`;
      if (e <= s && e !== "00:00") throw new Error(`Plage horaire incohérente : ${s} – ${e}`);
      out.push({ weekday: wd, startTime: s, endTime: e === "24:00" ? "00:00" : e });
    }
  }
  return out;
}

export async function saveDoctorAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  const name = g(f, "name");
  if (name.length < 2) return { error: "Le nom est obligatoire." };
  const duration = Number(g(f, "consultDuration"));
  if (!Number.isInteger(duration) || duration < 5 || duration > 240) return { error: "Durée de consultation : entre 5 et 240 minutes." };
  const specialtyIds = f.getAll("specialtyIds").map(String);
  if (specialtyIds.length === 0) return { error: "Choisissez au moins une spécialité." };

  let schedules;
  let photo: string | null = null;
  try {
    schedules = parseSchedules(f);
    photo = await saveImage(f.get("photo") as File | null, 600);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const data = {
    name,
    title: g(f, "title"),
    slug: (slugify(g(f, "slug") || `${g(f, "title")} ${name}`)) || `medecin-${Date.now()}`,
    bio: g(f, "bio"),
    consultDuration: duration,
    active: f.get("active") === "on",
    order: Number(g(f, "order")) || 0,
    ...(photo ? { photo } : {}),
    ...(f.get("removePhoto") === "on" && !photo ? { photo: null } : {}),
  };
  try {
    let savedId = id;
    if (id) {
      await db.$transaction([
        db.doctor.update({ where: { id }, data: { ...data, specialties: { set: specialtyIds.map((x) => ({ id: x })) } } }),
        db.schedule.deleteMany({ where: { doctorId: id } }),
        db.schedule.createMany({ data: schedules.map((s) => ({ ...s, doctorId: id })) }),
      ]);
    } else {
      const d = await db.doctor.create({ data: { ...data, specialties: { connect: specialtyIds.map((x) => ({ id: x })) }, schedules: { create: schedules } } });
      savedId = d.id;
    }
    await audit(me.id, id ? "UPDATE" : "CREATE", "Doctor", savedId, name);
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  if (!id) redirect("/admin/medecins");
  return { ok: "Médecin enregistré." };
}

// ---------------------------------------------------------------- Spécialités
export async function saveSpecialtyAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  const name = g(f, "name");
  if (name.length < 2) return { error: "Le nom est obligatoire." };
  let image: string | null = null;
  try {
    image = await saveImage(f.get("image") as File | null, 1200);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const data = {
    name,
    ...(image ? { image } : {}),
    ...(f.get("removeImage") === "on" && !image ? { image: null } : {}),
    slug: (slugify(g(f, "slug") || name)) || `specialite-${Date.now()}`,
    summary: g(f, "summary"),
    description: g(f, "description"),
    exams: g(f, "exams"),
    icon: g(f, "icon") || "stethoscope",
    order: Number(g(f, "order")) || 0,
    featured: f.get("featured") === "on",
    metaTitle: g(f, "metaTitle") || null,
    metaDescription: g(f, "metaDescription") || null,
  };
  try {
    const s = id ? await db.specialty.update({ where: { id }, data }) : await db.specialty.create({ data });
    await audit(me.id, id ? "UPDATE" : "CREATE", "Specialty", s.id, name);
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  if (!id) redirect("/admin/specialites");
  return { ok: "Spécialité enregistrée." };
}

export async function deleteSpecialtyAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  await db.specialty.delete({ where: { id } });
  await audit(me.id, "DELETE", "Specialty", id);
  revalidatePath("/", "layout");
  redirect("/admin/specialites");
}

// ---------------------------------------------------------------- Articles
export async function saveArticleAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  const title = g(f, "title");
  if (title.length < 3) return { error: "Le titre est obligatoire." };
  let image: string | null = null;
  try {
    image = await saveImage(f.get("image") as File | null, 1400);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const date = g(f, "publishedAt");
  const data = {
    title,
    slug: (slugify(g(f, "slug") || title)) || `article-${Date.now()}`,
    excerpt: g(f, "excerpt"),
    content: g(f, "content"),
    published: f.get("published") === "on",
    publishedAt: /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T08:00:00.000Z`) : new Date(),
    metaTitle: g(f, "metaTitle") || null,
    metaDescription: g(f, "metaDescription") || null,
    ...(image ? { image } : {}),
    ...(f.get("removeImage") === "on" && !image ? { image: null } : {}),
  };
  try {
    const a = id ? await db.article.update({ where: { id }, data }) : await db.article.create({ data });
    await audit(me.id, id ? "UPDATE" : "CREATE", "Article", a.id, title);
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  if (!id) redirect("/admin/articles");
  return { ok: "Article enregistré." };
}

export async function deleteArticleAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  await db.article.delete({ where: { id } });
  await audit(me.id, "DELETE", "Article", id);
  revalidatePath("/", "layout");
  redirect("/admin/articles");
}

// ---------------------------------------------------------------- Horaires par service & avis
export async function saveServiceHoursAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  if (f.get("delete") === "1" && id) {
    await db.serviceHours.delete({ where: { id } });
    await audit(me.id, "DELETE", "ServiceHours", id);
    return done("Ligne supprimée.");
  }
  const data = { service: g(f, "service"), hours: g(f, "hours"), note: g(f, "note"), order: Number(g(f, "order")) || 0 };
  if (!data.service || !data.hours) return { error: "Service et horaires obligatoires." };
  const r = id ? await db.serviceHours.update({ where: { id }, data }) : await db.serviceHours.create({ data });
  await audit(me.id, id ? "UPDATE" : "CREATE", "ServiceHours", r.id, data.service);
  return done("Horaires enregistrés.");
}

export async function saveReviewAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  if (f.get("delete") === "1" && id) {
    await db.review.delete({ where: { id } });
    await audit(me.id, "DELETE", "Review", id);
    return done("Avis supprimé.");
  }
  const rating = Math.min(5, Math.max(1, Number(g(f, "rating")) || 5));
  const data = { author: g(f, "author"), text: g(f, "text"), rating, visible: f.get("visible") === "on" };
  if (!data.author || !data.text) return { error: "Auteur et texte obligatoires." };
  const r = id ? await db.review.update({ where: { id }, data }) : await db.review.create({ data });
  await audit(me.id, id ? "UPDATE" : "CREATE", "Review", r.id);
  return done("Avis enregistré.");
}

// ---------------------------------------------------------------- Référencement
export async function saveSeoAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  const title = g(f, "title");
  const description = g(f, "description");
  if (!title || !description) return { error: "Titre et description obligatoires." };
  await db.pageSeo.update({ where: { id }, data: { title, description } });
  await audit(me.id, "UPDATE", "PageSeo", id, title);
  return done("Balises enregistrées.");
}

// ---------------------------------------------------------------- Paramètres
export async function saveSettingsAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const keys = Object.keys(DEFAULT_SETTINGS) as SettingKey[];
  const booleans: SettingKey[] = ["smsFallback", "whatsappEnabled", "emailEnabled"];
  const numbers: Partial<Record<SettingKey, [number, number]>> = {
    cancelDelayHours: [0, 72],
    bookingWindowDays: [1, 90],
    purgeMonths: [1, 120],
    reminderHour: [0, 23],
  };
  const ops = [];
  for (const k of keys) {
    let v: string;
    if (booleans.includes(k)) v = f.get(k) === "on" ? "true" : "false";
    else {
      if (!f.has(k)) continue;
      v = g(f, k);
      const range = numbers[k];
      if (range) {
        const n = Number(v);
        if (!Number.isFinite(n) || n < range[0] || n > range[1]) return { error: `Valeur invalide pour « ${k} » (${range[0]}–${range[1]}).` };
      }
      if ((k === "facebookUrl" || k === "tiktokUrl" || k === "mapsUrl") && v && !/^https:\/\//.test(v)) return { error: "Les liens doivent commencer par https://" };
    }
    ops.push(db.setting.upsert({ where: { key: k }, update: { value: v }, create: { key: k, value: v } }));
  }
  await db.$transaction(ops);
  await audit(me.id, "UPDATE", "Settings", null, "Paramètres modifiés");
  return done("Paramètres enregistrés.");
}

// ---------------------------------------------------------------- Utilisateurs
export async function saveUserAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const me = await requireAdmin();
  const id = g(f, "id");
  const email = g(f, "email").toLowerCase();
  const name = g(f, "name");
  const role = g(f, "role") === "ADMIN" ? "ADMIN" : "SECRETARY";
  const password = String(f.get("password") ?? "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Nom et email valides obligatoires." };
  if (!id && password.length < 10) return { error: "Mot de passe initial : 10 caractères minimum." };
  if (id && password && password.length < 10) return { error: "Nouveau mot de passe : 10 caractères minimum." };
  const active = f.get("active") === "on";
  if (id === me.id && (!active || role !== "ADMIN")) return { error: "Vous ne pouvez pas retirer vos propres droits administrateur." };
  try {
    if (id) {
      await db.user.update({
        where: { id },
        data: { name, email, role, active, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
      });
    } else {
      await db.user.create({ data: { name, email, role, active: true, passwordHash: await hashPassword(password) } });
    }
    await audit(me.id, id ? "UPDATE" : "CREATE", "User", id || email, `${name} (${role}${active ? "" : ", désactivé"})${password && id ? " – mot de passe réinitialisé" : ""}`);
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  revalidatePath("/admin/utilisateurs");
  return { ok: id ? "Utilisateur mis à jour." : "Utilisateur créé." };
}
