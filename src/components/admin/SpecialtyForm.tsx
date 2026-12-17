import { saveSpecialtyAction } from "@/app/admin/actions/catalog";
import { SPECIALTY_ICONS } from "@/components/icons";
import { SpecialtyCover } from "@/components/site/ui";
import { ActionForm, SubmitButton } from "./ActionForm";

const ICON_LABELS: Record<string, string> = { stethoscope: "Stéthoscope", baby: "Enfant", eye: "Œil", heart: "Cœur" };

type S = {
  id: string;
  name: string;
  slug: string;
  summary: string;
  description: string;
  exams: string;
  icon: string;
  image: string | null;
  order: number;
  featured: boolean;
  published: boolean;
  metaTitle: string | null;
  metaDescription: string | null;
  doctors: { id: string }[];
};

export function SpecialtyForm({ s, doctors }: { s?: S; doctors: { id: string; name: string }[] }) {
  const k = s?.id ?? "new";
  const linked = new Set(s?.doctors.map((d) => d.id));
  const section = "text-xs font-bold uppercase tracking-wide text-med-700 sm:col-span-2";
  return (
    <ActionForm action={saveSpecialtyAction} resetOnSuccess={!s} className="grid gap-4 sm:grid-cols-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <input type="hidden" name="doctorsAsked" value="1" />
      <div><label htmlFor={`sp-n-${k}`} className="label">Nom *</label><input id={`sp-n-${k}`} name="name" required minLength={2} defaultValue={s?.name} className="input" /></div>
      <div><label htmlFor={`sp-s-${k}`} className="label">Adresse (URL)</label><input id={`sp-s-${k}`} name="slug" defaultValue={s?.slug ?? ""} className="input" placeholder="ex. pediatrie" /><p className="hint">/specialites/…</p></div>
      <div className="sm:col-span-2"><label htmlFor={`sp-r-${k}`} className="label">Résumé (cartes)</label><input id={`sp-r-${k}`} name="summary" maxLength={160} defaultValue={s?.summary ?? ""} className="input" /></div>
      <div className="sm:col-span-2"><label htmlFor={`sp-d-${k}`} className="label">Description</label><textarea id={`sp-d-${k}`} name="description" rows={4} defaultValue={s?.description ?? ""} className="input" /></div>
      <div className="sm:col-span-2"><label htmlFor={`sp-e-${k}`} className="label">Consultations et examens proposés</label><textarea id={`sp-e-${k}`} name="exams" rows={4} defaultValue={s?.exams ?? ""} className="input" /><p className="hint">Un élément par ligne. Les prestations avec durée et tarif se gèrent dans « Services et consultations ».</p></div>

      <div className="grid items-start gap-4 sm:col-span-2 sm:grid-cols-[11rem_1fr]">
        <SpecialtyCover image={s?.image ?? null} icon={s?.icon ?? "stethoscope"} className="aspect-[16/10] rounded-xl" />
        <div>
          <label htmlFor={`sp-i-${k}`} className="label">Image</label>
          <input id={`sp-i-${k}`} name="image" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-med-50 file:px-4 file:py-2 file:font-semibold file:text-med-700" />
          <p className="hint">Paysage, au moins 1200 px de large, 6 Mo maximum.</p>
          {s?.image && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="size-4" /> Retirer l&apos;image</label>}
        </div>
      </div>

      <fieldset className="sm:col-span-2">
        <legend className="label">Médecins associés</legend>
        <div className="flex flex-wrap gap-2">
          {doctors.length === 0 && <p className="text-sm text-muted">Aucun médecin enregistré.</p>}
          {doctors.map((d) => (
            <label key={d.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-med-400 has-[:checked]:bg-med-50">
              <input type="checkbox" name="doctorIds" value={d.id} defaultChecked={linked.has(d.id)} className="size-4 accent-med-600" /> {d.name}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:col-span-2 sm:grid-cols-4">
        <div>
          <label htmlFor={`sp-ic-${k}`} className="label">Icône</label>
          <select id={`sp-ic-${k}`} name="icon" defaultValue={s?.icon ?? "stethoscope"} className="input">
            {SPECIALTY_ICONS.map((i) => <option key={i} value={i}>{ICON_LABELS[i] ?? i}</option>)}
          </select>
        </div>
        <div><label htmlFor={`sp-o-${k}`} className="label">Ordre</label><input id={`sp-o-${k}`} name="order" type="number" defaultValue={s?.order ?? 0} className="input" /></div>
        <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="published" defaultChecked={s?.published ?? true} className="size-4 accent-med-600" /> Visible sur le site</label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" name="featured" defaultChecked={s?.featured ?? true} className="size-4 accent-med-600" /> Mise en avant (accueil)</label>
      </div>

      <p className={`${section} mt-2`}>Référencement</p>
      <div className="sm:col-span-2"><label htmlFor={`sp-mt-${k}`} className="label">Balise title</label><input id={`sp-mt-${k}`} name="metaTitle" maxLength={70} defaultValue={s?.metaTitle ?? ""} className="input" placeholder="Par défaut : « Nom à Songon – consultation et rendez-vous »" /></div>
      <div className="sm:col-span-2"><label htmlFor={`sp-md-${k}`} className="label">Meta description</label><textarea id={`sp-md-${k}`} name="metaDescription" maxLength={170} rows={2} defaultValue={s?.metaDescription ?? ""} className="input" /><p className="hint">160 caractères environ. Par défaut : le résumé.</p></div>
      <div className="flex justify-end sm:col-span-2"><SubmitButton className="btn-primary btn-sm">{s ? "Enregistrer" : "Ajouter la spécialité"}</SubmitButton></div>
    </ActionForm>
  );
}
