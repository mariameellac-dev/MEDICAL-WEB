import "server-only";
import { db } from "./db";
import { getCurrentUser, can, type SessionUser } from "./auth";
import type { Perm } from "./permissions";

/** Réponses JSON homogènes de l'API REST /api/v1. Erreur : { error: { code, message, fields? } } */
export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function apiError(status: number, code: string, message: string, fields?: Record<string, string>) {
  return json({ error: { code, message, ...(fields ? { fields } : {}) } }, status);
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
}

/** Limite simple par IP (table LoginAttempt, clé préfixée « api: »). */
export async function rateLimited(req: Request, bucket: string, max: number, windowMin: number) {
  const key = `api:${bucket}:${clientIp(req)}`;
  const since = new Date(Date.now() - windowMin * 60_000);
  const n = await db.loginAttempt.count({ where: { key, createdAt: { gte: since } } });
  if (n >= max) return true;
  await db.loginAttempt.create({ data: { key, success: false } });
  return false;
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = await req.json();
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Endpoints d'administration : session du back-office + permission. */
export async function requireApiPerm(p: Perm): Promise<{ user: SessionUser; res?: undefined } | { user?: undefined; res: Response }> {
  const user = await getCurrentUser();
  if (!user) return { res: apiError(401, "UNAUTHENTICATED", "Connexion au back-office requise.") };
  if (!can(user, p)) return { res: apiError(403, "FORBIDDEN", "Permission insuffisante.") };
  return { user };
}

/** Représentation publique d'un rendez-vous (jamais de données d'autres patients). */
export function publicAppointment(a: { cancelToken: string; startAt: Date; endAt: Date; status: string; doctor: { name: string; title: string }; specialty?: { name: string } | null }) {
  return {
    token: a.cancelToken,
    startAt: a.startAt.toISOString(),
    endAt: a.endAt.toISOString(),
    status: a.status,
    doctor: `${a.doctor.title} ${a.doctor.name}`.trim(),
    specialty: a.specialty?.name ?? null,
  };
}
