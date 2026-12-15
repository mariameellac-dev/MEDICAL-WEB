import { telHref, type Settings } from "@/lib/settings";
import { ArrowRightIcon, MailIcon, MapPinIcon, PhoneIcon } from "@/components/icons";

/** Section « Où nous trouver » : adresse et contacts à gauche, carte Google Maps visible à droite. */
export function FindUs({ s, id = "ou-nous-trouver" }: { s: Settings; id?: string }) {
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(s.mapsEmbedQuery)}&z=16&output=embed`;
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.mapsEmbedQuery)}`;
  const emails = [s.email, s.email2].filter(Boolean);

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 bg-royal-50/60 lg:scroll-mt-36">
      <div className="container-page py-16 sm:py-20">
        <p className="eyebrow">Accès</p>
        <h2 id={`${id}-title`} className="mt-2 text-3xl sm:text-4xl">Où nous trouver</h2>

        <div className="card mt-8 grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-7">
            <div>
              <h3 className="flex items-center gap-2 text-base text-brand-700">
                <MapPinIcon size={18} /> Adresse
              </h3>
              <p className="mt-2 text-lg font-semibold leading-relaxed text-royal-900">
                {s.clinicName}
                <br />
                {s.address}
              </p>
            </div>

            <div>
              <h3 className="flex items-center gap-2 text-base text-brand-700">
                <PhoneIcon size={18} /> Contact
              </h3>
              <ul className="mt-2 space-y-1.5">
                <li>
                  <a href={telHref(s.phone)} className="inline-flex min-h-10 items-center text-lg font-bold text-royal-900 hover:text-brand-700">
                    {s.phone}
                  </a>
                </li>
                {emails.map((e) => (
                  <li key={e}>
                    <a href={`mailto:${e}`} className="inline-flex min-h-10 items-center gap-2 text-[0.92rem] font-semibold [overflow-wrap:anywhere] text-royal-800 hover:text-brand-700 sm:text-base">
                      <MailIcon size={16} className="shrink-0 text-muted" /> {e}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-auto flex flex-wrap gap-3">
              <a href={directions} target="_blank" rel="noopener noreferrer" className="btn-primary">
                <MapPinIcon size={18} /> Itinéraire
              </a>
              <a href={s.mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-outline">
                Ouvrir dans Maps <ArrowRightIcon size={16} />
              </a>
            </div>
          </div>

          <div className="relative min-h-[18rem] overflow-hidden rounded-2xl border border-line bg-royal-50 sm:min-h-[22rem]">
            <iframe
              title={`Carte : ${s.clinicName}`}
              src={src}
              className="absolute inset-0 size-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </section>
  );
}
