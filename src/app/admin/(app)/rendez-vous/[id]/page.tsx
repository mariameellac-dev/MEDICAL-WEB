import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDateTime, ymd } from "@/lib/time";
import { formatCiPhone } from "@/lib/phone";
import { AdminHeader, ChannelBadge, Panel, StatusBadge } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { StatusButtons } from "@/components/admin/StatusButtons";
import { rescheduleAction, updatePatientAction } from "../../../actions/appointments";

const NOTIF_LABEL: Record<string, string> = {
  CONFIRMATION: "Confirmation",
  REMINDER: "Rappel",
  CANCELLATION: "Annulation",
  RESCHEDULE: "Report",
  NEW_BOOKING: "Alerte secrétariat",
};

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const a = await db.appointment.findUnique({
    where: { id },
    include: { doctor: true, specialty: true, notifications: { orderBy: { createdAt: "desc" } } },
  });
  if (!a) notFound();
  const logs = await db.auditLog.findMany({ where: { entity: "Appointment", entityId: id }, include: { user: true }, orderBy: { createdAt: "desc" } });
  const anonym = !!a.anonymizedAt;

  return (
    <div className="max-w-4xl">
      <Link href={`/admin?medecin=${a.doctorId}&date=${ymd(a.startAt)}`} className="text-sm font-semibold text-royal-600 hover:underline">← Retour à l&apos;agenda</Link>
      <AdminHeader title={anonym ? "Rendez-vous anonymisé" : `${a.lastName} ${a.firstName}`} intro={`${formatDateTime(a.startAt)} · ${a.doctor.title} ${a.doctor.name}`} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Statut">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={a.status} />
            <ChannelBadge channel={a.channel} />
          </div>
          {!anonym && <div className="mt-4"><StatusButtons id={a.id} status={a.status} /></div>}
          <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Téléphone</dt><dd>{anonym ? "—" : <a className="text-royal-700 underline" href={`tel:${a.phone}`}>{formatCiPhone(a.phone)}</a>}</dd>
            <dt className="text-muted">Email</dt><dd>{a.email || "—"}</dd>
            <dt className="text-muted">Spécialité</dt><dd>{a.specialty?.name ?? "—"}</dd>
            <dt className="text-muted">Consentement</dt><dd>{a.consent ? "Oui" : "Non renseigné"}</dd>
            <dt className="text-muted">Créé le</dt><dd>{formatDateTime(a.createdAt)}</dd>
          </dl>
        </Panel>

        {!anonym && a.status !== "CANCELLED" && (
          <Panel title="Reporter">
            <ActionForm action={rescheduleAction} className="space-y-4">
              <input type="hidden" name="id" value={a.id} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="r-date" className="label">Date</label>
                  <input id="r-date" name="date" type="date" defaultValue={ymd(a.startAt)} className="input" required />
                </div>
                <div>
                  <label htmlFor="r-time" className="label">Heure</label>
                  <input id="r-time" name="time" type="time" step={300} defaultValue={a.startAt.toISOString().slice(11, 16)} className="input" required />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="force" className="size-4 accent-brand-600" /> Autoriser hors horaires</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify" defaultChecked className="size-4 accent-brand-600" /> Prévenir le patient</label>
              <SubmitButton className="btn-royal btn-sm">Déplacer le rendez-vous</SubmitButton>
            </ActionForm>
          </Panel>
        )}

        {!anonym && (
          <Panel title="Coordonnées du patient" className="lg:col-span-2">
            <ActionForm action={updatePatientAction} className="grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="id" value={a.id} />
              <div><label htmlFor="p-l" className="label">Nom</label><input id="p-l" name="lastName" defaultValue={a.lastName} className="input" required /></div>
              <div><label htmlFor="p-f" className="label">Prénom</label><input id="p-f" name="firstName" defaultValue={a.firstName} className="input" required /></div>
              <div><label htmlFor="p-p" className="label">Téléphone</label><input id="p-p" name="phone" defaultValue={a.phone} className="input" required /></div>
              <div><label htmlFor="p-e" className="label">Email</label><input id="p-e" name="email" type="email" defaultValue={a.email ?? ""} className="input" /></div>
              <div className="sm:col-span-2"><label htmlFor="p-r" className="label">Motif</label><input id="p-r" name="reason" maxLength={200} defaultValue={a.reason ?? ""} className="input" /></div>
              <div><SubmitButton className="btn-outline btn-sm">Enregistrer</SubmitButton></div>
            </ActionForm>
          </Panel>
        )}

        <Panel title="Messages envoyés">
          {a.notifications.length === 0 ? (
            <p className="text-sm text-muted">Aucun envoi.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {a.notifications.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/70 pb-2">
                  <span>{NOTIF_LABEL[n.type] ?? n.type} · {n.channel}</span>
                  <span className="text-xs text-muted">
                    <span className={`badge mr-2 ${n.status === "SENT" ? "bg-green-100 text-green-800" : n.status === "FAILED" ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-700"}`}>{n.status}</span>
                    {formatDateTime(n.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Historique">
          <ul className="space-y-2 text-sm">
            {logs.map((l) => (
              <li key={l.id} className="border-b border-line/70 pb-2">
                <span className="font-semibold">{l.action}</span> {l.details && `– ${l.details}`}
                <span className="block text-xs text-muted">{l.user?.name ?? "Patient (en ligne)"} · {formatDateTime(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
