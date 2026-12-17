import { NextResponse } from "next/server";
import { can, getCurrentUser } from "@/lib/auth";
import { getDoctorAvailability } from "@/lib/slots";
import { parseYmd, startOfDay } from "@/lib/time";

export const dynamic = "force-dynamic";

/** Créneaux libres pour le secrétariat (sans délai minimal) : ?medecin=&du=AAAA-MM-JJ&jours=N. Session requise. */
export async function GET(req: Request) {
  const u = await getCurrentUser();
  if (!u || !(can(u, "appointments") || can(u, "planning"))) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const url = new URL(req.url);
  const doctorId = url.searchParams.get("medecin") ?? "";
  if (!/^[a-z0-9]{10,40}$/i.test(doctorId)) return NextResponse.json({ error: "Paramètre invalide" }, { status: 400 });
  const from = parseYmd(url.searchParams.get("du") ?? "") ?? startOfDay(new Date());
  const days = Math.min(Math.max(Number(url.searchParams.get("jours")) || 60, 1), 120);
  const avail = await getDoctorAvailability(doctorId, from, days, { minLeadMinutes: 0 });
  if (!avail) return NextResponse.json({ error: "Médecin introuvable" }, { status: 404 });
  return NextResponse.json({ duration: avail.doctor.consultDuration, days: avail.days }, { headers: { "Cache-Control": "no-store" } });
}
