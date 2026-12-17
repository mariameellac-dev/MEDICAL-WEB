import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { formatDayMonth } from "@/lib/time";
import { AdminHeader, EmptyState, Pagination, Pill, TableWrap, Tabs, paginate } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { IcEdit, IcExternal, IcEye, IcPlus, IcTrash } from "@/components/admin/icons";
import { deleteArticleAction, setArticlePublishedAction } from "../../actions/editorial";

type SP = Promise<{ statut?: string; categorie?: string; q?: string; page?: string }>;

export default async function ArticlesAdminPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("content");
  const sp = await searchParams;
  const now = new Date();
  const statut = sp.statut ?? "tous";
  const where: Prisma.ArticleWhereInput = {};
  if (statut === "publie") Object.assign(where, { published: true, publishedAt: { lte: now } });
  if (statut === "programme") Object.assign(where, { published: true, publishedAt: { gt: now } });
  if (statut === "brouillon") where.published = false;
  if (sp.categorie) where.category = sp.categorie;
  if (sp.q?.trim()) where.title = { contains: sp.q.trim(), mode: "insensitive" };

  const [total, cats, counts] = await Promise.all([
    db.article.count({ where }),
    db.article.groupBy({ by: ["category"], _count: true, orderBy: { category: "asc" } }),
    Promise.all([
      db.article.count(),
      db.article.count({ where: { published: true, publishedAt: { lte: now } } }),
      db.article.count({ where: { published: true, publishedAt: { gt: now } } }),
      db.article.count({ where: { published: false } }),
    ]),
  ]);
  const pg = paginate(sp.page, total, 20);
  const list = await db.article.findMany({ where, orderBy: { publishedAt: "desc" }, skip: pg.skip, take: pg.take });
  const q = (s: string) => `/admin/articles?statut=${s}${sp.categorie ? `&categorie=${encodeURIComponent(sp.categorie)}` : ""}`;
  const icon = "inline-flex size-9 items-center justify-center rounded-lg hover:bg-med-50";

  return (
    <div>
      <AdminHeader
        title="Actualités"
        intro="Articles et conseils santé publiés sur le site. Un article non publié reste un brouillon visible uniquement ici."
        actions={<Link href="/admin/articles/nouveau" className="btn-primary btn-sm"><IcPlus size={16} /> Nouvel article</Link>}
      />
      <Tabs
        current={statut}
        items={[
          { key: "tous", label: "Tous", href: q("tous"), count: counts[0] },
          { key: "publie", label: "Publiés", href: q("publie"), count: counts[1] },
          { key: "programme", label: "Programmés", href: q("programme"), count: counts[2] },
          { key: "brouillon", label: "Brouillons", href: q("brouillon"), count: counts[3] },
        ]}
      />
      <form action="/admin/articles" className="no-print card mb-4 flex flex-wrap items-center gap-2 p-3">
        <input type="hidden" name="statut" value={statut} />
        <label htmlFor="aq" className="sr-only">Rechercher</label>
        <input id="aq" name="q" type="search" defaultValue={sp.q} placeholder="Titre…" className="input min-h-10 max-w-xs flex-1 py-2 text-sm" />
        <label htmlFor="acat" className="sr-only">Catégorie</label>
        <select id="acat" name="categorie" defaultValue={sp.categorie ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Toutes les catégories</option>
          {cats.map((c) => <option key={c.category} value={c.category}>{c.category} ({c._count})</option>)}
        </select>
        <button type="submit" className="btn-primary btn-sm">Filtrer</button>
      </form>

      <TableWrap>
        {list.length === 0 ? (
          <EmptyState title="Aucun article" action={<Link href="/admin/articles/nouveau" className="btn-primary btn-sm">Écrire un article</Link>} />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Titre</th><th>Catégorie</th><th>Auteur</th><th>Date</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((a) => {
                const scheduled = a.published && a.publishedAt > now;
                return (
                  <tr key={a.id}>
                    <td className="max-w-sm">
                      <Link href={`/admin/articles/${a.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-med-700">
                        {a.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={a.image} alt="" className="h-10 w-14 shrink-0 rounded-md object-cover" />
                        ) : (
                          <span className="h-10 w-14 shrink-0 rounded-md bg-med-50" />
                        )}
                        <span className="line-clamp-2">{a.title}</span>
                      </Link>
                    </td>
                    <td className="text-muted">{a.category}</td>
                    <td className="text-muted">{a.author || "—"}</td>
                    <td className="whitespace-nowrap text-muted">{formatDayMonth(a.publishedAt)}</td>
                    <td>{!a.published ? <Pill>Brouillon</Pill> : scheduled ? <Pill tone="amber">Programmé</Pill> : <Pill tone="green">Publié</Pill>}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Link href={`/admin/articles/${a.id}`} className={`${icon} text-med-700`} title="Modifier"><IcEdit size={16} /><span className="sr-only">Modifier</span></Link>
                        {a.published && !scheduled && <a href={`/conseils-sante/${a.slug}`} target="_blank" rel="noreferrer" className={`${icon} text-muted`} title="Voir sur le site"><IcExternal size={16} /><span className="sr-only">Voir sur le site</span></a>}
                        <ActionForm action={setArticlePublishedAction} inline>
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="published" value={a.published ? "0" : "1"} />
                          <SubmitButton className={`${icon} text-muted`} pendingText="…"><IcEye size={16} /><span className="sr-only">{a.published ? "Dépublier" : "Publier"}</span></SubmitButton>
                        </ActionForm>
                        <ActionForm action={deleteArticleAction} inline danger confirm={`Supprimer définitivement « ${a.title} » ?`}>
                          <input type="hidden" name="id" value={a.id} />
                          <SubmitButton className={`${icon} text-red-700 hover:bg-red-50`} pendingText="…"><IcTrash size={16} /><span className="sr-only">Supprimer</span></SubmitButton>
                        </ActionForm>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableWrap>
      <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/articles" params={{ statut, categorie: sp.categorie, q: sp.q }} />
    </div>
  );
}
