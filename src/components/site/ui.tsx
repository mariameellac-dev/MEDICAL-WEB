import Link from "next/link";
import { ChevronRightIcon, ClockIcon, SpecialtyIcon } from "@/components/icons";

export function PageHero({
  eyebrow,
  title,
  intro,
  crumbs,
  children,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  crumbs?: { href: string; label: string }[];
  children?: React.ReactNode;
}) {
  return (
    <section className="hero-blob border-b border-line/60">
      <div className="container-page py-10 sm:py-14">
        {crumbs && (
          <nav aria-label="Fil d'Ariane" className="mb-4">
            <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
              <li>
                <Link href="/" className="hover:text-royal-700">
                  Accueil
                </Link>
              </li>
              {crumbs.map((c, i) => (
                <li key={c.href} className="flex items-center gap-1">
                  <ChevronRightIcon size={14} />
                  {i === crumbs.length - 1 ? (
                    <span aria-current="page" className="text-ink">
                      {c.label}
                    </span>
                  ) : (
                    <Link href={c.href} className="hover:text-royal-700">
                      {c.label}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-2 max-w-3xl text-3xl sm:text-4xl lg:text-[2.75rem] lg:leading-[1.1]">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">{intro}</p>}
        {children}
      </div>
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  intro,
  action,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-2 text-2xl sm:text-3xl">{title}</h2>
        {intro && <p className="mt-3 text-muted">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

/** Rendu Markdown minimal et sûr (## titres, listes « - », *italique*, **gras**, paragraphes). */
export function SimpleMarkdown({ text }: { text: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/);
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
      return part;
    });
  return (
    <div className="prose-article">
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines[0].startsWith("## ")) {
          return (
            <div key={i}>
              <h2>{lines[0].slice(3)}</h2>
              {lines.slice(1).length > 0 && <p>{inline(lines.slice(1).join(" "))}</p>}
            </div>
          );
        }
        if (lines.every((l) => l.startsWith("- "))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </div>
  );
}

export function DoctorAvatar({ name, photo, size = 96 }: { name: string; photo: string | null; size?: number }) {
  const initials = name
    .replace(/^(Dr|Pr)\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt={`Photo de ${name}`}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        className="shrink-0 rounded-2xl object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-100 to-royal-100 font-bold text-royal-700"
      style={{ width: size, height: size, fontSize: size / 3 }}
      aria-hidden
    >
      {initials}
    </div>
  );
}

/** Photo d'une spécialité ; à défaut, bandeau aux couleurs du logo avec l'icône. */
export function SpecialtyCover({ image, icon, tone = 0, className = "" }: { image: string | null; icon: string; tone?: number; className?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image} alt="" loading="lazy" decoding="async" className={`w-full object-cover ${className}`} />
    );
  }
  const tones = [
    "from-brand-500 to-brand-700",
    "from-sun-300 to-brand-500",
    "from-royal-500 to-royal-900",
    "from-plum-500 to-royal-700",
  ];
  return (
    <div className={`flex w-full items-center justify-center bg-gradient-to-br text-white ${tones[tone % tones.length]} ${className}`}>
      <SpecialtyIcon name={icon} size={56} />
    </div>
  );
}

/** Horaires d'une spécialité (cartes). */
export function SpecialtyAvailability({ hours, note }: { hours: string | null; note?: string | null }) {
  if (!hours) return null;
  return (
    <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-royal-50 px-3 py-2.5 text-sm">
      <ClockIcon size={16} className="mt-0.5 shrink-0 text-royal-600" />
      <div className="min-w-0">
        <p className="font-semibold whitespace-pre-line text-royal-900">{hours}</p>
        {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      </div>
    </div>
  );
}
