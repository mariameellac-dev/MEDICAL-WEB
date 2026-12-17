import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { DoctorAvatar, PageHero } from "@/components/site/ui";
import { CalendarIcon, CheckIcon } from "@/components/icons";
import { daysLabel } from "@/lib/time";
import { t } from "@/i18n";

type Props = { params: Promise<{ slug: string }> };

const load = (slug: string) =>
  db.specialty.findUnique({
    where: { slug, published: true },
    include: {
      doctors: { where: { active: true }, orderBy: { order: "asc" }, include: { schedules: true } },
    },
  });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const sp = await load((await params).slug);
  if (!sp) return {};
  const title = sp.metaTitle || `${sp.name} à Songon – consultation et rendez-vous`;
  return {
    title: { absolute: `${title} | Société Médicale de Songon` },
    description: sp.metaDescription || sp.summary,
    alternates: { canonical: `/specialites/${sp.slug}` },
  };
}

export default async function SpecialtyPage({ params }: Props) {
  const sp = await load((await params).slug);
  if (!sp) notFound();
  const exams = sp.exams.split("\n").map((x) => x.trim()).filter(Boolean);

  return (
    <>
      <PageHero
        eyebrow="Spécialité"
        title={sp.name}
        intro={sp.summary}
        crumbs={[
          { href: "/specialites", label: "Spécialités" },
          { href: `/specialites/${sp.slug}`, label: sp.name },
        ]}
      >
        {sp.doctors.length > 0 && (
          <Link href={`/rendez-vous?specialite=${sp.slug}`} className="btn-primary mt-7">
            <CalendarIcon size={18} /> {t.cta.book} en {sp.name.toLowerCase()}
          </Link>
        )}
      </PageHero>

      <div className="container-page grid gap-10 py-12 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-2xl">Présentation</h2>
          <p className="mt-4 text-lg leading-relaxed whitespace-pre-line text-ink/90">{sp.description}</p>

          {exams.length > 0 && (
            <>
              <h2 className="mt-10 text-2xl">{t.common.exams}</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {exams.map((e) => (
                  <li key={e} className="flex items-start gap-3 rounded-xl bg-brand-50/70 p-3.5">
                    <CheckIcon size={18} className="mt-0.5 shrink-0 text-brand-600" />
                    <span>{e}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <aside>
          <h2 className="text-2xl">{t.common.doctors}</h2>
          {sp.doctors.length === 0 ? (
            <p className="mt-4 text-muted">Les médecins de ce service seront bientôt présentés.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {sp.doctors.map((d) => (
                <li key={d.id} className="card p-5">
                  <div className="flex items-center gap-4">
                    <DoctorAvatar name={d.name} photo={d.photo} size={64} />
                    <div>
                      <p className="font-bold text-royal-900">{`${d.title} ${d.name}`.trim()}</p>
                      <p className="text-sm text-muted">{daysLabel(d.schedules)}</p>
                    </div>
                  </div>
                  <Link href={`/rendez-vous?medecin=${d.slug}`} className="btn-primary btn-sm mt-4 w-full">
                    <CalendarIcon size={16} /> {t.cta.bookWith}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
