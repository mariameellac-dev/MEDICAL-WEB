import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { PageHero, SpecialtyAvailability, SpecialtyCover } from "@/components/site/ui";
import { getSpecialtyInfo } from "@/lib/specialty-info";
import { ArrowRightIcon, CalendarIcon, SpecialtyIcon } from "@/components/icons";
import { t } from "@/i18n";

export const generateMetadata = () => pageMetadata("/specialites");

export default async function SpecialtiesPage() {
  const specialties = await db.specialty.findMany({
    where: { published: true },
    orderBy: { order: "asc" },
    include: { doctors: { where: { active: true }, select: { id: true } } },
  });
  const info = await getSpecialtyInfo(specialties.map((x) => x.id));
  return (
    <>
      <PageHero
        eyebrow="Spécialités"
        title="Nos spécialités médicales"
        intro="Une offre de soins complète pour les enfants et les adultes, avec des médecins présents chaque jour."
        crumbs={[{ href: "/specialites", label: "Spécialités" }]}
      />
      <div className="container-page py-12">
        <ul className="grid gap-5 lg:grid-cols-2">
          {specialties.map((sp, i) => (
            <li key={sp.id} className="card flex flex-col overflow-hidden">
              <SpecialtyCover image={sp.image} icon={sp.icon} tone={i} className="aspect-[16/7]" />
              <div className="flex flex-1 flex-col p-6 sm:p-7">
              <div className="flex flex-1 items-start gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                  <SpecialtyIcon name={sp.icon} size={24} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xl">{sp.name}</h2>
                  <p className="mt-2 text-muted">{sp.summary}</p>
                  <SpecialtyAvailability {...(info.get(sp.id) ?? { hours: null, note: null })} />
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3 border-t border-line pt-5">
                <Link href={`/specialites/${sp.slug}`} className="btn-outline btn-sm">
                  Voir la fiche <ArrowRightIcon size={16} />
                </Link>
                {sp.doctors.length > 0 && (
                  <Link href={`/rendez-vous?specialite=${sp.slug}`} className="btn-primary btn-sm">
                    <CalendarIcon size={16} /> {t.cta.book}
                  </Link>
                )}
              </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
