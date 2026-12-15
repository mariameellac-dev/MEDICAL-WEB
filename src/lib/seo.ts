import "server-only";
import type { Metadata } from "next";
import { db } from "./db";
import type { Settings } from "./settings";

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

/** Title / meta description éditables dans Back-office › Référencement (CDC §3.3). */
export async function pageMetadata(path: string, fallback?: { title: string; description: string }): Promise<Metadata> {
  const row = await db.pageSeo.findUnique({ where: { path } });
  const title = row?.title || fallback?.title;
  const description = row?.description || fallback?.description;
  return {
    title: title ? { absolute: `${title} | Société Médicale de Songon` } : undefined,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path },
  };
}

const DAY = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const SCHEMA_DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function clinicJsonLd(s: Settings, specialties: { name: string; slug: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "MedicalClinic",
    "@id": `${siteUrl()}/#clinic`,
    name: s.clinicName,
    url: siteUrl(),
    logo: `${siteUrl()}/images/logo.png`,
    image: `${siteUrl()}/images/logo.png`,
    telephone: s.phone.replace(/\s/g, ""),
    email: s.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: s.address,
      addressLocality: "Songon",
      addressRegion: "Abidjan",
      addressCountry: "CI",
    },
    hasMap: s.mapsUrl,
    openingHours: "Mo-Su 00:00-23:59",
    openingHoursSpecification: [
      { "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAY, opens: "00:00", closes: "23:59" },
    ],
    medicalSpecialty: specialties.map((x) => x.name),
    availableService: specialties.map((x) => ({
      "@type": "MedicalProcedure",
      name: x.name,
      url: `${siteUrl()}/specialites/${x.slug}`,
    })),
    sameAs: [s.facebookUrl, s.tiktokUrl, s.mapsUrl].filter(Boolean),
    potentialAction: {
      "@type": "ReserveAction",
      target: `${siteUrl()}/rendez-vous`,
      name: "Prendre rendez-vous",
    },
  };
}

export function physicianJsonLd(
  d: { slug: string; title: string; name: string; photo: string | null; specialties: { name: string }[]; schedules: { weekday: number; startTime: string; endTime: string }[] },
  s: Settings
) {
  return {
    "@context": "https://schema.org",
    "@type": "Physician",
    "@id": `${siteUrl()}/equipe-medicale#${d.slug}`,
    name: `${d.title} ${d.name}`.trim(),
    image: d.photo ? `${siteUrl()}${d.photo}` : undefined,
    medicalSpecialty: d.specialties.map((x) => x.name),
    telephone: s.phone.replace(/\s/g, ""),
    address: { "@type": "PostalAddress", addressLocality: "Songon", addressCountry: "CI" },
    worksFor: { "@id": `${siteUrl()}/#clinic` },
    openingHours: d.schedules.map((x) => `${DAY[x.weekday]} ${x.startTime}-${x.endTime}`),
    url: `${siteUrl()}/equipe-medicale#${d.slug}`,
  };
}
