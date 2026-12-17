import { apiError, json, publicAppointment, rateLimited, readJson } from "@/lib/api";
import { loadByToken, publicCancel, publicReschedule } from "@/lib/public-booking";
import { canModify } from "@/lib/slots";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

/** GET /api/v1/rendez-vous/{token} : état du rendez-vous (lien unique reçu par le patient). */
export async function GET(req: Request, { params }: Ctx) {
  if (await rateLimited(req, "token", 60, 15)) return apiError(429, "RATE_LIMITED", "Trop de demandes.");
  const appt = await loadByToken((await params).token);
  if (!appt) return apiError(404, "NOT_FOUND", "Rendez-vous introuvable.");
  const modifiable = ["PENDING", "CONFIRMED"].includes(appt.status) && (await canModify(appt.startAt));
  return json({ data: { ...publicAppointment(appt), modifiable } });
}

/** PATCH /api/v1/rendez-vous/{token} : { "action": "annuler" } ou { "action": "reporter", "startAt": "AAAA-MM-JJTHH:MM" }. */
export async function PATCH(req: Request, { params }: Ctx) {
  if (await rateLimited(req, "token-write", 10, 15)) return apiError(429, "RATE_LIMITED", "Trop de demandes.");
  const token = (await params).token;
  const body = await readJson(req);
  if (!body) return apiError(400, "BAD_JSON", "Corps JSON attendu.");
  const r =
    body.action === "annuler"
      ? await publicCancel(token)
      : body.action === "reporter"
        ? await publicReschedule(token, String(body.startAt ?? ""))
        : null;
  if (!r) return apiError(422, "VALIDATION", "« action » doit valoir « annuler » ou « reporter ».");
  if (!r.ok) return apiError(r.status, r.code, r.error, r.fields);
  return json({ data: publicAppointment(r.data) });
}

/** DELETE /api/v1/rendez-vous/{token} : équivalent à l'annulation. */
export async function DELETE(req: Request, ctx: Ctx) {
  if (await rateLimited(req, "token-write", 10, 15)) return apiError(429, "RATE_LIMITED", "Trop de demandes.");
  const r = await publicCancel((await ctx.params).token);
  if (!r.ok) return apiError(r.status, r.code, r.error);
  return json({ data: publicAppointment(r.data) });
}
