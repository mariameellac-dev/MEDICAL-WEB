import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Version de test (sous-domaine) : définir NOINDEX=true pour bloquer l'indexation
  if (process.env.NOINDEX === "true") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/rendez-vous/gerer"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
