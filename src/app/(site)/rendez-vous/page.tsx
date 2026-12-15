import { pageMetadata } from "@/lib/seo";
import { getSettings, telHref } from "@/lib/settings";
import { BookingModal } from "@/components/booking/BookingModal";
import { BookingPanel, type BookingSearch } from "@/components/booking/BookingPanel";
import HomePage from "../page";

export const generateMetadata = () => pageMetadata("/rendez-vous");

/**
 * Accès direct à /rendez-vous (lien partagé, actualisation, Google, page 404) :
 * l'accueil s'affiche avec la fenêtre de réservation ouverte, comme depuis le site.
 */
export default async function BookingPage({ searchParams }: { searchParams: Promise<BookingSearch> }) {
  const [search, s] = await Promise.all([searchParams, getSettings()]);

  return (
    <>
      <HomePage />
      <BookingModal
        closeHref="/"
        emergency={
          <>
            Urgence ? Appelez le{" "}
            <a href={telHref(s.emergencyPhone)} className="font-semibold text-brand-700 underline">
              {s.emergencyPhone}
            </a>
            , 24 h/24.
          </>
        }
      >
        <BookingPanel search={search} inModal />
      </BookingModal>
    </>
  );
}
