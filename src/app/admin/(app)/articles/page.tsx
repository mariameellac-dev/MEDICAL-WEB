import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDayMonth } from "@/lib/time";
import { AdminHeader } from "@/components/admin/ui";

export default async function ArticlesAdminPage() {
  await requireAdmin();
  const list = await db.article.findMany({ orderBy: { publishedAt: "desc" } });
  return (
    <div className="max-w-4xl">
      <AdminHeader title="Conseils santé" intro="Articles publiés sur le site." actions={<Link href="/admin/articles/nouveau" className="btn-primary btn-sm">+ Nouvel article</Link>} />
      {list.length === 0 ? (
        <div className="card p-8 text-center"><p className="text-muted">Aucun article.</p><Link href="/admin/articles/nouveau" className="btn-primary btn-sm mt-4">Écrire le premier article</Link></div>
      ) : (
        <ul className="card divide-y divide-line">
          {list.map((a) => (
            <li key={a.id}>
              <Link href={`/admin/articles/${a.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-royal-50/50">
                <div>
                  <p className="font-semibold">{a.title}</p>
                  <p className="text-sm text-muted">{formatDayMonth(a.publishedAt)}</p>
                </div>
                <span className={`badge ${a.published ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-600"}`}>{a.published ? "Publié" : "Brouillon"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
