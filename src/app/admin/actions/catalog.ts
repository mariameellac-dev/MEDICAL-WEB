"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { checkPerm } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { saveImage } from "@/lib/upload";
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

function uniqueError(e: unknown): ActionState | null {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Cette adresse (slug) est déjà utilisée par une autre fiche." };
  return null;
}

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

// ================================================================ Médecins
function parseSchedules(f: FormData) {
  const out: { weekday: number; startTime: string; endTime: string }[] = [];
  for (let wd = 0; wd < 7; wd++) {
    const raw = g(f, `day_${wd}`);
    if (!raw) continue;
    for (const part of raw.split(/[,;]/)) {
      const m = part.trim().replace(/h/gi, ":").match(/^(\d{1,2}):?(\d{2})?\s*[-–à]\s*(\d{1,2}):?(\d{2})?$/);
      if (!m) throw new Error(`Plage horaire illisible : « ${part.trim()} ». Format attendu : 08:00-12:00`);
      const s = `${m[1].padStart(2, "0")}:${m[2] ?? "00"}`;
      const e = `${m[3].padStart(2, "0")}:${m[4] ?? "00"}`;
      if (e <= s && e !== "00:00" && e !== "24:00") throw new Error(`Plage horaire incohérente : ${s} – ${e}`);
      out.push({ weekday: wd, startTime: s, endTime: e === "24:00" ? "00:00" : e });
    }
  }
  return out;
}

export async function saveDoctorAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("doctors");
  if (!ok) return { error };
  const id = g(f, "id");
  const name = g(f, "name");
  if (name.length < 2) return { error: "Le nom est obligatoire." };
  const duration = Number(g(f, "consultDuration"));
  if (!Number.isInteger(duration) || duration < 5 || duration > 240) return { error: "Durée de consultation : entre 5 et 240 minutes." };
  const specialtyIds = f.getAll("specialtyIds").map(String);
  if (specialtyIds.length === 0) return { error: "Choisissez au moins une spécialité." };
  const email = g(f, "email");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Email professionnel invalide." };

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
    slug: slugify(g(f, "slug") || `${g(f, "title")} ${name}`) || `medecin-${Date.now()}`,
    bio: g(f, "bio"),
    qualifications: g(f, "qualifications"),
    phone: g(f, "phone") || null,
    email: email || null,
    consultDuration: duration,
    active: f.get("active") === "on",
    order: Number(g(f, "order")) || 0,
    ...(photo ? { photo } : {}),
    ...(f.get("removePhoto") === "on" && !photo ? { photo: null } : {}),
  };
  try {
    if (id) {
      await db.$transaction([
        db.doctor.update({ where: { id }, data: { ...data, specialties: { set: specialtyIds.map((x) => ({ id: x })) } } }),
        db.schedule.deleteMany({ where: { doctorId: id } }),
        db.schedule.createMany({ data: schedules.map((s) => ({ ...s, doctorId: id })) }),
      ]);
      await audit(user.id, "UPDATE", "Doctor", id, name);
    } else {
      const d = await db.doctor.create({ data: { ...data, specialties: { connect: specialtyIds.map((x) => ({ id: x })) }, schedules: { create: schedules } } });
      await audit(user.id, "CREATE", "Doctor", d.id, name);
    }
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  return done(id ? "Fiche médecin enregistrée." : "Médecin ajouté.");
}

export async function setDoctorActiveAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("doctors");
  if (!ok) return { error };
  const id = g(f, "id");
  const active = f.get("active") === "1";
  const d = await db.doctor.update({ where: { id }, data: { active } });
  await audit(user.id, "STATUS", "Doctor", id, `${d.name} : ${active ? "activé" : "désactivé"}`);
  return done(active ? "Médecin activé : il est de nouveau réservable." : "Médecin désactivé : il n'est plus proposé à la réservation.");
}

