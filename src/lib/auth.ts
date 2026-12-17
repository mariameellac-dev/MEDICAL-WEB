import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cache } from "react";
import { db } from "./db";
import { effectivePerms, isRole, type Perm, type Role } from "./permissions";

export const SESSION_COOKIE = "sms_session";
const SESSION_HOURS = 10;

export type { Role };
export type SessionUser = { id: string; name: string; email: string; role: Role; perms: Perm[]; doctorId: string | null; notifSeenAt: Date | null };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant ou trop court (32 caractères minimum)");
  return new TextEncoder().encode(s);
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

let dummyHash: string | null = null;
/** Compare toujours un hash (même factice) pour un temps de réponse constant. */
export async function verifyPassword(pw: string, hash: string | null | undefined) {
  dummyHash ??= await bcrypt.hash("dummy-password", 12);
  return bcrypt.compare(pw, hash || dummyHash);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secret());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Utilisateur courant, revérifié en base à chaque requête (compte désactivé = déconnecté). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    const u = await db.user.findUnique({ where: { id: payload.sub } });
    if (!u || !u.active) return null;
    const role: Role = isRole(u.role) ? u.role : "SECRETARY";
    return { id: u.id, name: u.name, email: u.email, role, perms: effectivePerms(role, u.permissions), doctorId: u.doctorId, notifSeenAt: u.notifSeenAt };
  } catch {
    return null;
  }
});

export async function requireUser() {
  const u = await getCurrentUser();
  if (!u) redirect("/admin/login");
  return u;
}

/** Super administrateur ou administrateur. */
export async function requireAdmin() {
  const u = await requireUser();
  if (u.role !== "SUPERADMIN" && u.role !== "ADMIN") redirect("/admin?refuse=1");
  return u;
}

/** Vrai si l'utilisateur a la permission (ou l'une des permissions d'une liste). */
export function can(u: SessionUser, p: Perm | Perm[]) {
  return (Array.isArray(p) ? p : [p]).some((x) => u.perms.includes(x));
}

/** Bloque l'accès côté serveur si la permission manque (pages et actions). Une liste = l'une d'elles suffit. */
export async function requirePerm(p: Perm | Perm[]) {
  const u = await requireUser();
  if (!can(u, p)) redirect("/admin?refuse=1");
  return u;
}

/** Pour les actions : renvoie un message d'erreur au lieu de rediriger. */
export async function checkPerm(p: Perm | Perm[]): Promise<{ ok: true; user: SessionUser; error?: undefined } | { ok: false; user?: undefined; error: string }> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, error: "Session expirée : reconnectez-vous." };
  if (!can(u, p)) return { ok: false, error: "Vous n'avez pas l'autorisation pour cette action." };
  return { ok: true, user: u };
}

// ---- Limitation des tentatives de connexion (CDC §5) ----
const WINDOW_MIN = 15;
const MAX_FAILS = 5;

export async function isLoginBlocked(key: string) {
  const since = new Date(Date.now() - WINDOW_MIN * 60_000);
  const fails = await db.loginAttempt.count({ where: { key, success: false, createdAt: { gte: since } } });
  return fails >= MAX_FAILS;
}

export async function recordLoginAttempt(key: string, success: boolean) {
  await db.loginAttempt.create({ data: { key, success } });
  if (success) {
    await db.loginAttempt.deleteMany({ where: { key, success: false } });
  }
}
