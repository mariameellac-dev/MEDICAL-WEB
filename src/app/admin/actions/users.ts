"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { checkPerm, hashPassword } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { PERMISSIONS, ROLES, ROLE_FORBIDDEN, ROLE_PERMS, isRole, type Perm } from "@/lib/permissions";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function activeSuperadmins(exceptId?: string) {
  return db.user.count({ where: { role: "SUPERADMIN", active: true, ...(exceptId ? { id: { not: exceptId } } : {}) } });
}

export async function saveUserAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user: me, error } = await checkPerm("users");
  if (!ok) return { error };
  const id = g(f, "id");
  const email = g(f, "email").toLowerCase();
  // Nom facultatif : à défaut, déduit de l'email (ex. « jean.kouassi@… » → « Jean Kouassi »).
  const name =
    g(f, "name") ||
    email.split("@")[0].replace(/[._-]+/g, " ").trim().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  const role = g(f, "role");
  const password = String(f.get("password") ?? "");
  const active = id ? f.get("active") === "on" : true;
  if (name.length < 2) return { error: "Le nom est obligatoire." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Adresse email invalide." };
  if (!isRole(role)) return { error: "Rôle invalide." };
  if (!id && password.length < 10) return { error: "Mot de passe initial : 10 caractères minimum." };
  if (role === "SUPERADMIN" && me.role !== "SUPERADMIN" && id !== me.id) return { error: "Seul un super administrateur peut attribuer ce rôle." };
  const doctorId = role === "DOCTOR" ? g(f, "doctorId") || null : null;
  if (role === "DOCTOR" && !doctorId) return { error: "Associez le compte Médecin à sa fiche médecin." };

  // Permissions personnalisées : enregistrées seulement si elles diffèrent du rôle.
  const custom = f.get("customPerms") === "on" && role !== "SUPERADMIN";
  const perms = custom ? (f.getAll("perms").map(String).filter((p) => p in PERMISSIONS && !ROLE_FORBIDDEN[role].includes(p as Perm)) as Perm[]) : [];
  if (custom && perms.length === 0) return { error: "Cochez au moins une permission." };
  const sameAsRole = custom && perms.length === ROLE_PERMS[role].length && perms.every((p) => ROLE_PERMS[role].includes(p));
  const before = id ? await db.user.findUnique({ where: { id } }) : null;
  // Sans case « Personnaliser » dans le formulaire, on garde les droits existants si le rôle ne change pas.
  const permissions = f.has("customPerms") ? (custom && !sameAsRole ? perms.join(",") : "") : before && before.role === role ? before.permissions : "";
  if (id && !before) return { error: "Utilisateur introuvable." };
  if (before?.role === "SUPERADMIN" && me.role !== "SUPERADMIN") return { error: "Seul un super administrateur peut modifier ce compte." };
  if (before?.role === "SUPERADMIN" && (role !== "SUPERADMIN" || !active) && (await activeSuperadmins(id)) === 0) {
    return { error: "Il doit rester au moins un super administrateur actif." };
  }

  // Son propre compte : nom et email seulement (pas de perte de droits par erreur).
  const self = before?.id === me.id;
  try {
    if (before && self) {
      await db.user.update({ where: { id }, data: { name, email } });
      await audit(me.id, "UPDATE", "User", id, name);
    } else if (before) {
      await db.user.update({ where: { id }, data: { name, email, role, permissions, doctorId, active } });
      await audit(me.id, "UPDATE", "User", id, `${name}${active ? "" : " (désactivé)"}`);
      if (before.role !== role || before.permissions !== permissions || before.doctorId !== doctorId) {
        await audit(me.id, "PERMISSIONS", "User", id, `${ROLES[role]}${permissions ? ` – droits personnalisés : ${permissions}` : ""}`);
      }
    } else {
      const u = await db.user.create({ data: { name, email, role, permissions, doctorId, active: true, passwordHash: await hashPassword(password) } });
      await audit(me.id, "CREATE", "User", u.id, `${name} – ${ROLES[role]}`);
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Un compte existe déjà avec cet email." };
    return { error: (e as Error).message };
  }
  revalidatePath("/admin", "layout");
  return { ok: id ? "Utilisateur mis à jour." : "Compte créé. Communiquez le mot de passe initial en main propre." };
}

export async function setUserActiveAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user: me, error } = await checkPerm("users");
  if (!ok) return { error };
  const id = g(f, "id");
  const active = f.get("active") === "1";
  if (id === me.id) return { error: "Vous ne pouvez pas désactiver votre propre compte." };
  const u = await db.user.findUnique({ where: { id } });
  if (!u) return { error: "Utilisateur introuvable." };
  if (u.role === "SUPERADMIN" && me.role !== "SUPERADMIN") return { error: "Seul un super administrateur peut modifier ce compte." };
  if (!active && u.role === "SUPERADMIN" && (await activeSuperadmins(id)) === 0) return { error: "Il doit rester au moins un super administrateur actif." };
  await db.user.update({ where: { id }, data: { active } });
  await audit(me.id, "STATUS", "User", id, `${u.name} : ${active ? "réactivé" : "désactivé"}`);
  revalidatePath("/admin/utilisateurs");
  return { ok: active ? "Compte réactivé." : "Compte désactivé : l'accès est coupé immédiatement." };
}

export async function resetUserPasswordAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user: me, error } = await checkPerm("users");
  if (!ok) return { error };
  const id = g(f, "id");
  const password = String(f.get("password") ?? "");
  if (password.length < 10) return { error: "Nouveau mot de passe : 10 caractères minimum." };
  if (password !== String(f.get("password2") ?? "")) return { error: "Les deux mots de passe ne correspondent pas." };
  const u = await db.user.findUnique({ where: { id } });
  if (!u) return { error: "Utilisateur introuvable." };
  if (u.role === "SUPERADMIN" && me.role !== "SUPERADMIN") return { error: "Seul un super administrateur peut modifier ce compte." };
  await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(password) } });
  await audit(me.id, "UPDATE", "User", id, `${u.name} – mot de passe réinitialisé`);
  return { ok: "Mot de passe réinitialisé. Communiquez-le en main propre ; l'utilisateur pourra le changer dans « Mon compte »." };
}
