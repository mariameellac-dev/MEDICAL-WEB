import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ymd } from "@/lib/time";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { deleteArticleAction, saveArticleAction } from "../../../actions/content";

export default async function ArticleEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "nouveau";
  const a = isNew ? null : await db.article.findUnique({ where: { id } });
  if (!isNew && !a) notFound();

  return (
    <div className="max-w-3xl">
      <Link href="/admin/articles" className="text-sm font-semibold text-royal-600 hover:underline">← Conseils santé</Link>
      <AdminHeader title={isNew ? "Nouvel article" : a!.title} actions={a ? <Link href={`/conseils-sante/${a.slug}`} target="_blank" className="btn-outline btn-sm">Voir sur le site</Link> : null} />
      <ActionForm action={saveArticleAction} className="space-y-5">
        <input type="hidden" name="id" value={a?.id ?? ""} />
        <Panel>
          <div><label htmlFor="title" className="label">Titre</label><input id="title" name="title" required defaultValue={a?.title ?? ""} className="input" /></div>
          <div className="mt-4"><label htmlFor="excerpt" className="label">Chapeau (résumé)</label><textarea id="excerpt" name="excerpt" rows={2} maxLength={250} defaultValue={a?.excerpt ?? ""} className="input" /></div>
          <div className="mt-4">
            <label htmlFor="content" className="label">Texte</label>
            <textarea id="content" name="content" rows={14} defaultValue={a?.content ?? ""} className="input font-[inherit]" />
            <p className="hint">Mise en forme simple : « ## » en début de ligne pour un intertitre, « - » pour une liste, **gras**, *italique*. Laisser une ligne vide entre deux paragraphes.</p>
          </div>
          <div className="mt-4">
            <label htmlFor="image" className="label">Image</label>
            {a?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.image} alt="" className="mb-2 aspect-[16/9] w-64 rounded-xl object-cover" />
            )}
            <input id="image" name="image" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-royal-50 file:px-4 file:py-2 file:font-semibold file:text-royal-700" />
            <p className="hint">Format paysage conseillé. Compressée automatiquement en WebP.</p>
            {a?.image && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="size-4" /> Retirer l&apos;image</label>}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="pub" className="label">Date de publication</label><input id="pub" name="publishedAt" type="date" defaultValue={ymd(a?.publishedAt ?? new Date())} className="input" /></div>
            <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="published" defaultChecked={a?.published ?? true} className="size-4 accent-brand-600" /> Publié</label>
          </div>
        </Panel>
        <Panel title="Référencement">
          <div><label htmlFor="slug" className="label">Adresse (URL)</label><input id="slug" name="slug" defaultValue={a?.slug ?? ""} className="input" placeholder="générée depuis le titre" /></div>
          <div className="mt-4"><label htmlFor="mt" className="label">Balise title</label><input id="mt" name="metaTitle" maxLength={70} defaultValue={a?.metaTitle ?? ""} className="input" placeholder="Par défaut : le titre" /></div>
          <div className="mt-4"><label htmlFor="md" className="label">Meta description</label><textarea id="md" name="metaDescription" rows={2} maxLength={170} defaultValue={a?.metaDescription ?? ""} className="input" placeholder="Par défaut : le chapeau" /></div>
        </Panel>
        <SubmitButton>Enregistrer</SubmitButton>
      </ActionForm>
      {!isNew && (
        <ActionForm action={deleteArticleAction} className="mt-8 border-t border-line pt-5" confirm={`Supprimer l'article « ${a!.title} » ?`}>
          <input type="hidden" name="id" value={a!.id} />
          <SubmitButton className="btn-ghost btn-sm text-red-700" pendingText="Suppression…">Supprimer cet article</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
