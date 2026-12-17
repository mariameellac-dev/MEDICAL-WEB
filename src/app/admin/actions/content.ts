"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { checkPerm } from "@/lib/auth";
import { audit } from "@/lib/audit";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

// ---------------------------------------------------------------- Horaires affichés par service (Paramètres › Horaires)
export async function saveServiceHoursAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm(["settings", "clinicSettings"]);
  if (!ok) return { error };
  const id = g(f, "id");
  if (f.get("delete") === "1" && id) {
    await db.serviceHours.delete({ where: { id } });
    await audit(user.id, "DELETE", "ServiceHours", id);
    return done("Ligne supprimée.");
  }
  const data = { service: g(f, "service"), hours: g(f, "hours"), note: g(f, "note"), order: Number(g(f, "order")) || 0 };
  if (!data.service || !data.hours) return { error: "Service et horaires obligatoires." };
  const r = id ? await db.serviceHours.update({ where: { id }, data }) : await db.serviceHours.create({ data });
  await audit(user.id, id ? "UPDATE" : "CREATE", "ServiceHours", r.id, data.service);
  return done("Horaires enregistrés.");
}

// ---------------------------------------------------------------- Référencement
export async function saveSeoAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const id = g(f, "id");
  const title = g(f, "title");
  const description = g(f, "description");
  if (!title || !description) return { error: "Titre et description obligatoires." };
  await db.pageSeo.update({ where: { id }, data: { title, description } });
  await audit(user.id, "UPDATE", "PageSeo", id, title);
  return done("Balises enregistrées.");
}
