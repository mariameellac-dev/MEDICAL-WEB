import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { ymd } from "@/lib/time";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { RichTextarea } from "@/components/admin/RichTextarea";
import { deleteArticleAction, saveArticleAction } from "../../../actions/editorial";

const CATEGORIES = ["Conseils santé", "Actualités de la clinique", "Prévention", "Pédiatrie", "Ophtalmologie", "Cardiologie", "Événements"];

export default async function ArticleEditPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("content");
  const { id } = await params;
  const isNew = id === "nouveau";
  const [a, usedCats] = await Promise.all([
    isNew ? null : db.article.findUnique({ where: { id } }),
    db.article.findMany({ distinct: ["category"], select: { category: true } }),
  ]);
  if (!isNew && !a) notFound();
  const cats = [...new Set([...CATEGORIES, ...usedCats.map((c) => c.category)])];

  return (
    <div className="max-w-6xl">
      <Link href="/admin/articles" className="text-sm font-semibold text-med-600 hover:underline">← Actualités</Link>
      <AdminHeader
        title={isNew ? "Nouvel article" : a!.title}
        actions={a?.published ? <a href={`/conseils-sante/${a.slug}`} target="_blank" rel="noreferrer" className="btn-outline btn-sm">Voir sur le site</a> : null}
      />
      <ActionForm action={saveArticleAction} className="grid gap-5 lg:grid-cols-[1fr_20rem]">
        <input type="hidden" name="id" value={a?.id ?? ""} />
        <div className="space-y-5">
          <Panel>
            <div><label htmlFor="title" className="label">Titre *</label><input id="title" name="title" required minLength={3} defaultValue={a?.title ?? ""} className="input text-lg font-semibold" /></div>
            <div className="mt-4"><label htmlFor="excerpt" className="label">Chapeau (résumé)</label><textarea id="excerpt" name="excerpt" rows={2} maxLength={250} defaultValue={a?.excerpt ?? ""} className="input" /></div>
            <div className="mt-4">
              <label htmlFor="content" className="label">Contenu</label>
              <RichTextarea id="content" name="content" defaultValue={a?.content ?? ""} />
              <p className="hint">Laissez une ligne vide entre deux paragraphes.</p>
            </div>
          </Panel>
          <Panel title="Référencement">
            <div><label htmlFor="slug" className="label">Adresse (URL)</label><input id="slug" name="slug" defaultValue={a?.slug ?? ""} className="input" placeholder="générée depuis le titre" /></div>
            <div className="mt-4"><label htmlFor="mt" className="label">Balise title</label><input id="mt" name="metaTitle" maxLength={70} defaultValue={a?.metaTitle ?? ""} className="input" placeholder="Par défaut : le titre" /></div>
            <div className="mt-4"><label htmlFor="md" className="label">Meta description</label><textarea id="md" name="metaDescription" rows={2} maxLength={170} defaultValue={a?.metaDescription ?? ""} className="input" placeholder="Par défaut : le chapeau" /></div>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel title="Publication">
            <fieldset>
              <legend className="label">Statut</legend>
              <div className="grid gap-2">
                <label className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-med-400 has-[:checked]:bg-med-50">
                  <input type="radio" name="status" value="DRAFT" defaultChecked={a ? !a.published : true} className="accent-med-600" /> Brouillon
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-med-400 has-[:checked]:bg-med-50">
                  <input type="radio" name="status" value="PUBLISHED" defaultChecked={a?.published ?? false} className="accent-med-600" /> Publié
                </label>
              </div>
            </fieldset>
            <div className="mt-4"><label htmlFor="pub" className="label">Date de publication</label><input id="pub" name="publishedAt" type="date" defaultValue={ymd(a?.publishedAt ?? new Date())} className="input" /><p className="hint">Une date future programme la publication.</p></div>
            <div className="mt-4">
              <label htmlFor="cat" className="label">Catégorie</label>
              <input id="cat" name="category" list="cats" defaultValue={a?.category ?? "Conseils santé"} className="input" />
              <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
            <div className="mt-4"><label htmlFor="author" className="label">Auteur</label><input id="author" name="author" defaultValue={a?.author ?? user.name} className="input" /></div>
            <SubmitButton className="btn-primary mt-5 w-full">{isNew ? "Créer l'article" : "Enregistrer"}</SubmitButton>
          </Panel>
          <Panel title="Image">
            {a?.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={a.image} alt="" className="mb-3 aspect-[16/9] w-full rounded-xl object-cover" />
            )}
            <label htmlFor="image" className="sr-only">Image</label>
            <input id="image" name="image" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-med-50 file:px-4 file:py-2 file:font-semibold file:text-med-700" />
            <p className="hint">Paysage conseillé, compressée en WebP.</p>
            {a?.image && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="size-4" /> Retirer l&apos;image</label>}
          </Panel>
        </div>
      </ActionForm>
      {a && (
        <ActionForm action={deleteArticleAction} danger className="mt-8 border-t border-line pt-5" confirm={`Supprimer définitivement l'article « ${a.title} » ?`}>
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="back" value="1" />
          <SubmitButton className="btn-ghost btn-sm text-red-700" pendingText="Suppression…">Supprimer cet article</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
