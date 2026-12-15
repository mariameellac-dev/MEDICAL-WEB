import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDateTime, startOfDay, ymd } from "@/lib/time";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { createUnavailabilityAction, deleteUnavailabilityAction } from "../../actions/appointments";

export default async function UnavailabilityPage() {
  await requireUser();
  const today = startOfDay(new Date());
  const [doctors, blocks] = await Promise.all([
    db.doctor.findMany({ where: { active: true }, orderBy: { order: "asc" } }),
    db.unavailability.findMany({ where: { endAt: { gte: today } }, include: { doctor: true }, orderBy: { startAt: "asc" } }),
  ]);

  return (
    <div className="max-w-5xl">
      <AdminHeader title="Blocages de créneaux" intro="Congés, gardes, jours fériés : les créneaux bloqués ne sont plus proposés en ligne." />
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <Panel title="Nouveau blocage">
          <ActionForm action={createUnavailabilityAction} className="space-y-4" resetOnSuccess>
            <div>
              <label htmlFor="doctorId" className="label">Concerne</label>
              <select id="doctorId" name="doctorId" className="input">
                <option value="">Toute la clinique (jour férié…)</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{`${d.title} ${d.name}`.trim()}</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allDay" defaultChecked className="size-4 accent-brand-600" /> Journée(s) entière(s)</label>
            <div className="grid grid-cols-2 gap-3">
              <div><label htmlFor="sd" className="label">Du</label><input id="sd" name="startDate" type="date" required defaultValue={ymd(today)} className="input" /></div>
              <div><label htmlFor="ed" className="label">Au (inclus)</label><input id="ed" name="endDate" type="date" className="input" /></div>
              <div><label htmlFor="st" className="label">Heure début</label><input id="st" name="startTime" type="time" className="input" /></div>
              <div><label htmlFor="et" className="label">Heure fin</label><input id="et" name="endTime" type="time" className="input" /></div>
            </div>
            <p className="hint -mt-2">Les heures ne comptent que si « Journée(s) entière(s) » est décoché.</p>
            <div><label htmlFor="reason" className="label">Motif interne</label><input id="reason" name="reason" maxLength={200} placeholder="Congés, garde, fête nationale…" className="input" /></div>
            <SubmitButton>Bloquer</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="Blocages à venir">
          {blocks.length === 0 ? (
            <p className="text-sm text-muted">Aucun blocage prévu.</p>
          ) : (
            <ul className="divide-y divide-line">
              {blocks.map((b) => (
                <li key={b.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold">{b.doctor ? `${b.doctor.title} ${b.doctor.name}`.trim() : "Toute la clinique"}</p>
                    <p className="text-muted first-letter:uppercase">{formatDateTime(b.startAt)} → {formatDateTime(b.endAt)}</p>
                    {b.reason && <p className="text-muted">{b.reason}</p>}
                  </div>
                  <ActionForm action={deleteUnavailabilityAction} confirm="Supprimer ce blocage ?">
                    <input type="hidden" name="id" value={b.id} />
                    <SubmitButton className="btn-ghost btn-sm text-red-700" pendingText="…">Supprimer</SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
