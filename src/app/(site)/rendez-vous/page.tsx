import { pageMetadata } from "@/lib/seo";
import { getSettings, telHref } from "@/lib/settings";
import { PageHero } from "@/components/site/ui";
import { BookingPanel, type BookingSearch } from "@/components/booking/BookingPanel";

export const generateMetadata = () => pageMetadata("/rendez-vous");

/** Page complète : accès direct par l'adresse (lien partagé, Google). Depuis le site, la modale s'ouvre à la place. */
export default async function BookingPage({ searchParams }: { searchParams: Promise<BookingSearch> }) {
  const [search, s] = await Promise.all([searchParams, getSettings()]);

  return (
    <>
      <PageHero
        eyebrow="Rendez-vous en ligne"
        title="Prendre rendez-vous"
        intro="Choisissez votre consultation et un créneau libre sur les 30 prochains jours. Confirmation immédiate."
        crumbs={[{ href: "/rendez-vous", label: "Rendez-vous" }]}
      >
        <p className="mt-4 text-sm text-muted">
          Urgence ? Ne réservez pas : appelez le{" "}
          <a href={telHref(s.emergencyPhone)} className="font-semibold text-brand-700 underline">
            {s.emergencyPhone}
          </a>{" "}
          ou présentez-vous directement (24 h/24).
        </p>
      </PageHero>
      <div className="container-page py-10">
        <BookingPanel search={search} />
      </div>
    </>
  );
}
