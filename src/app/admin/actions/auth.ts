"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import {
  createSession,
  destroySession,
  getCurrentUser,
  hashPassword,
  isLoginBlocked,
  recordLoginAttempt,
  requireUser,
  verifyPassword,
} from "@/lib/auth";
import { audit } from "@/lib/audit";
import type { ActionState } from "./types";

export async function loginAction(_prev: { error?: string }, form: FormData) {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "").trim(); // espaces parasites d'un copier-coller
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const key = `${email}|${ip}`;

  if (await isLoginBlocked(key)) {
    return { error: "Trop de tentatives. Réessayez dans 15 minutes." };
  }
  const user = await db.user.findUnique({ where: { email } });
  // Comparaison effectuée même si l'utilisateur n'existe pas, pour ne pas révéler les comptes existants.
  const ok = await verifyPassword(password, user?.passwordHash);
  if (!user || !user.active || !ok) {
    await recordLoginAttempt(key, false);
    await audit(user?.id ?? null, "LOGIN_FAIL", "User", user?.id ?? null, user ? (user.active ? "Mot de passe incorrect" : "Compte désactivé") : "Compte inconnu");
    return { error: "Email ou mot de passe incorrect." };
  }
  // Espaces séparés : la secrétaire se connecte par l'espace secrétariat, les autres comptes par l'administration.
  const secretary = user.role === "SECRETARY";
  if (form.get("space") === "secretariat" && !secretary) {
    return { error: "Ce compte n'est pas un compte secrétariat. Utilisez la connexion administration." };
  }
  if (form.get("space") !== "secretariat" && secretary) {
    return { error: "Compte secrétariat : connectez-vous depuis l'espace secrétariat (lien en bas de page)." };
  }
  await recordLoginAttempt(key, true);
  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await audit(user.id, "LOGIN", "User", user.id);
  await createSession(user.id);
  redirect(secretary ? "/admin/secretariat" : "/admin");
}

export async function logoutAction() {
  const u = await getCurrentUser();
  if (u) await audit(u.id, "LOGOUT", "User", u.id);
  await destroySession();
  redirect(u?.role === "SECRETARY" ? "/admin/login/secretariat" : "/admin/login");
}

export async function changeOwnPasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const me = await requireUser();
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const u = await db.user.findUnique({ where: { id: me.id } });
  if (!u || !(await verifyPassword(current, u.passwordHash))) return { error: "Mot de passe actuel incorrect." };
  if (next.length < 10) return { error: "Le nouveau mot de passe doit contenir au moins 10 caractères." };
  if (next !== confirm) return { error: "Les deux mots de passe ne correspondent pas." };
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(next) } });
  await audit(me.id, "UPDATE", "User", me.id, "Changement de mot de passe");
  return { ok: "Mot de passe modifié." };
}
