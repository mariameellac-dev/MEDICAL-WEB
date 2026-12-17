import { saveServiceAction } from "@/app/admin/actions/catalog";
import { ActionForm, SubmitButton } from "./ActionForm";

type Sv = { id: string; name: string; slug: string; description: string; duration: number; price: number | null; specialtyId: string | null; published: boolean; order: number; doctors: { id: string }[] };

export function ServiceForm({ s, specialties, doctors, defaultSpecialty }: { s?: Sv; specialties: { id: string; name: string }[]; doctors: { id: string; name: string }[]; defaultSpecialty?: string }) {
  const k = s?.id ?? "new";
  const linked = new Set(s?.doctors.map((d) => d.id));
  return (
    <ActionForm action={saveServiceAction} resetOnSuccess={!s} className="grid gap-4 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className="sm:col-span-2"><label htmlFor={`sv-n-${k}`} className="label">Nom de la prestation *</label><input id={`sv-n-${k}`} name="name" required minLength={2} defaultValue={s?.name} className="input" placeholder="ex. Consultation de pédiatrie" /></div>
      <div className="sm:col-span-2"><label htmlFor={`sv-d-${k}`} className="label">Description</label><textarea id={`sv-d-${k}`} name="description" rows={2} defaultValue={s?.description ?? ""} className="input" /></div>
      <div><label htmlFor={`sv-du-${k}`} className="label">Durée (minutes) *</label><input id={`sv-du-${k}`} name="duration" type="number" min={5} max={480} step={5} required defaultValue={s?.duration ?? 30} className="input" /></div>
      <div><label htmlFor={`sv-p-${k}`} className="label">Tarif indicatif (FCFA)</label><input id={`sv-p-${k}`} name="price" inputMode="numeric" defaultValue={s?.price ?? ""} className="input" placeholder="Laisser vide si sur devis" /></div>
      <div>
        <label htmlFor={`sv-sp-${k}`} className="label">Spécialité</label>
        <select id={`sv-sp-${k}`} name="specialtyId" defaultValue={s?.specialtyId ?? defaultSpecialty ?? ""} className="input">
          <option value="">— Aucune (général) —</option>
          {specialties.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <div><label htmlFor={`sv-o-${k}`} className="label">Ordre</label><input id={`sv-o-${k}`} name="order" type="number" defaultValue={s?.order ?? 0} className="input" /></div>
      <fieldset className="sm:col-span-2">
        <legend className="label">Médecins qui la réalisent</legend>
        <div className="flex flex-wrap gap-2">
          {doctors.map((d) => (
            <label key={d.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-med-400 has-[:checked]:bg-med-50">
              <input type="checkbox" name="doctorIds" value={d.id} defaultChecked={linked.has(d.id)} className="size-4 accent-med-600" /> {d.name}
            </label>
          ))}
        </div>
        <p className="hint">Aucun coché = tous les médecins de la spécialité.</p>
      </fieldset>
      <div><label htmlFor={`sv-s-${k}`} className="label">Identifiant</label><input id={`sv-s-${k}`} name="slug" defaultValue={s?.slug ?? ""} className="input" placeholder="généré automatiquement" /></div>
      <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="published" defaultChecked={s?.published ?? true} className="size-4 accent-med-600" /> Publiée sur le site</label>
      <div className="flex justify-end sm:col-span-2"><SubmitButton className="btn-primary btn-sm">{s ? "Enregistrer" : "Ajouter la prestation"}</SubmitButton></div>
    </ActionForm>
  );
}
