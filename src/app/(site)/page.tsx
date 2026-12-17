import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings, telHref, waDisplay, waHref } from "@/lib/settings";
import { clinicJsonLd, pageMetadata } from "@/lib/seo";
import { formatDayMonth } from "@/lib/time";
import { JsonLd } from "@/components/JsonLd";
import { SectionHeading, SpecialtyAvailability, SpecialtyCover } from "@/components/site/ui";
import { getSpecialtyInfo } from "@/lib/specialty-info";
import { HeroSlideshow } from "@/components/site/HeroSlideshow";
import { FindUs } from "@/components/site/FindUs";
import { ArrowRightIcon, CalendarIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { t } from "@/i18n";

export const generateMetadata = () => pageMetadata("/");

export default async function HomePage() {
  const [s, specialties, articles] = await Promise.all([
    getSettings(),
    db.specialty.findMany({ where: { published: true }, orderBy: { order: "asc" } }),
    db.article.findMany({ where: { published: true, publishedAt: { lte: new Date() } }, orderBy: { publishedAt: "desc" }, take: 3 }),
  ]);
  const featured = specialties.filter((x) => x.featured);
  const info = await getSpecialtyInfo(featured.map((x) => x.id));

  return (
    <>
      <JsonLd data={clinicJsonLd(s, specialties)} />

      {/* HERO */}
      <section className="relative isolate overflow-hidden text-white">
        <HeroSlideshow />
        <div className="container-page flex flex-col items-center justify-center py-16 text-center sm:min-h-[26rem] sm:py-20 lg:min-h-[32rem] lg:py-24">
          <div className="hero-text mx-auto flex max-w-4xl flex-col items-center [text-shadow:0_2px_14px_rgb(0_0_0/0.55)]">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur-sm">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-sun-300 opacity-70 motion-reduce:hidden" />
                <span className="relative inline-flex size-2 rounded-full bg-sun-300" />
              </span>
              Ouvert 24 h/24 – 7 j/7
            </p>
            <h1 className="mt-5 text-[2.1rem] leading-[1.1] text-white drop-shadow-[0_2px_12px_rgb(0_0_0/0.25)] sm:text-5xl lg:text-[3.6rem]">
              Votre clinique de proximité <span className="text-brand-300">à Songon</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-white/85">{s.intro}</p>
            <div className="mt-8 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
              <Link href="/rendez-vous" className="btn-primary px-7 text-base">
                <CalendarIcon size={20} /> {t.cta.book}
              </Link>
              <a href={telHref(s.phone)} className="btn border border-white/40 bg-white/10 px-7 text-base text-white backdrop-blur-sm hover:bg-white/20">
                <PhoneIcon size={18} /> {s.phone}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* URGENCE */}
      <section className="bg-brand-600 text-white">
        <div className="container-page flex flex-col items-start gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-semibold">
            Urgence médicale ? Médecine générale, maternité et laboratoire vous reçoivent à toute heure, même sans rendez-vous.
          </p>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
            <a href={telHref(s.emergencyPhone)} className="btn shrink-0 bg-white text-brand-700 hover:bg-brand-50">
              <PhoneIcon size={18} /> {s.emergencyPhone}
            </a>
            {s.phone2 && (
              <a href={telHref(s.phone2)} className="btn shrink-0 bg-white text-brand-700 hover:bg-brand-50">
                <PhoneIcon size={18} /> {s.phone2}
              </a>
            )}
            <a href={waHref(s.whatsapp, "Bonjour, j'ai besoin d'aide.")} target="_blank" rel="noopener noreferrer" className="btn shrink-0 bg-[#25d366] text-white hover:bg-[#1ebe5a]">
              <WhatsAppIcon size={18} /> {waDisplay(s.whatsapp)}
            </a>
          </div>
        </div>
      </section>

      {/* SPÉCIALITÉS – avec horaires et disponibilités */}
      <section id="nos-specialites" className="container-page scroll-mt-28 py-16 sm:py-20 lg:scroll-mt-36">
        <SectionHeading
          eyebrow="Nos spécialités"
          title="Des médecins pour toute la famille"
          intro="Les horaires de chaque service. La médecine générale vous reçoit jour et nuit, les spécialistes sur des jours fixes."
          action={
            <Link href="/specialites" className="btn-ghost shrink-0">
              {t.cta.seeAll} <ArrowRightIcon size={18} />
            </Link>
          }
        />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((sp, i) => (
            <li key={sp.id}>
              <Link
                href={`/specialites/${sp.slug}`}
                className="group card flex h-full flex-col overflow-hidden transition-shadow hover:shadow-lift"
              >
                <div className="overflow-hidden">
                  <SpecialtyCover image={sp.image} icon={sp.icon} tone={i} className="aspect-[16/10] transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="flex flex-1 flex-col p-6">
                <h3 className="text-lg">{sp.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{sp.summary}</p>
                <div className="flex-1">
                  <SpecialtyAvailability {...(info.get(sp.id) ?? { hours: null, note: null })} />
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700">
                  En savoir plus <ArrowRightIcon size={16} className="transition-transform group-hover:translate-x-0.5" />
                </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ÉTAPES RDV */}
      <section className="bg-royal-900 text-white">
        <div className="container-page grid gap-10 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow text-sun-300">Rendez-vous en ligne</p>
            <h2 className="mt-2 text-3xl text-white">Réservez en 3 étapes, sans attendre au téléphone</h2>
            <p className="mt-4 text-white/75">
              Choisissez votre consultation, un créneau libre sur les 30 prochains jours, et recevez la confirmation sur WhatsApp.
            </p>
            <Link href="/rendez-vous" className="btn mt-7 bg-white text-royal-900 hover:bg-sun-100">
              <CalendarIcon size={20} /> {t.cta.book}
            </Link>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3">
            {[
              ["Choisissez", "la spécialité ou le médecin"],
              ["Réservez", "un créneau libre dans le calendrier"],
              ["Recevez", "la confirmation et un rappel la veille"],
            ].map(([a, b], i) => (
              <li key={a} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <span className="flex size-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold">{i + 1}</span>
                <p className="mt-4 font-bold text-white">{a}</p>
                <p className="mt-1 text-sm text-white/70">{b}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* OÙ NOUS TROUVER */}
      <FindUs s={s} />

      {/* CONSEILS */}
      {articles.length > 0 && (
        <section className="bg-brand-50/60">
          <div className="container-page py-16 sm:py-20">
            <SectionHeading
              eyebrow="Conseils santé"
              title="Prévenir, c'est déjà soigner"
              action={
                <Link href="/conseils-sante" className="btn-ghost shrink-0">
                  {t.cta.seeAll} <ArrowRightIcon size={18} />
                </Link>
              }
            />
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((a) => (
                <li key={a.id}>
                  <Link href={`/conseils-sante/${a.slug}`} className="group card flex h-full flex-col overflow-hidden hover:shadow-lift">
                    {a.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.image} alt="" loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" />
                    ) : (
                      <div className="aspect-[16/9] w-full bg-gradient-to-br from-brand-100 via-white to-royal-100" aria-hidden />
                    )}
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-xs text-muted">{formatDayMonth(a.publishedAt)}</p>
                      <h3 className="mt-2 text-lg group-hover:text-brand-700">{a.title}</h3>
                      <p className="mt-2 text-sm text-muted">{a.excerpt}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
