import { savePatientAction } from "@/app/admin/actions/patients";
import { ActionForm, SubmitButton } from "./ActionForm";

type P = {
  id: string;
  lastName: string;
  firstName: string;
  birthDate: Date | null;
  sex: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  emergencyContact: string | null;
  notes: string;
};

/** Formulaire de fiche patient : informations administratives uniquement (aucune donnée médicale). */
export function PatientForm({ p }: { p?: P }) {
  const k = p?.id ?? "new";
  return (
    <ActionForm action={savePatientAction} resetOnSuccess={!p} className="grid gap-4 sm:grid-cols-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div><label htmlFor={`pt-ln-${k}`} className="label">Nom *</label><input id={`pt-ln-${k}`} name="lastName" defaultValue={p?.lastName} required minLength={2} className="input" /></div>
      <div><label htmlFor={`pt-fn-${k}`} className="label">Prénom *</label><input id={`pt-fn-${k}`} name="firstName" defaultValue={p?.firstName} required minLength={2} className="input" /></div>
      <div><label htmlFor={`pt-bd-${k}`} className="label">Date de naissance</label><input id={`pt-bd-${k}`} name="birthDate" type="date" defaultValue={p?.birthDate?.toISOString().slice(0, 10) ?? ""} className="input" /></div>
      <div>
        <label htmlFor={`pt-sx-${k}`} className="label">Sexe</label>
        <select id={`pt-sx-${k}`} name="sex" defaultValue={p?.sex ?? ""} className="input">
          <option value="">Non précisé</option>
          <option value="F">Femme</option>
          <option value="M">Homme</option>
        </select>
      </div>
      <div><label htmlFor={`pt-ph-${k}`} className="label">Téléphone *</label><input id={`pt-ph-${k}`} name="phone" type="tel" inputMode="tel" defaultValue={p?.phone} required placeholder="07 58 30 87 81" className="input" /></div>
      <div><label htmlFor={`pt-em-${k}`} className="label">Email</label><input id={`pt-em-${k}`} name="email" type="email" defaultValue={p?.email ?? ""} className="input" /></div>
      <div className="sm:col-span-2"><label htmlFor={`pt-ad-${k}`} className="label">Adresse</label><input id={`pt-ad-${k}`} name="address" defaultValue={p?.address ?? ""} maxLength={200} className="input" placeholder="Quartier, commune" /></div>
      <div className="sm:col-span-2"><label htmlFor={`pt-ec-${k}`} className="label">Contact d&apos;urgence</label><input id={`pt-ec-${k}`} name="emergencyContact" defaultValue={p?.emergencyContact ?? ""} maxLength={200} className="input" placeholder="Nom, lien, téléphone" /></div>
      <div className="sm:col-span-2">
        <label htmlFor={`pt-nt-${k}`} className="label">Remarques administratives</label>
        <textarea id={`pt-nt-${k}`} name="notes" rows={2} defaultValue={p?.notes ?? ""} maxLength={1000} className="input" />
        <p className="hint">Pas d&apos;information médicale ici : le dossier médical est géré séparément.</p>
      </div>
      <div className="flex justify-end sm:col-span-2"><SubmitButton className="btn-primary btn-sm">{p ? "Enregistrer" : "Ajouter le patient"}</SubmitButton></div>
    </ActionForm>
  );
}
