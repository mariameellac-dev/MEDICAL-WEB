import { db } from "@/lib/db";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** GET /api/v1/services?specialite=ID : prestations publiées (durée, tarif indicatif en FCFA). */
export async function GET(req: Request) {
  const specialite = new URL(req.url).searchParams.get("specialite");
  const list = await db.service.findMany({
    where: { published: true, ...(specialite ? { specialtyId: specialite } : {}) },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, slug: true, name: true, description: true, duration: true, price: true, specialtyId: true, doctors: { where: { active: true }, select: { id: true } } },
  });
  return json({ data: list.map(({ doctors, ...s }) => ({ ...s, doctorIds: doctors.map((d) => d.id) })) });
}
