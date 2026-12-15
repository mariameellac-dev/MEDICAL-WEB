import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { saveReviewAction, saveServiceHoursAction } from "../../actions/content";

export default async function ContentsPage() {
  await requireAdmin();
  const [hours, reviews] = await Promise.all([
    db.serviceHours.findMany({ orderBy: { order: "asc" } }),
    db.review.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="max-w-4xl space-y-8">
      <AdminHeader title="Horaires et avis" intro="Horaires affichés par service (accueil, page Horaires et accès) et avis patients de l'accueil." />

      <Panel title="Horaires par service">
        <p className="hint -mt-2 mb-4">Ces horaires sont informatifs. Les créneaux réservables se règlent dans la fiche de chaque médecin.</p>
        <div className="space-y-4">
          {[...hours, null].map((h, i) => (
            <ActionForm key={h?.id ?? "new"} action={saveServiceHoursAction} resetOnSuccess={!h} className={`grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-[1fr_1.3fr_4rem] ${!h ? "border-dashed" : ""}`}>
              <input type="hidden" name="id" value={h?.id ?? ""} />
              <div>
                <label htmlFor={`s${i}`} className="label">Service</label>
                <input id={`s${i}`} name="service" defaultValue={h?.service ?? ""} className="input" placeholder={h ? "" : "Nouveau service"} />
                <label htmlFor={`n${i}`} className="label mt-3">Note</label>
                <input id={`n${i}`} name="note" defaultValue={h?.note ?? ""} className="input" />
              </div>
              <div>
                <label htmlFor={`h${i}`} className="label">Horaires</label>
                <textarea id={`h${i}`} name="hours" rows={3} defaultValue={h?.hours ?? ""} className="input" placeholder="Lundi : 08 h – 12 h" />
              </div>
              <div>
                <label htmlFor={`o${i}`} className="label">Ordre</label>
                <input id={`o${i}`} name="order" type="number" defaultValue={h?.order ?? hours.length} className="input px-2" />
              </div>
              <div className="flex gap-2 sm:col-span-3">
                <SubmitButton className="btn-outline btn-sm">{h ? "Enregistrer" : "Ajouter"}</SubmitButton>
                {h && <button type="submit" name="delete" value="1" className="btn-ghost btn-sm text-red-700">Supprimer</button>}
              </div>
            </ActionForm>
          ))}
        </div>
      </Panel>

      <Panel title="Avis patients">
        <p className="hint -mt-2 mb-4">Publiez uniquement des avis réels, avec l&apos;accord de leur auteur (prénom et initiale du nom).</p>
        <div className="space-y-4">
          {[...reviews, null].map((r, i) => (
            <ActionForm key={r?.id ?? "new"} action={saveReviewAction} resetOnSuccess={!r} className={`grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-[1fr_6rem] ${!r ? "border-dashed" : ""}`}>
              <input type="hidden" name="id" value={r?.id ?? ""} />
              <div>
                <label htmlFor={`ra${i}`} className="label">Auteur</label>
                <input id={`ra${i}`} name="author" defaultValue={r?.author ?? ""} className="input" placeholder={r ? "" : "Nouvel avis – ex. Aya K."} />
              </div>
              <div>
                <label htmlFor={`rr${i}`} className="label">Note</label>
                <select id={`rr${i}`} name="rating" defaultValue={r?.rating ?? 5} className="input">
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor={`rt${i}`} className="label">Avis</label>
                <textarea id={`rt${i}`} name="text" rows={2} defaultValue={r?.text ?? ""} className="input" />
              </div>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="visible" defaultChecked={r?.visible ?? true} className="size-4 accent-brand-600" /> Visible</label>
                <SubmitButton className="btn-outline btn-sm">{r ? "Enregistrer" : "Ajouter"}</SubmitButton>
                {r && <button type="submit" name="delete" value="1" className="btn-ghost btn-sm text-red-700">Supprimer</button>}
              </div>
            </ActionForm>
          ))}
        </div>
      </Panel>
    </div>
  );
}
