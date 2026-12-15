import Link from "next/link";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { formatDayMonth } from "@/lib/time";
import { PageHero } from "@/components/site/ui";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { t } from "@/i18n";

const PER_PAGE = 9;

export const generateMetadata = () => pageMetadata("/conseils-sante");

export default async function AdvicePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const where = { published: true, publishedAt: { lte: new Date() } };
  const [total, articles] = await Promise.all([
    db.article.count({ where }),
    db.article.findMany({ where, orderBy: { publishedAt: "desc" }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <>
      <PageHero
        eyebrow="Conseils santé"
        title="Conseils de nos médecins"
        intro="Des informations simples et fiables pour prendre soin de vous et de vos proches."
        crumbs={[{ href: "/conseils-sante", label: "Conseils santé" }]}
      />
      <div className="container-page py-12">
        {articles.length === 0 ? (
          <p className="text-muted">Aucun article pour le moment.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <li key={a.id}>
                <Link href={`/conseils-sante/${a.slug}`} className="group card flex h-full flex-col overflow-hidden hover:shadow-lift">
                  {a.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.image} alt="" loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" />
                  ) : (
                    <div className="aspect-[16/9] w-full bg-gradient-to-br from-brand-100 via-white to-royal-100" aria-hidden />
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs text-muted">
                      <time dateTime={a.publishedAt.toISOString()}>{formatDayMonth(a.publishedAt)}</time>
                    </p>
                    <h2 className="mt-2 text-lg group-hover:text-brand-700">{a.title}</h2>
                    <p className="mt-2 flex-1 text-sm text-muted">{a.excerpt}</p>
                    <span className="mt-4 text-sm font-semibold text-brand-700">{t.cta.readMore} →</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
            {page > 1 ? (
              <Link href={`/conseils-sante?page=${page - 1}`} className="btn-outline btn-sm" rel="prev">
                <ChevronLeftIcon size={16} /> {t.common.previous}
              </Link>
            ) : null}
            <span className="px-3 text-sm text-muted">
              Page {page} / {pages}
            </span>
            {page < pages ? (
              <Link href={`/conseils-sante?page=${page + 1}`} className="btn-outline btn-sm" rel="next">
                {t.common.next} <ChevronRightIcon size={16} />
              </Link>
            ) : null}
          </nav>
        )}
      </div>
    </>
  );
}
