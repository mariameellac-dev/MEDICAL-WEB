import { getSettings, telHref } from "@/lib/settings";
import { BookingModal } from "@/components/booking/BookingModal";
import { BookingPanel, type BookingSearch } from "@/components/booking/BookingPanel";

/** Clic sur « Prendre rendez-vous » depuis le site : l'assistant s'ouvre en modale, l'adresse devient /rendez-vous. */
export default async function BookingModalPage({ searchParams }: { searchParams: Promise<BookingSearch> }) {
  const [search, s] = await Promise.all([searchParams, getSettings()]);
  return (
    <BookingModal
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
  );
}
