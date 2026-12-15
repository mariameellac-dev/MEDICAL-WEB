"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { XIcon } from "@/components/icons";

/**
 * Fenêtre modale de réservation (route interceptée /rendez-vous).
 * <dialog> natif : focus piégé, touche Échap, fond inerte. Fermer = revenir à la page d'origine.
 */
export function BookingModal({
  children,
  emergency,
  closeHref,
}: {
  children: React.ReactNode;
  emergency: React.ReactNode;
  /** Accès direct à /rendez-vous : pas de page précédente sur le site, on ferme vers cette adresse. */
  closeHref?: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const close = () => (closeHref ? router.replace(closeHref, { scroll: false }) : router.back());

  return (
    <dialog
      ref={ref}
      aria-labelledby="booking-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
      className="booking-modal m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 backdrop:bg-black/60 backdrop:backdrop-blur-[2px] sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-3rem)] sm:w-[min(48rem,calc(100vw-3rem))]"
    >
      <div className="flex h-full max-h-[inherit] flex-col overflow-hidden bg-[#faf6fa] shadow-2xl sm:rounded-[1.5rem]">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-white px-5 py-4 sm:px-7">
          <div className="min-w-0">
            <h2 id="booking-title" className="text-xl sm:text-2xl">Prendre rendez-vous</h2>
            <div className="mt-1 text-sm text-muted">{emergency}</div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Fermer"
            autoFocus
            className="flex size-11 shrink-0 items-center justify-center rounded-full text-royal-900 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            <XIcon size={22} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6">{children}</div>
      </div>
    </dialog>
  );
}
