import { db } from "@/lib/db";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** GET /api/v1/specialites : spécialités publiées ayant au moins un médecin actif. */
export async function GET() {
  const list = await db.specialty.findMany({
    where: { published: true, doctors: { some: { active: true } } },
    orderBy: { order: "asc" },
    select: { id: true, slug: true, name: true, summary: true, image: true, doctors: { where: { active: true }, select: { id: true } } },
  });
  return json({ data: list.map(({ doctors, ...s }) => ({ ...s, doctorIds: doctors.map((d) => d.id) })) });
}
