import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { pageMetadata, physicianJsonLd } from "@/lib/seo";
import { daysLabel, WEEKDAYS } from "@/lib/time";
import { JsonLd } from "@/components/JsonLd";
import { DoctorAvatar, PageHero } from "@/components/site/ui";
import { CalendarIcon, ClockIcon } from "@/components/icons";
import { t } from "@/i18n";

export const generateMetadata = () => pageMetadata("/equipe-medicale");

export default async function TeamPage() {
  const [s, doctors] = await Promise.all([
    getSettings(),
    db.doctor.findMany({
      where: { active: true },
      orderBy: { order: "asc" },
      include: { specialties: true, schedules: true },
    }),
  ]);

  return (
    <>
      {doctors.map((d) => (
        <JsonLd key={d.id} data={physicianJsonLd(d, s)} />
      ))}
      <PageHero
        eyebrow="Équipe médicale"
        title="Nos médecins"
        intro="Une équipe disponible et à l'écoute. Retrouvez les jours de consultation de chaque médecin et réservez directement."
        crumbs={[{ href: "/equipe-medicale", label: "Équipe médicale" }]}
      />
      <div className="container-page py-12">
        <ul className="grid gap-5 lg:grid-cols-2">
          {doctors.map((d) => {
            const byDay = new Map<number, string[]>();
            for (const sc of [...d.schedules].sort((a, b) => a.startTime.localeCompare(b.startTime))) {
              byDay.set(sc.weekday, [...(byDay.get(sc.weekday) ?? []), `${sc.startTime}–${sc.endTime}`]);
            }
            const order = [1, 2, 3, 4, 5, 6, 0].filter((x) => byDay.has(x));
            return (
              <li key={d.id} id={d.slug} className="card flex min-w-0 scroll-mt-28 flex-col p-5 sm:p-6">
                <div className="flex items-start gap-4 sm:gap-5">
                  <DoctorAvatar name={d.name} photo={d.photo} size={80} />
                  <div className="min-w-0">
                    <h2 className="text-xl">{`${d.title} ${d.name}`.trim()}</h2>
                    <p className="mt-1 flex flex-wrap gap-1.5">
                      {d.specialties.map((sp) => (
                        <Link key={sp.id} href={`/specialites/${sp.slug}`} className="badge bg-brand-50 text-brand-700 hover:bg-brand-100">
                          {sp.name}
                        </Link>
                      ))}
                    </p>
                    <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-royal-700">
                      <ClockIcon size={16} /> {daysLabel(d.schedules)}
                    </p>
                  </div>
                </div>
                {d.bio && <p className="mt-4 text-sm leading-relaxed text-muted">{d.bio}</p>}
                {order.length > 0 && (
                  <details className="mt-4 rounded-xl bg-royal-50/60 px-4 py-3 text-sm">
                    <summary className="flex min-h-10 cursor-pointer items-center font-semibold text-royal-700">{t.common.consultationDays}</summary>
                    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
                      {order.map((wd) => (
                        <div key={wd} className="contents">
                          <dt className="text-muted">{WEEKDAYS[wd]}</dt>
                          <dd className="font-medium">{byDay.get(wd)!.join(", ")}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
                <Link href={`/rendez-vous?medecin=${d.slug}`} className="btn-primary mt-5 w-full sm:w-auto sm:self-start">
                  <CalendarIcon size={18} /> {t.cta.bookWith}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
