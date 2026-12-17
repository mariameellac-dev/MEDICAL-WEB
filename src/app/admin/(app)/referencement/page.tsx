import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { AdminHeader } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { saveSeoAction } from "../../actions/content";

export default async function SeoPage() {
  await requirePerm("content");
  const pages = await db.pageSeo.findMany({ orderBy: { path: "asc" } });
  return (
    <div className="max-w-3xl">
      <AdminHeader title="Référencement" intro="Titre et description affichés dans les résultats Google, page par page. Les fiches spécialités et articles ont leurs propres champs." />
      <div className="space-y-4">
        {pages.map((p) => (
          <ActionForm key={p.id} action={saveSeoAction} className="card space-y-3 p-5">
            <input type="hidden" name="id" value={p.id} />
            <p className="font-semibold">{p.label} <span className="font-normal text-muted">{p.path}</span></p>
            <div>
              <label htmlFor={`t-${p.id}`} className="label">Balise title</label>
              <input id={`t-${p.id}`} name="title" maxLength={70} defaultValue={p.title} className="input" />
              <p className="hint">60 caractères environ. « | Société Médicale de Songon » est ajouté automatiquement.</p>
            </div>
            <div>
              <label htmlFor={`d-${p.id}`} className="label">Meta description</label>
              <textarea id={`d-${p.id}`} name="description" rows={2} maxLength={170} defaultValue={p.description} className="input" />
            </div>
            <SubmitButton className="btn-outline btn-sm">Enregistrer</SubmitButton>
          </ActionForm>
        ))}
      </div>
    </div>
  );
}
