import { apiError, json } from "@/lib/api";
import { getSettings } from "@/lib/settings";
import { getDoctorAvailability } from "@/lib/slots";
import { addDays, parseYmd, startOfDay } from "@/lib/time";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/disponibilites?medecin=ID&du=AAAA-MM-JJ&jours=N
 * Créneaux libres réservables en ligne (horaires, pauses, congés, fermetures et rendez-vous déjà pris exclus ;
 * délai minimum et fenêtre de réservation des Paramètres appliqués).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const doctorId = url.searchParams.get("medecin") ?? "";
  if (!/^[a-z0-9]{10,40}$/i.test(doctorId)) return apiError(400, "VALIDATION", "Paramètre « medecin » invalide.");
  const s = await getSettings();
  const today = startOfDay(new Date());
  const maxEnd = addDays(today, Number(s.bookingWindowDays) + 1);
  const from = parseYmd(url.searchParams.get("du") ?? "") ?? today;
  if (from < today || from >= maxEnd) return json({ data: { doctorId, duration: null, days: {} } });
  const wanted = Math.min(Math.max(Number(url.searchParams.get("jours")) || 14, 1), 60);
  const days = Math.max(1, Math.min(wanted, Math.round((maxEnd.getTime() - from.getTime()) / 86_400_000)));
  const avail = await getDoctorAvailability(doctorId, from, days);
  if (!avail) return apiError(404, "NOT_FOUND", "Médecin introuvable ou inactif.");
  return json({ data: { doctorId, duration: avail.doctor.consultDuration, timezone: "Africa/Abidjan", days: avail.days } });
}
