import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ymd, startOfDay } from "@/lib/time";
import { AdminHeader } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { createManualAppointmentAction } from "../../../actions/appointments";

export default async function NewAppointmentPage({ searchParams }: { searchParams: Promise<{ medecin?: string; date?: string; heure?: string }> }) {
  await requireUser();
  const sp = await searchParams;
  const doctors = await db.doctor.findMany({ where: { active: true }, orderBy: { order: "asc" }, include: { specialties: true } });

  return (
    <div className="max-w-2xl">
      <AdminHeader title="Nouveau rendez-vous" intro="Rendez-vous pris par téléphone ou sur place. Il apparaît dans le même agenda que les réservations en ligne." />
      <ActionForm action={createManualAppointmentAction} className="card space-y-5 p-5 sm:p-6">
        <div>
          <label htmlFor="doctorId" className="label">Médecin</label>
          <select id="doctorId" name="doctorId" defaultValue={sp.medecin ?? doctors[0]?.id} className="input" required>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {`${d.title} ${d.name}`.trim()} – {d.specialties.map((s) => s.name).join(", ")} ({d.consultDuration} min)
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="date" className="label">Date</label>
            <input id="date" name="date" type="date" required defaultValue={sp.date ?? ymd(startOfDay(new Date()))} className="input" />
          </div>
          <div>
            <label htmlFor="time" className="label">Heure</label>
            <input id="time" name="time" type="time" required step={300} defaultValue={sp.heure ?? ""} className="input" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="force" className="size-4 accent-brand-600" /> Autoriser hors des horaires du médecin (le créneau doit rester libre)
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="lastName" className="label">Nom</label>
            <input id="lastName" name="lastName" required className="input" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="firstName" className="label">Prénom</label>
            <input id="firstName" name="firstName" required className="input" autoComplete="off" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="phone" className="label">Téléphone</label>
            <input id="phone" name="phone" type="tel" required className="input" placeholder="07 58 30 87 81" autoComplete="off" />
          </div>
          <div>
            <label htmlFor="email" className="label">Email (facultatif)</label>
            <input id="email" name="email" type="email" className="input" autoComplete="off" />
          </div>
        </div>
        <div>
          <label htmlFor="reason" className="label">Motif (facultatif)</label>
          <input id="reason" name="reason" maxLength={200} className="input" />
        </div>
        <div className="space-y-2 rounded-xl bg-royal-50/60 p-4 text-sm">
          <label className="flex items-start gap-2">
            <input type="checkbox" name="consent" defaultChecked className="mt-0.5 size-4 accent-brand-600" /> Le patient a été informé de l&apos;utilisation de ses coordonnées (politique de confidentialité).
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-brand-600" /> Envoyer la confirmation (WhatsApp / email) et le rappel.
          </label>
        </div>
        <SubmitButton>Créer le rendez-vous</SubmitButton>
      </ActionForm>
    </div>
  );
}
