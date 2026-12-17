import Image from "next/image";
import Link from "next/link";
import { t } from "@/i18n";
import { getSettings, telHref, waDisplay, waHref } from "@/lib/settings";
import { FacebookIcon, MailIcon, MapPinIcon, PhoneIcon, TikTokIcon, WhatsAppIcon } from "@/components/icons";
import { NAV } from "./Header";

export async function Footer() {
  const s = await getSettings();
  const socials = [
    s.facebookUrl && { href: s.facebookUrl, label: "Facebook", Icon: FacebookIcon },
    s.tiktokUrl && { href: s.tiktokUrl, label: "TikTok", Icon: TikTokIcon },
    s.mapsUrl && { href: s.mapsUrl, label: "Google Maps", Icon: MapPinIcon },
  ].filter(Boolean) as { href: string; label: string; Icon: typeof FacebookIcon }[];

  return (
    <footer className="mt-20 bg-royal-900 pb-24 text-white/85 lg:pb-0">
      <div className="h-1.5 bg-gradient-to-r from-brand-600 via-plum-500 to-royal-500" aria-hidden />
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.1fr_0.8fr_1.4fr_1fr] lg:gap-8">
        <div>
          <div className="flex items-center gap-3">
            <Image src={s.logoUrl || "/images/logo.png"} unoptimized={!!s.logoUrl} alt="" width={56} height={56} className="size-14 rounded-full bg-white p-0.5" />
            <p className="font-bold leading-tight text-white">{s.clinicName}</p>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/70">{s.tagline}</p>
          {socials.length > 0 && (
            <ul className="mt-5 flex gap-2" aria-label={t.common.followUs}>
              {socials.map(({ href, label, Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex size-10 items-center justify-center rounded-full bg-white/10 hover:bg-brand-600"
                  >
                    <Icon size={18} />
                    <span className="sr-only">{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Pied de page">
          <p className="text-sm font-bold tracking-wide text-white uppercase">Navigation</p>
          <ul className="mt-3 text-sm">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="inline-flex min-h-9 items-center hover:text-sun-300">
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/rendez-vous" className="inline-flex min-h-9 items-center font-semibold text-sun-300 hover:underline">
                {t.cta.book}
              </Link>
            </li>
          </ul>
        </nav>

        <div>
          <p className="text-sm font-bold tracking-wide text-white uppercase">Contact</p>
          <ul className="mt-3 text-sm">
            <li>
              <a href={telHref(s.phone)} className="flex min-h-9 items-center gap-2.5 py-1 hover:text-sun-300">
                <PhoneIcon size={18} className="mt-0.5 shrink-0" /> {s.phone}
              </a>
            </li>
            {s.phone2 && (
              <li>
                <a href={telHref(s.phone2)} className="flex min-h-9 items-center gap-2.5 py-1 hover:text-sun-300">
                  <PhoneIcon size={18} className="mt-0.5 shrink-0" /> {s.phone2}
                </a>
              </li>
            )}
            <li>
              <a href={waHref(s.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex min-h-9 items-center gap-2.5 py-1 hover:text-sun-300">
                <WhatsAppIcon size={18} className="mt-0.5 shrink-0" /> {waDisplay(s.whatsapp)} (WhatsApp)
              </a>
            </li>
            <li>
              <a href={`mailto:${s.email}`} className="flex min-h-9 min-w-0 items-center gap-2.5 py-1 [overflow-wrap:anywhere] hover:text-sun-300">
                <MailIcon size={18} className="mt-0.5 shrink-0" /> {s.email}
              </a>
            </li>
            {s.email2 && (
              <li>
                <a href={`mailto:${s.email2}`} className="flex min-h-9 min-w-0 items-center gap-2.5 py-1 [overflow-wrap:anywhere] hover:text-sun-300">
                  <MailIcon size={18} className="mt-0.5 shrink-0" /> {s.email2}
                </a>
              </li>
            )}
            <li className="flex min-h-9 items-start gap-2.5 py-1">
              <MapPinIcon size={18} className="mt-0.5 shrink-0" /> {s.address}
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-bold tracking-wide text-white uppercase">Urgences</p>
          <p className="mt-4 text-sm text-white/70">Médecine générale, maternité et laboratoire ouverts 24 h/24 et 7 j/7.</p>
          <div className="mt-4 flex flex-col gap-2">
            <a href={telHref(s.emergencyPhone)} className="btn bg-white text-royal-900 hover:bg-sun-100">
              <PhoneIcon size={18} /> {s.emergencyPhone}
            </a>
            {s.phone2 && (
              <a href={telHref(s.phone2)} className="btn bg-white text-royal-900 hover:bg-sun-100">
                <PhoneIcon size={18} /> {s.phone2}
              </a>
            )}
            <a href={waHref(s.whatsapp, "Bonjour, j'ai besoin d'aide.")} target="_blank" rel="noopener noreferrer" className="btn bg-[#25d366] text-white hover:bg-[#1ebe5a]">
              <WhatsAppIcon size={18} /> {waDisplay(s.whatsapp)}
            </a>
          </div>
          <div className="mt-6 flex items-center gap-3 rounded-xl bg-white p-3 text-royal-900">
            <Image src="/images/ministere-sante.webp" alt="" width={120} height={120} className="size-14 shrink-0" />
            <p className="text-xs leading-snug font-semibold">Ministère de la Santé, de l&apos;Hygiène Publique et de la Couverture Maladie Universelle</p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-3 py-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {s.clinicName}. Tous droits réservés.</p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li>
              <Link href="/mentions-legales" className="hover:text-white">
                {t.common.legal}
              </Link>
            </li>
            <li>
              <Link href="/politique-de-confidentialite" className="hover:text-white">
                {t.common.privacy}
              </Link>
            </li>
            <li>
              <Link href="/admin" className="hover:text-white" rel="nofollow">
                Espace clinique
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
