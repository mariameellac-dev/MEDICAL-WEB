"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { checkPerm } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { normalizeCiPhone } from "@/lib/phone";
import { createPatient } from "@/lib/slots";
import type { ActionState } from "./types";

const schema = z.object({
  id: z.string().optional(),
  lastName: z.string().trim().min(2, "Nom obligatoire.").max(80),
  firstName: z.string().trim().min(2, "Prénom obligatoire.").max(80),
  birthDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de naissance invalide.")]).optional(),
  sex: z.enum(["", "F", "M"]).optional(),
  phone: z.string().trim().min(8, "Téléphone obligatoire."),
  email: z.union([z.literal(""), z.string().trim().email("Email invalide.")]).optional(),
  address: z.string().trim().max(200).optional(),
  emergencyContact: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
});

/** Création / modification d'une fiche patient (administrative uniquement). */
export async function savePatientAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("patients");
  if (!ok) return { error };
  const parsed = schema.safeParse(Object.fromEntries(f));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const phone = normalizeCiPhone(d.phone);
  if (!phone) return { error: "Téléphone invalide (10 chiffres, ex. 07 58 30 87 81)." };
  if (d.birthDate && new Date(d.birthDate) > new Date()) return { error: "La date de naissance est dans le futur." };
  const data = {
    lastName: d.lastName.toUpperCase(),
    firstName: d.firstName,
    birthDate: d.birthDate ? new Date(`${d.birthDate}T00:00:00.000Z`) : null,
    sex: d.sex || null,
    phone,
    email: d.email || null,
    address: d.address || null,
    emergencyContact: d.emergencyContact || null,
    notes: d.notes ?? "",
  };
  if (d.id) {
    await db.patient.update({ where: { id: d.id }, data });
    await audit(user.id, "UPDATE", "Patient", d.id, "Fiche modifiée");
  } else {
    const dup = await db.patient.findFirst({ where: { phone, lastName: { equals: data.lastName, mode: "insensitive" }, firstName: { equals: data.firstName, mode: "insensitive" } } });
    if (dup) return { error: `Ce patient existe déjà (${dup.code}).` };
    const p = await createPatient(data);
    await audit(user.id, "CREATE", "Patient", p.id, p.code);
  }
  revalidatePath("/admin", "layout");
  return { ok: d.id ? "Fiche patient enregistrée." : "Patient ajouté." };
}

export async function setPatientStatusAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("patients");
  if (!ok) return { error };
  const id = String(f.get("id") ?? "");
  const status = f.get("status") === "INACTIVE" ? "INACTIVE" : "ACTIVE";
  await db.patient.update({ where: { id }, data: { status } });
  await audit(user.id, "STATUS", "Patient", id, status === "ACTIVE" ? "Réactivé" : "Désactivé");
  revalidatePath("/admin", "layout");
  return { ok: status === "ACTIVE" ? "Fiche réactivée." : "Fiche désactivée." };
}
