import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [specialties, articles] = await Promise.all([
    db.specialty.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } }),
    db.article.findMany({ where: { published: true, publishedAt: { lte: new Date() } }, select: { slug: true, updatedAt: true } }),
  ]);
  const staticPages = [
    { path: "", priority: 1 },
    { path: "/rendez-vous", priority: 0.9 },
    { path: "/specialites", priority: 0.8 },
    { path: "/equipe-medicale", priority: 0.8 },
    { path: "/conseils-sante", priority: 0.6 },
    { path: "/contact", priority: 0.7 },
    { path: "/avis", priority: 0.5 },
    { path: "/mentions-legales", priority: 0.2 },
    { path: "/politique-de-confidentialite", priority: 0.2 },
  ];
  return [
    ...staticPages.map((p) => ({ url: `${base}${p.path}`, priority: p.priority, changeFrequency: "weekly" as const })),
    ...specialties.map((s) => ({ url: `${base}/specialites/${s.slug}`, lastModified: s.updatedAt, priority: 0.7 })),
    ...articles.map((a) => ({ url: `${base}/conseils-sante/${a.slug}`, lastModified: a.updatedAt, priority: 0.5 })),
  ];
}
