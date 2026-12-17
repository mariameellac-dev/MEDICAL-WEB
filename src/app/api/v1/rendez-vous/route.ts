import { apiError, json, publicAppointment, rateLimited, readJson } from "@/lib/api";
import { checkAntiBot } from "@/lib/antibot";
import { publicBook } from "@/lib/public-booking";

export const dynamic = "force-dynamic";

/**
 * POST /api/v1/rendez-vous : réservation en ligne.
 * Corps JSON : doctorId, specialtyId?, serviceId?, startAt (AAAA-MM-JJTHH:MM, heure d'Abidjan), lastName, firstName,
 * phone, email?, reason?, consent: true, formToken (GET /api/v1/jeton), website: "" (pot de miel).
 * 201 : rendez-vous créé (status CONFIRMED, ou PENDING si confirmation manuelle) ; 409 : créneau déjà pris.
 */
export async function POST(req: Request) {
  if (await rateLimited(req, "book", 10, 15)) return apiError(429, "RATE_LIMITED", "Trop de demandes, réessayez dans quelques minutes.");
  const body = await readJson(req);
  if (!body) return apiError(400, "BAD_JSON", "Corps JSON attendu.");
  const fd = new FormData();
  fd.set("website", String(body.website ?? ""));
  fd.set("formToken", String(body.formToken ?? ""));
  if (body["cf-turnstile-response"]) fd.set("cf-turnstile-response", String(body["cf-turnstile-response"]));
  const bot = await checkAntiBot(fd);
  if (bot) return apiError(400, "ANTIBOT", bot);

  const r = await publicBook(body);
  if (!r.ok) return apiError(r.status, r.code, r.error, r.fields);
  return json({ data: publicAppointment(r.data) }, 201, { Location: `/api/v1/rendez-vous/${r.data.cancelToken}` });
}
