"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Apparition animée du texte au défilement (fondu + glissement vers le haut).
 * Sans bibliothèque : IntersectionObserver. Le contenu n'est masqué qu'une fois le script actif
 * (rien ne disparaît sans JavaScript) et l'effet est désactivé si l'appareil demande moins d'animations.
 */
const SELECTOR = [
  "main :is(h1, h2, h3, .eyebrow, blockquote, figure)",
  "main p",
  "main .card",
  "main li",
  "main .btn, main .btn-primary, main .btn-outline, main .btn-ghost, main .btn-royal",
].join(", ");

export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-visible");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 }
    );

    const prepare = () => {
      const els = Array.from(document.querySelectorAll<HTMLElement>(SELECTOR));
      const counters = new Map<Element | null, number>();
      for (const el of els) {
        if (el.classList.contains("is-visible")) continue;
        // Déjà préparé (éventuellement par l'observateur de la page précédente) : on le surveille à nouveau
        if (el.classList.contains("reveal")) {
          io.observe(el);
          continue;
        }
        if (
          el.closest("dialog, form, .hero-text, [data-no-reveal]") ||
          // un seul niveau d'animation : rien à l'intérieur d'un bloc déjà animé
          el.parentElement?.closest(".reveal")
        )
          continue;
        const i = counters.get(el.parentElement) ?? 0;
        counters.set(el.parentElement, i + 1);
        el.style.setProperty("--reveal-delay", `${Math.min(i, 5) * 80}ms`);
        el.classList.add("reveal");
        // Déjà visible à l'écran : animation immédiate
        io.observe(el);
      }
    };

    // Après le rendu de la nouvelle page (navigation côté client)
    const raf = requestAnimationFrame(prepare);
    // Contenu ajouté plus tard (ex. résultats chargés)
    const mo = new MutationObserver(() => prepare());
    const main = document.querySelector("main");
    if (main) mo.observe(main, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
      io.disconnect();
    };
  }, [pathname]);

  return null;
}