// ================================================================ Spécialités
export async function saveSpecialtyAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("specialties");
  if (!ok) return { error };
  const id = g(f, "id");
  const name = g(f, "name");
  if (name.length < 2) return { error: "Le nom est obligatoire." };
  let image: string | null = null;
  try {
    image = await saveImage(f.get("image") as File | null, 1200);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const doctorIds = f.has("doctorsAsked") ? f.getAll("doctorIds").map(String) : null;
  const data = {
    name,
    ...(image ? { image } : {}),
    ...(f.get("removeImage") === "on" && !image ? { image: null } : {}),
    slug: slugify(g(f, "slug") || name) || `specialite-${Date.now()}`,
    summary: g(f, "summary"),
    description: g(f, "description"),
    exams: g(f, "exams"),
    icon: g(f, "icon") || "stethoscope",
    order: Number(g(f, "order")) || 0,
    featured: f.get("featured") === "on",
    published: f.get("published") === "on",
    metaTitle: g(f, "metaTitle") || null,
    metaDescription: g(f, "metaDescription") || null,
  };
  try {
    const rel = doctorIds ? { doctors: id ? { set: doctorIds.map((x) => ({ id: x })) } : { connect: doctorIds.map((x) => ({ id: x })) } } : {};
    const s = id ? await db.specialty.update({ where: { id }, data: { ...data, ...rel } }) : await db.specialty.create({ data: { ...data, ...rel } });
    await audit(user.id, id ? "UPDATE" : "CREATE", "Specialty", s.id, name);
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  return done(id ? "Spécialité enregistrée." : "Spécialité ajoutée.");
}

export async function setSpecialtyPublishedAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("specialties");
  if (!ok) return { error };
  const id = g(f, "id");
  const published = f.get("published") === "1";
  const s = await db.specialty.update({ where: { id }, data: { published } });
  await audit(user.id, "STATUS", "Specialty", id, `${s.name} : ${published ? "affichée" : "masquée"}`);
  return done(published ? "Spécialité affichée sur le site." : "Spécialité masquée du site.");
}

/** Supprime une spécialité sans historique ; sinon la masque (les rendez-vous passés la référencent). */
export async function deleteSpecialtyAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("specialties");
  if (!ok) return { error };
  const id = g(f, "id");
  const used = await db.appointment.count({ where: { specialtyId: id } });
  if (used > 0) {
    await db.specialty.update({ where: { id }, data: { published: false } });
    await audit(user.id, "STATUS", "Specialty", id, "Masquée (suppression impossible : rendez-vous liés)");
    return done(`Cette spécialité a ${used} rendez-vous dans l'historique : elle a été masquée au lieu d'être supprimée.`);
  }
  await db.specialty.delete({ where: { id } });
  await audit(user.id, "DELETE", "Specialty", id);
  revalidatePath("/", "layout");
  redirect("/admin/specialites");
}

// ================================================================ Services et consultations
export async function saveServiceAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("services");
  if (!ok) return { error };
  const id = g(f, "id");
  const name = g(f, "name");
  if (name.length < 2) return { error: "Le nom de la prestation est obligatoire." };
  const duration = Number(g(f, "duration"));
  if (!Number.isInteger(duration) || duration < 5 || duration > 480) return { error: "Durée : entre 5 et 480 minutes." };
  const priceRaw = g(f, "price").replace(/\s/g, "");
  const price = priceRaw ? Number(priceRaw) : null;
  if (price !== null && (!Number.isInteger(price) || price < 0)) return { error: "Tarif invalide (montant entier en FCFA)." };
  const specialtyId = g(f, "specialtyId") || null;
  const doctorIds = f.getAll("doctorIds").map(String);
  const data = {
    name,
    slug: slugify(g(f, "slug") || name) || `prestation-${Date.now()}`,
    description: g(f, "description"),
    duration,
    price,
    specialtyId,
    published: f.get("published") === "on",
    order: Number(g(f, "order")) || 0,
  };
  try {
    const s = id
      ? await db.service.update({ where: { id }, data: { ...data, doctors: { set: doctorIds.map((x) => ({ id: x })) } } })
      : await db.service.create({ data: { ...data, doctors: { connect: doctorIds.map((x) => ({ id: x })) } } });
    await audit(user.id, id ? "UPDATE" : "CREATE", "Service", s.id, name);
  } catch (e) {
    return uniqueError(e) ?? { error: (e as Error).message };
  }
  return done(id ? "Prestation enregistrée." : "Prestation ajoutée.");
}

export async function setServicePublishedAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("services");
  if (!ok) return { error };
  const id = g(f, "id");
  const published = f.get("published") === "1";
  const s = await db.service.update({ where: { id }, data: { published } });
  await audit(user.id, "STATUS", "Service", id, `${s.name} : ${published ? "publiée" : "masquée"}`);
  return done(published ? "Prestation publiée." : "Prestation masquée.");
}

export async function deleteServiceAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("services");
  if (!ok) return { error };
  const id = g(f, "id");
  const s = await db.service.delete({ where: { id } });
  await audit(user.id, "DELETE", "Service", id, s.name);
  return done("Prestation supprimée.");
}
