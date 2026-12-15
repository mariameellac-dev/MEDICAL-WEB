import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { WEEKDAYS } from "@/lib/time";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { DoctorAvatar } from "@/components/site/ui";
import { saveDoctorAction } from "../../../actions/content";

export default async function DoctorEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "nouveau";
  const [doctor, specialties] = await Promise.all([
    isNew ? null : db.doctor.findUnique({ where: { id }, include: { specialties: true, schedules: true } }),
    db.specialty.findMany({ orderBy: { order: "asc" } }),
  ]);
  if (!isNew && !doctor) notFound();
  const selected = new Set(doctor?.specialties.map((s) => s.id));
  const dayValue = (wd: number) =>
    (doctor?.schedules ?? [])
      .filter((s) => s.weekday === wd)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((s) => `${s.startTime}-${s.endTime === "00:00" ? "24:00" : s.endTime}`)
      .join(", ");

  return (
    <div className="max-w-3xl">
      <Link href="/admin/medecins" className="text-sm font-semibold text-royal-600 hover:underline">← Médecins</Link>
      <AdminHeader title={isNew ? "Nouveau médecin" : `${doctor!.title} ${doctor!.name}`.trim()} />
      <ActionForm action={saveDoctorAction} className="space-y-5">
        <input type="hidden" name="id" value={doctor?.id ?? ""} />
        <Panel title="Fiche">
          <div className="grid gap-4 sm:grid-cols-[6rem_1fr]">
            <div>
              <label htmlFor="title" className="label">Titre</label>
              <input id="title" name="title" defaultValue={doctor?.title ?? "Dr"} className="input" placeholder="Dr" />
            </div>
            <div>
              <label htmlFor="name" className="label">Nom complet</label>
              <input id="name" name="name" required defaultValue={doctor?.name ?? ""} className="input" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <DoctorAvatar name={doctor?.name ?? "?"} photo={doctor?.photo ?? null} size={72} />
            <div className="flex-1">
              <label htmlFor="photo" className="label">Photo</label>
              <input id="photo" name="photo" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-royal-50 file:px-4 file:py-2 file:font-semibold file:text-royal-700" />
              <p className="hint">Convertie automatiquement en WebP compressé. Format portrait ou carré conseillé.</p>
              {doctor?.photo && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removePhoto" className="size-4" /> Retirer la photo</label>}
            </div>
          </div>
          <div className="mt-4">
            <label htmlFor="bio" className="label">Présentation</label>
            <textarea id="bio" name="bio" rows={3} defaultValue={doctor?.bio ?? ""} className="input" />
          </div>
          <fieldset className="mt-4">
            <legend className="label">Spécialité(s)</legend>
            <div className="flex flex-wrap gap-3">
              {specialties.map((s) => (
                <label key={s.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                  <input type="checkbox" name="specialtyIds" value={s.id} defaultChecked={selected.has(s.id)} className="size-4 accent-brand-600" /> {s.name}
                </label>
              ))}
            </div>
          </fieldset>
        </Panel>

        <Panel title="Consultations">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="dur" className="label">Durée (minutes)</label>
              <input id="dur" name="consultDuration" type="number" min={5} max={240} step={5} required defaultValue={doctor?.consultDuration ?? 20} className="input" />
            </div>
            <div>
              <label htmlFor="order" className="label">Ordre d&apos;affichage</label>
              <input id="order" name="order" type="number" defaultValue={doctor?.order ?? 0} className="input" />
            </div>
            <label className="flex items-center gap-2 self-end pb-3 text-sm">
              <input type="checkbox" name="active" defaultChecked={doctor?.active ?? true} className="size-4 accent-brand-600" /> Actif (visible et réservable)
            </label>
          </div>
          <p className="mt-5 label">Horaires hebdomadaires</p>
          <p className="hint -mt-1 mb-3">Format : 08:00-12:00. Plusieurs plages séparées par une virgule (08:00-12:00, 14:00-17:00). Laisser vide = pas de consultation.</p>
          <div className="grid gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
              <div key={wd} className="grid grid-cols-[6.5rem_1fr] items-center gap-3">
                <label htmlFor={`d${wd}`} className="text-sm font-semibold">{WEEKDAYS[wd]}</label>
                <input id={`d${wd}`} name={`day_${wd}`} defaultValue={dayValue(wd)} className="input min-h-10 py-2" placeholder="—" />
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Adresse de la fiche">
          <label htmlFor="slug" className="label">Identifiant d&apos;URL</label>
          <input id="slug" name="slug" defaultValue={doctor?.slug ?? ""} className="input" placeholder="généré automatiquement" />
          <p className="hint">Utilisé dans les liens de rendez-vous : /rendez-vous?medecin=…</p>
        </Panel>

        <SubmitButton>Enregistrer</SubmitButton>
      </ActionForm>
    </div>
  );
}
