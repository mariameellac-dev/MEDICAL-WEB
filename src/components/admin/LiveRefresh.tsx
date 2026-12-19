"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { changeStampAction } from "@/app/admin/actions/shell";

/**
 * Mise à jour en direct du back-office : toutes les `every` ms (onglet visible) et au retour sur l'onglet,
 * on demande au serveur une empreinte légère des données ; la page n'est rechargée que si elle a changé
 * (nouvelle demande en ligne, rendez-vous validé par un collègue, message reçu…).
 */
export function LiveRefresh({ every = 8000 }: { every?: number }) {
  const router = useRouter();
  const last = useRef<string | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      if (busy.current || document.visibilityState !== "visible") return;
      // Ne pas recharger pendant qu'une fenêtre (formulaire) est ouverte : la saisie serait perturbée.
      if (document.querySelector("dialog[open]")) return;
      busy.current = true;
      try {
        const stamp = await changeStampAction();
        if (!alive || stamp === null) return;
        if (last.current !== null && stamp !== last.current) router.refresh();
        last.current = stamp;
      } catch {
        // Réseau ou base momentanément indisponible : on réessaiera au prochain tour.
      } finally {
        busy.current = false;
      }
    };
    void check();
    const id = window.setInterval(check, every);
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [every, router]);

  return null;
}
