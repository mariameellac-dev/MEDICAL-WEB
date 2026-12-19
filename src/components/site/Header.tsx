import Image from "next/image";
import Link from "next/link";
import { t } from "@/i18n";
import { getSettings, telHref, waDisplay, waHref } from "@/lib/settings";
import { PhoneIcon, WhatsAppIcon } from "@/components/icons";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

export const NAV = [
  { href: "/", label: t.nav.home },
  { href: "/specialites", label: t.nav.specialties },
  { href: "/equipe-medicale", label: t.nav.team },
  { href: "/conseils-sante", label: t.nav.advice },
  { href: "/avis", label: "Votre avis" },
  { href: "/contact", label: t.nav.contact },
];

export async function Header() {
  const s = await getSettings();
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      {/* Mobile : les trois numéros d'urgence restent visibles sur toutes les pages */}
      <div className="bg-royal-900 text-white sm:hidden">
        <div className="container-page flex min-h-8 flex-wrap items-center justify-center gap-x-2.5 py-1 text-[0.72rem] font-semibold">
          <span className="flex items-center gap-1"><PhoneIcon size={12} /> Urgences :</span>
          <a href={waHref(s.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-0.5 text-[#7ee2a8]">
            <WhatsAppIcon size={12} /> {waDisplay(s.whatsapp).replace("+225 ", "")}
          </a>
          <a href={telHref(s.emergencyPhone)}>{s.emergencyPhone.replace("+225 ", "")}</a>
          {s.phone2 && <a href={telHref(s.phone2)}>{s.phone2.replace("+225 ", "")}</a>}
        </div>
      </div>
      <div className="hidden bg-royal-900 text-white sm:block">
        <div className="container-page flex h-9 items-center justify-between text-[0.8rem]">
          <span className="flex items-center gap-2">
            <span className="inline-block size-2 rounded-full bg-sun-300" aria-hidden />
            {s.openingSummary}
          </span>
          <span className="flex items-center gap-x-3 font-semibold">
            <span className="flex items-center gap-1.5"><PhoneIcon size={14} /> {t.common.emergency} :</span>
            <a href={waHref(s.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-[#7ee2a8] hover:text-sun-300">
              <WhatsAppIcon size={14} /> {waDisplay(s.whatsapp).replace("+225 ", "")}
            </a>
            <a href={telHref(s.emergencyPhone)} className="hover:text-sun-300">{s.emergencyPhone.replace("+225 ", "")}</a>
            {s.phone2 && <a href={telHref(s.phone2)} className="hover:text-sun-300">{s.phone2.replace("+225 ", "")}</a>}
          </span>
        </div>
      </div>
      <div className="container-page flex h-20 items-center justify-between gap-4 lg:h-[5.5rem]">
        <Link href="/" className="flex shrink-0 items-center" aria-label={`${s.clinicName} – accueil`}>
          <Image src={s.logoUrl || "/images/logo.png"} unoptimized={!!s.logoUrl} alt="" width={160} height={160} priority className="size-16 shrink-0 rounded-full lg:size-[4.5rem]" />
        </Link>
        <nav aria-label="Navigation principale" className="hidden lg:block">
          <NavLinks items={NAV} />
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/rendez-vous" className="btn-primary btn-sm hidden sm:inline-flex">
            {t.cta.book}
          </Link>
          <Image
            src="/images/ministere-sante.webp"
            alt="Ministère de la Santé, de l'Hygiène Publique et de la Couverture Maladie Universelle"
            title="Ministère de la Santé, de l'Hygiène Publique et de la Couverture Maladie Universelle"
            width={160}
            height={160}
            className="size-12 shrink-0 lg:size-14"
          />
          <MobileMenu items={NAV} phone={s.phone} />
        </div>
      </div>
    </header>
  );
}
