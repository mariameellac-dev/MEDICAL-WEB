import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";
import { formatDayMonth } from "@/lib/time";
import { JsonLd } from "@/components/JsonLd";
import { PageHero, SimpleMarkdown } from "@/components/site/ui";
import { CalendarIcon } from "@/components/icons";
import { t } from "@/i18n";

type Props = { params: Promise<{ slug: string }> };

const load = (slug: string) =>
  db.article.findFirst({ where: { slug, published: true, publishedAt: { lte: new Date() } } });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await load((await params).slug);
  if (!a) return {};
  return {
    title: { absolute: `${a.metaTitle || a.title} | Société Médicale de Songon` },
    description: a.metaDescription || a.excerpt,
    alternates: { canonical: `/conseils-sante/${a.slug}` },
    openGraph: { type: "article", title: a.title, description: a.excerpt, images: a.image ? [a.image] : undefined },
  };
}

export default async function ArticlePage({ params }: Props) {
  const a = await load((await params).slug);
  if (!a) notFound();
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "MedicalWebPage",
          headline: a.title,
          description: a.excerpt,
          datePublished: a.publishedAt.toISOString(),
          dateModified: a.updatedAt.toISOString(),
          image: a.image ? `${siteUrl()}${a.image}` : undefined,
          publisher: { "@id": `${siteUrl()}/#clinic` },
          inLanguage: "fr",
        }}
      />
      <PageHero
        eyebrow="Conseils santé"
        title={a.title}
        crumbs={[
          { href: "/conseils-sante", label: "Conseils santé" },
          { href: `/conseils-sante/${a.slug}`, label: a.title },
        ]}
      >
        <p className="mt-4 text-sm text-muted">
          {t.common.published} <time dateTime={a.publishedAt.toISOString()}>{formatDayMonth(a.publishedAt)}</time>
        </p>
      </PageHero>
      <article className="container-page max-w-3xl py-10">
        {a.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.image} alt="" className="mb-8 aspect-[16/9] w-full rounded-[var(--radius-card)] object-cover" />
        )}
        {a.excerpt && <p className="mb-6 text-lg font-medium text-royal-900">{a.excerpt}</p>}
        <SimpleMarkdown text={a.content} />
        <div className="mt-12 rounded-2xl bg-brand-50 p-6">
          <p className="font-bold text-royal-900">Besoin d&apos;un avis médical ?</p>
          <p className="mt-1 text-sm text-muted">Ces conseils ne remplacent pas une consultation.</p>
          <Link href="/rendez-vous" className="btn-primary mt-4">
            <CalendarIcon size={18} /> {t.cta.book}
          </Link>
        </div>
      </article>
    </>
  );
}
