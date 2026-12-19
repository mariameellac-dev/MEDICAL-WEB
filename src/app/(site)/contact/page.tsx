import { getSettings, telHref, waDisplay, waHref } from "@/lib/settings";
import { pageMetadata } from "@/lib/seo";
import { issueFormToken } from "@/lib/antibot";
import { PageHero } from "@/components/site/ui";
import { FacebookIcon, MailIcon, MapPinIcon, PhoneIcon, TikTokIcon, WhatsAppIcon } from "@/components/icons";
import { ContactForm } from "./ContactForm";
import { FindUs } from "@/components/site/FindUs";

export const generateMetadata = () => pageMetadata("/contact");

export default async function ContactPage() {
  const s = await getSettings();
  const items = [
    { href: waHref(s.whatsapp, "Bonjour, je souhaite un renseignement."), label: "WhatsApp", value: waDisplay(s.whatsapp), Icon: WhatsAppIcon, cls: "bg-green-100 text-green-700", external: true },
    { href: telHref(s.phone), label: "Téléphone", value: s.phone, Icon: PhoneIcon, cls: "bg-royal-100 text-royal-700" },
    ...(s.phone2 ? [{ href: telHref(s.phone2), label: "Téléphone 2", value: s.phone2, Icon: PhoneIcon, cls: "bg-royal-100 text-royal-700" }] : []),
    { href: `mailto:${s.email}`, label: "Email", value: s.email, Icon: MailIcon, cls: "bg-brand-100 text-brand-700" },
    ...(s.email2 ? [{ href: `mailto:${s.email2}`, label: "Email équipe médicale", value: s.email2, Icon: MailIcon, cls: "bg-brand-100 text-brand-700" }] : []),
    { href: s.mapsUrl, label: "Adresse", value: s.address, Icon: MapPinIcon, cls: "bg-sun-100 text-[#8a6a00]", external: true },
  ];

  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Nous contacter"
        intro="Une question, une information ? Appelez-nous, écrivez-nous sur WhatsApp ou laissez un message."
        crumbs={[{ href: "/contact", label: "Contact" }]}
      />
      <div className="container-page grid gap-10 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section aria-labelledby="h-coord" className="min-w-0">
          <h2 id="h-coord" className="text-2xl">{s.clinicName}</h2>
          <ul className="mt-5 space-y-3">
            {items.map(({ href, label, value, Icon, cls, external }) => (
              <li key={label}>
                <a
                  href={href}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="card flex min-w-0 items-center gap-4 p-4 hover:shadow-lift"
                >
                  <span className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${cls}`}>
                    <Icon size={20} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs text-muted">{label}</span>
                    <span className="block font-semibold [overflow-wrap:anywhere] text-royal-900">{value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          {(s.facebookUrl || s.tiktokUrl) && (
            <div className="mt-6 flex gap-3">
              {s.facebookUrl && (
                <a href={s.facebookUrl} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                  <FacebookIcon size={16} /> Facebook
                </a>
              )}
              {s.tiktokUrl && (
                <a href={s.tiktokUrl} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                  <TikTokIcon size={16} /> TikTok
                </a>
              )}
            </div>
          )}
        </section>
        <section aria-labelledby="h-form" className="min-w-0">
          <h2 id="h-form" className="mb-5 text-2xl">Envoyer un message</h2>
          <ContactForm token={issueFormToken()} />
        </section>
      </div>
      <FindUs s={s} />
    </>
  );
}
