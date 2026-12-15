import "server-only";
import { db } from "@/lib/db";

export type SpecialtyInfo = {
  /** Horaires saisis dans le back-office (Contenus › Horaires), ex. « Jeudi : 08 h – 12 h » */
  hours: string | null;
  note: string | null;
};

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

const NB = " ";
/** Espaces insécables dans les heures (« 08 h – 12 h » ne se coupe pas). */
const keepTogether = (x: string) => x.replace(/(\d) h(?: (\d{2}))?/g, (_, a, b) => `${a}${NB}h${b ? NB + b : ""}`);

/** Horaires de chaque spécialité (cartes de l'accueil et de la page Spécialités). */
export async function getSpecialtyInfo(specialtyIds: string[]): Promise<Map<string, SpecialtyInfo>> {
  const [specialties, hours] = await Promise.all([
    db.specialty.findMany({ where: { id: { in: specialtyIds } }, select: { id: true, name: true } }),
    db.serviceHours.findMany({ orderBy: { order: "asc" } }),
  ]);
  const out = new Map<string, SpecialtyInfo>();
  for (const sp of specialties) {
    const h = hours.find((x) => norm(x.service).includes(norm(sp.name)) || norm(sp.name).includes(norm(x.service)));
    out.set(sp.id, { hours: h ? keepTogether(h.hours) : null, note: h?.note || null });
  }
  return out;
}
