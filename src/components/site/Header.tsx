import Image from "next/image";
import Link from "next/link";
import { t } from "@/i18n";
import { getSettings, telHref } from "@/lib/settings";
import { PhoneIcon } from "@/components/icons";
import { MobileMenu } from "./MobileMenu";
import { NavLinks } from "./NavLinks";

export const NAV = [
  { href: "/", label: t.nav.home },
  { href: "/specialites", label: t.nav.specialties },
  { href: "/equipe-medicale", label: t.nav.team },
  { href: "/conseils-sante", label: t.nav.advice },
  { href: "/contact", label: t.nav.contact },
];

export async function Header() {
  const s = await getSettings();
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="hidden bg-royal-900 text-white sm:block">
        <div className="container-page flex h-9 items-center justify-between text-[0.8rem]">
          <span className="flex items-center gap-2">
            <span className="inline-block size-2 rounded-full bg-sun-300" aria-hidden />
            {s.openingSummary}
          </span>
          <a href={telHref(s.emergencyPhone)} className="flex items-center gap-1.5 font-semibold hover:text-sun-300">
            <PhoneIcon size={14} /> {t.common.emergency} : {s.emergencyPhone}
          </a>
        </div>
      </div>
      <div className="container-page flex h-20 items-center justify-between gap-4 lg:h-[5.5rem]">
        <Link href="/" className="flex shrink-0 items-center" aria-label={`${s.clinicName} – accueil`}>
          <Image src="/images/logo.png" alt="" width={160} height={160} priority className="size-16 shrink-0 rounded-full lg:size-[4.5rem]" />
        </Link>
        <nav aria-label="Navigation principale" className="hidden lg:block">
          <NavLinks items={NAV} />
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/rendez-vous" className="btn-primary btn-sm hidden sm:inline-flex">
            {t.cta.book}
          </Link>
          <MobileMenu items={NAV} phone={s.phone} />
        </div>
      </div>
    </header>
  );
}
