import { saveDoctorAction } from "@/app/admin/actions/catalog";
import { WEEKDAYS } from "@/lib/time";
import { DoctorAvatar } from "@/components/site/ui";
import { ActionForm, SubmitButton } from "./ActionForm";

type D = {
  id: string;
  name: string;
  title: string;
  slug: string;
  photo: string | null;
  bio: string;
  qualifications: string;
  phone: string | null;
  email: string | null;
  consultDuration: number;
  active: boolean;
  order: number;
  specialties: { id: string }[];
  schedules: { weekday: number; startTime: string; endTime: string }[];
};

/** Fiche médecin : identité, contact pro, diplômes, spécialités, durée et horaires hebdomadaires. */
export function DoctorForm({ d, specialties, defaultDuration = 30 }: { d?: D; specialties: { id: string; name: string }[]; defaultDuration?: number }) {
  const k = d?.id ?? "new";
  const selected = new Set(d?.specialties.map((s) => s.id));
  const dayValue = (wd: number) =>
    (d?.schedules ?? [])
      .filter((s) => s.weekday === wd)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((s) => `${s.startTime}-${s.endTime === "00:00" ? "24:00" : s.endTime}`)
      .join(", ");
  const section = "text-xs font-bold uppercase tracking-wide text-med-700 sm:col-span-6";

  return (
    <ActionForm action={saveDoctorAction} resetOnSuccess={!d} className="grid gap-4 sm:grid-cols-6">
      {d && <input type="hidden" name="id" value={d.id} />}
      <p className={section}>Identité</p>
      <div className="sm:col-span-1"><label htmlFor={`dc-t-${k}`} className="label">Titre</label><input id={`dc-t-${k}`} name="title" defaultValue={d?.title ?? "Dr"} className="input" /></div>
      <div className="sm:col-span-5"><label htmlFor={`dc-n-${k}`} className="label">Nom complet *</label><input id={`dc-n-${k}`} name="name" required minLength={2} defaultValue={d?.name} className="input" /></div>
      <div className="flex items-center gap-4 sm:col-span-6">
        <DoctorAvatar name={d?.name ?? "?"} photo={d?.photo ?? null} size={64} />
        <div className="flex-1">
          <label htmlFor={`dc-p-${k}`} className="label">Photo</label>
          <input id={`dc-p-${k}`} name="photo" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-med-50 file:px-4 file:py-2 file:font-semibold file:text-med-700" />
          <p className="hint">Convertie en WebP compressé. Format carré ou portrait conseillé.</p>
          {d?.photo && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removePhoto" className="size-4" /> Retirer la photo</label>}
        </div>
      </div>
      <div className="sm:col-span-3"><label htmlFor={`dc-ph-${k}`} className="label">Téléphone professionnel</label><input id={`dc-ph-${k}`} name="phone" type="tel" defaultValue={d?.phone ?? ""} className="input" /></div>
      <div className="sm:col-span-3"><label htmlFor={`dc-em-${k}`} className="label">Email professionnel</label><input id={`dc-em-${k}`} name="email" type="email" defaultValue={d?.email ?? ""} className="input" /></div>
      <fieldset className="sm:col-span-6">
        <legend className="label">Spécialité(s) *</legend>
        <div className="flex flex-wrap gap-2">
          {specialties.map((s) => (
            <label key={s.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm has-[:checked]:border-med-400 has-[:checked]:bg-med-50">
              <input type="checkbox" name="specialtyIds" value={s.id} defaultChecked={selected.has(s.id)} className="size-4 accent-med-600" /> {s.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-3"><label htmlFor={`dc-q-${k}`} className="label">Diplômes et qualifications</label><textarea id={`dc-q-${k}`} name="qualifications" rows={3} defaultValue={d?.qualifications ?? ""} className="input" placeholder="Un diplôme par ligne" /></div>
      <div className="sm:col-span-3"><label htmlFor={`dc-b-${k}`} className="label">Présentation</label><textarea id={`dc-b-${k}`} name="bio" rows={3} defaultValue={d?.bio ?? ""} className="input" /></div>

      <p className={`${section} mt-2`}>Consultations</p>
      <div className="sm:col-span-2"><label htmlFor={`dc-du-${k}`} className="label">Durée (minutes) *</label><input id={`dc-du-${k}`} name="consultDuration" type="number" min={5} max={240} step={5} required defaultValue={d?.consultDuration ?? defaultDuration} className="input" /></div>
      <div className="sm:col-span-2"><label htmlFor={`dc-o-${k}`} className="label">Ordre d&apos;affichage</label><input id={`dc-o-${k}`} name="order" type="number" defaultValue={d?.order ?? 0} className="input" /></div>
      <label className="flex items-center gap-2 self-end pb-3 text-sm sm:col-span-2"><input type="checkbox" name="active" defaultChecked={d?.active ?? true} className="size-4 accent-med-600" /> Actif (réservable)</label>
      <div className="sm:col-span-6">
        <p className="label">Jours et horaires de consultation</p>
        <p className="hint -mt-1 mb-3">Format 08:00-12:00 ; plusieurs plages séparées par une virgule (08:00-12:00, 14:00-17:00). Vide = pas de consultation ce jour.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
            <div key={wd} className="grid grid-cols-[6rem_1fr] items-center gap-3">
              <label htmlFor={`dc-d${wd}-${k}`} className="text-sm font-semibold">{WEEKDAYS[wd]}</label>
              <input id={`dc-d${wd}-${k}`} name={`day_${wd}`} defaultValue={dayValue(wd)} className="input min-h-10 py-2" placeholder="—" />
            </div>
          ))}
        </div>
      </div>
      <div className="sm:col-span-6">
        <label htmlFor={`dc-s-${k}`} className="label">Identifiant d&apos;URL</label>
        <input id={`dc-s-${k}`} name="slug" defaultValue={d?.slug ?? ""} className="input" placeholder="généré automatiquement" />
      </div>
      <div className="flex justify-end sm:col-span-6"><SubmitButton className="btn-primary btn-sm">{d ? "Enregistrer" : "Ajouter le médecin"}</SubmitButton></div>
    </ActionForm>
  );
}
