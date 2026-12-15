import Image from "next/image";

/** Fond animé de l'accueil : fondu enchaîné + zoom lent, 100 % CSS (aucun JavaScript, léger en 4G). */
export const HERO_SLIDES = [
  { src: "/images/hero/consultation.webp", alt: "Médecin souriant échangeant avec un patient", position: "center 30%" },
  { src: "/images/hero/stethoscope.webp", alt: "Médecin tenant un stéthoscope", position: "center 40%" },
];

export function HeroSlideshow() {
  const n = HERO_SLIDES.length;
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden bg-black" aria-hidden="true">
      {HERO_SLIDES.map((s, i) => (
        <div
          key={s.src}
          className="hero-slide absolute inset-0"
          style={{ animationDelay: `${i * 7 - 1.05}s`, animationDuration: `${n * 7}s` }}
        >
          <Image
            src={s.src}
            alt=""
            fill
            priority={i === 0}
            sizes="100vw"
            quality={90}
            className="object-cover"
            style={{ objectPosition: s.position }}
          />
        </div>
      ))}
      {/* Voile noir transparent : lisibilité du texte (contraste AA) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgb(0_0_0/0.45)_0%,rgb(0_0_0/0.25)_75%)]" />
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent" />
    </div>
  );
}
