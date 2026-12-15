import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { SPECIALTY_ICONS } from "@/components/icons";
import { SpecialtyCover } from "@/components/site/ui";
import { deleteSpecialtyAction, saveSpecialtyAction } from "../../../actions/content";

const ICON_LABELS: Record<string, string> = { stethoscope: "Stéthoscope", baby: "Enfant", eye: "Œil", heart: "Cœur" };

export default async function SpecialtyEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "nouveau";
  const s = isNew ? null : await db.specialty.findUnique({ where: { id } });
  if (!isNew && !s) notFound();

  return (
    <div className="max-w-3xl">
      <Link href="/admin/specialites" className="text-sm font-semibold text-royal-600 hover:underline">← Spécialités</Link>
      <AdminHeader title={isNew ? "Nouvelle spécialité" : s!.name} />
      <ActionForm action={saveSpecialtyAction} className="space-y-5">
        <input type="hidden" name="id" value={s?.id ?? ""} />
        <Panel>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="name" className="label">Nom</label><input id="name" name="name" required defaultValue={s?.name ?? ""} className="input" /></div>
            <div><label htmlFor="slug" className="label">Adresse (URL)</label><input id="slug" name="slug" defaultValue={s?.slug ?? ""} className="input" placeholder="ex. pediatrie" /><p className="hint">/specialites/…</p></div>
          </div>
          <div className="mt-4"><label htmlFor="summary" className="label">Résumé (cartes)</label><input id="summary" name="summary" maxLength={160} defaultValue={s?.summary ?? ""} className="input" /></div>
          <div className="mt-4"><label htmlFor="description" className="label">Description</label><textarea id="description" name="description" rows={5} defaultValue={s?.description ?? ""} className="input" /></div>
          <div className="mt-4"><label htmlFor="exams" className="label">Consultations et examens</label><textarea id="exams" name="exams" rows={5} defaultValue={s?.exams ?? ""} className="input" /><p className="hint">Un élément par ligne.</p></div>
          <div className="mt-4 grid items-start gap-4 sm:grid-cols-[12rem_1fr]">
            <SpecialtyCover image={s?.image ?? null} icon={s?.icon ?? "stethoscope"} className="aspect-[16/10] rounded-xl" />
            <div>
              <label htmlFor="image" className="label">Photo de la carte</label>
              <input id="image" name="image" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-royal-50 file:px-4 file:py-2 file:font-semibold file:text-royal-700" />
              <p className="hint">Format paysage conseillé, au moins 1200 pixels de large. 6 Mo maximum.</p>
              {s?.image && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="size-4" /> Retirer la photo</label>}
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="icon" className="label">Icône</label>
              <select id="icon" name="icon" defaultValue={s?.icon ?? "stethoscope"} className="input">
                {SPECIALTY_ICONS.map((i) => <option key={i} value={i}>{ICON_LABELS[i] ?? i}</option>)}
              </select>
            </div>
            <div><label htmlFor="order" className="label">Ordre</label><input id="order" name="order" type="number" defaultValue={s?.order ?? 0} className="input" /></div>
            <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="featured" defaultChecked={s?.featured ?? true} className="size-4 accent-brand-600" /> Afficher sur l&apos;accueil</label>
          </div>
        </Panel>
        <Panel title="Référencement">
          <div><label htmlFor="mt" className="label">Balise title</label><input id="mt" name="metaTitle" maxLength={70} defaultValue={s?.metaTitle ?? ""} className="input" placeholder="Par défaut : « Nom à Songon – consultation et rendez-vous »" /></div>
          <div className="mt-4"><label htmlFor="md" className="label">Meta description</label><textarea id="md" name="metaDescription" maxLength={170} rows={2} defaultValue={s?.metaDescription ?? ""} className="input" /><p className="hint">160 caractères environ. Par défaut : le résumé.</p></div>
        </Panel>
        <SubmitButton>Enregistrer</SubmitButton>
      </ActionForm>
      {!isNew && (
        <ActionForm action={deleteSpecialtyAction} className="mt-8 border-t border-line pt-5" confirm={`Supprimer la spécialité « ${s!.name} » ? Les médecins ne seront pas supprimés.`}>
          <input type="hidden" name="id" value={s!.id} />
          <SubmitButton className="btn-ghost btn-sm text-red-700" pendingText="Suppression…">Supprimer cette spécialité</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
