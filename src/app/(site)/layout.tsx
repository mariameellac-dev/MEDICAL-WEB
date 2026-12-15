import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { StickyActions } from "@/components/site/StickyActions";
import { ScrollReveal } from "@/components/site/ScrollReveal";

// Le contenu est édité dans le back-office : rendu à la demande pour refléter les changements immédiatement.
export const dynamic = "force-dynamic";

export default function SiteLayout({ children, modal }: { children: React.ReactNode; modal: React.ReactNode }) {
  return (
    <>
      <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
        Aller au contenu
      </a>
      <Header />
      <main id="contenu">{children}</main>
      <Footer />
      <StickyActions />
      {modal}
      <ScrollReveal />
    </>
  );
}
