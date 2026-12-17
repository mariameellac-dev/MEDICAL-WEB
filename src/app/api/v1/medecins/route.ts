import { db } from "@/lib/db";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** GET /api/v1/medecins?specialite=ID : médecins actifs (informations publiques uniquement). */
export async function GET(req: Request) {
  const specialite = new URL(req.url).searchParams.get("specialite");
  const list = await db.doctor.findMany({
    where: { active: true, ...(specialite ? { specialties: { some: { id: specialite, published: true } } } : {}) },
    orderBy: { order: "asc" },
    select: {
      id: true, slug: true, title: true, name: true, photo: true, bio: true, consultDuration: true,
      specialties: { where: { published: true }, select: { id: true, name: true } },
      schedules: { select: { weekday: true, startTime: true, endTime: true }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] },
    },
  });
  return json({ data: list });
}
