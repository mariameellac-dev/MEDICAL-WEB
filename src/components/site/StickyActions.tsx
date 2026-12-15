import Link from "next/link";
import { t } from "@/i18n";
import { getSettings, telHref, waHref } from "@/lib/settings";
import { CalendarIcon, PhoneIcon, WhatsAppIcon } from "@/components/icons";

/** Boutons Appeler / WhatsApp / Rendez-vous visibles sur toutes les pages (CDC §3.2). */
export async function StickyActions() {
  const s = await getSettings();
  const wa = waHref(s.whatsapp, "Bonjour, je souhaite un renseignement.");
  return (
    <>
      {/* Mobile : barre fixe en bas d'écran */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/97 px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgb(28_27_58/0.2)] lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-[1fr_1fr_1.6fr] gap-2">
          <a href={telHref(s.phone)} className="flex min-h-12 flex-col items-center justify-center rounded-xl text-royal-700 hover:bg-royal-50">
            <PhoneIcon size={20} />
            <span className="text-[0.7rem] font-semibold">{t.cta.call}</span>
          </a>
          <a href={wa} target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-col items-center justify-center rounded-xl text-[#178a49] hover:bg-green-50">
            <WhatsAppIcon size={21} />
            <span className="text-[0.7rem] font-semibold">{t.cta.whatsapp}</span>
          </a>
          <Link href="/rendez-vous" className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-600 px-2 text-sm font-bold text-white hover:bg-brand-700">
            <CalendarIcon size={18} /> Rendez-vous
          </Link>
        </div>
      </div>

      {/* Ordinateur : boutons flottants */}
      <div className="fixed right-5 bottom-5 z-30 hidden flex-col gap-3 lg:flex">
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="flex size-14 items-center justify-center rounded-full bg-[#1f9d55] text-white shadow-lift transition-transform hover:scale-105"
          aria-label="Écrire sur WhatsApp"
          title="WhatsApp"
        >
          <WhatsAppIcon size={28} />
        </a>
        <a
          href={telHref(s.phone)}
          className="flex size-14 items-center justify-center rounded-full bg-royal-600 text-white shadow-lift transition-transform hover:scale-105"
          aria-label={`Appeler le ${s.phone}`}
          title={s.phone}
        >
          <PhoneIcon size={24} />
        </a>
      </div>
    </>
  );
}
