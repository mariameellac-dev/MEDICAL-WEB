import { NextResponse } from "next/server";
import { getDoctorAvailability } from "@/lib/slots";
import { getSettings } from "@/lib/settings";
import { startOfDay } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Créneaux libres d'un médecin sur 30 jours glissants. Aucune donnée patient renvoyée. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const doctorId = url.searchParams.get("medecin") ?? "";
  if (!/^[a-z0-9]{10,40}$/i.test(doctorId)) return NextResponse.json({ error: "Paramètre invalide" }, { status: 400 });
  const s = await getSettings();
  const days = Math.min(Math.max(Number(s.bookingWindowDays) || 30, 1), 90);
  const avail = await getDoctorAvailability(doctorId, startOfDay(new Date()), days);
  if (!avail) return NextResponse.json({ error: "Médecin introuvable" }, { status: 404 });
  return NextResponse.json(
    { duration: avail.doctor.consultDuration, days: avail.days },
    { headers: { "Cache-Control": "no-store" } }
  );
}
