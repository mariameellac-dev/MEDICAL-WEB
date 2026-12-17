import { db } from "@/lib/db";
import { issueFormToken } from "@/lib/antibot";
import { daysLabel } from "@/lib/time";
import { BookingWizard } from "./BookingWizard";

export type BookingSearch = { specialite?: string; medecin?: string };

/** Charge spécialités et médecins actifs, puis affiche l'assistant (page /rendez-vous et modale). */
export async function BookingPanel({ search, inModal = false }: { search: BookingSearch; inModal?: boolean }) {
  const [specialties, doctors] = await Promise.all([
    db.specialty.findMany({ orderBy: { order: "asc" }, where: { published: true, doctors: { some: { active: true } } } }),
    db.doctor.findMany({
      where: { active: true },
      orderBy: { order: "asc" },
      include: { specialties: { select: { id: true } }, schedules: { select: { weekday: true } } },
    }),
  ]);

  const preDoctor = search.medecin ? doctors.find((d) => d.slug === search.medecin) : undefined;
  const preSpecialty = search.specialite
    ? specialties.find((x) => x.slug === search.specialite)?.id
    : preDoctor?.specialties[0]?.id;

  return (
    <BookingWizard
      inModal={inModal}
      token={issueFormToken()}
      initialSpecialty={preSpecialty}
      initialDoctor={preDoctor?.id}
      specialties={specialties.map((x) => ({ id: x.id, slug: x.slug, name: x.name, icon: x.icon, summary: x.summary }))}
      doctors={doctors.map((d) => ({
        id: d.id,
        slug: d.slug,
        name: d.name,
        title: d.title,
        photo: d.photo,
        duration: d.consultDuration,
        specialtyIds: d.specialties.map((x) => x.id),
        days: daysLabel(d.schedules),
      }))}
    />
  );
}
