import { readInsurance } from "@/lib/insurance";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { getBookingOptions, toRequestInfo } from "@/lib/admin-data";
import { RequestButton } from "@/components/admin/secretary-client";
import { formatDateTime, formatTime, ymd } from "@/lib/time";
import { formatCiPhone } from "@/lib/phone";
import { AUDIT_ACTIONS } from "@/lib/labels";
import { AdminHeader, ChannelBadge, Panel, Pill, StatusBadge } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { CancelForm, EditAppointmentForm } from "@/components/admin/appointments-client";
import { IcCalendarCheck, IcCheck, IcClock, IcEdit, IcUser, IcX } from "@/components/admin/icons";
import { setStatusAction, updatePatientAction } from "../../../actions/appointments";

const NOTIF_LABEL: Record<string, string> = {
  CONFIRMATION: "Confirmation",
  REMINDER: "Rappel",
  CANCELLATION: "Annulation",
  RESCHEDULE: "Report",
  NEW_BOOKING: "Alerte secrétariat",
};
const SEND: Record<string, { label: string; tone: "green" | "red" | "gray" | "blue" }> = {
  SENT: { label: "Envoyé", tone: "green" },
  FAILED: { label: "Échec", tone: "red" },
  SKIPPED: { label: "Non configuré", tone: "gray" },
  SIMULATED: { label: "Simulé", tone: "blue" },
};

export default async function AppointmentPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("appointments");
  const { id } = await params;
  const a = await db.appointment.findUnique({
    where: { id },
    include: { doctor: true, specialty: true, service: true, patient: true, notifications: { orderBy: { createdAt: "desc" } } },
  });
  if (!a) notFound();
  if (user.role === "DOCTOR" && a.doctorId !== user.doctorId) redirect("/admin?refuse=1");
  const [logs, opts] = await Promise.all([
    db.auditLog.findMany({ where: { entity: "Appointment", entityId: id }, include: { user: true }, orderBy: { createdAt: "desc" } }),
    getBookingOptions(user),
  ]);
  const anonym = !!a.anonymizedAt;
  const lite = { id: a.id, status: a.status, doctorId: a.doctorId, date: ymd(a.startAt), time: formatTime(a.startAt), reason: a.reason ?? "", patient: `${a.lastName} ${a.firstName}`, future: a.startAt > new Date() };
  const quick = (status: string, label: string, icon: React.ReactNode, cls = "btn-outline") => (
    <ActionForm action={setStatusAction}>
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton className={`${cls} btn-sm`} pendingText="…">{icon}{label}</SubmitButton>
    </ActionForm>
  );

  return (
    <div className="max-w-5xl">
      <Link href="/admin/rendez-vous" className="text-sm font-semibold text-med-600 hover:underline">← Tous les rendez-vous</Link>
      <AdminHeader
        title={anonym ? "Rendez-vous anonymisé" : `${a.lastName} ${a.firstName}`}
        intro={<span className="first-letter:uppercase">{`${formatDateTime(a.startAt)} · ${a.doctor.title} ${a.doctor.name}`}</span>}
      />

      {!anonym && (
        <div className="no-print card mb-5 flex flex-wrap items-center gap-2 p-3">
          <StatusBadge status={a.status} />
          <ChannelBadge channel={a.channel} />
          <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
          {a.status === "PENDING" && <RequestButton r={toRequestInfo(a)} doctors={opts.doctors} className="btn btn-sm bg-amber-500 text-white hover:bg-amber-600">Traiter la demande</RequestButton>}
          {["PENDING", "CONFIRMED"].includes(a.status) && quick("ARRIVED", "Patient arrivé", <IcUser size={16} />)}
          {["CONFIRMED", "ARRIVED"].includes(a.status) && quick("IN_CONSULTATION", "En consultation", <IcClock size={16} />)}
          {["CONFIRMED", "ARRIVED", "IN_CONSULTATION", "NO_SHOW"].includes(a.status) && quick("HONORED", "Terminé", <IcCalendarCheck size={16} />)}
          {["PENDING", "CONFIRMED", "ARRIVED"].includes(a.status) && quick("NO_SHOW", "Patient absent", <IcClock size={16} />)}
          {["CANCELLED", "REFUSED"].includes(a.status) && quick("CONFIRMED", "Rétablir", <IcCheck size={16} />)}
          {!["CANCELLED", "REFUSED"].includes(a.status) && (
            <>
              <Modal trigger={<><IcEdit size={16} /> Modifier / reporter</>} triggerClassName="btn-outline btn-sm" title="Modifier le rendez-vous" description={lite.patient} size="lg">
                <EditAppointmentForm a={lite} doctors={opts.doctors} />
              </Modal>
              <Modal trigger={<><IcX size={16} /> Annuler</>} triggerClassName="btn btn-sm border border-red-200 bg-white text-red-700 hover:bg-red-50" title="Annuler le rendez-vous" description={lite.patient} size="sm">
                <CancelForm id={a.id} future={lite.future} />
              </Modal>
            </>
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Détails">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Référence</dt><dd className="font-mono">{a.id.slice(-6).toUpperCase()}</dd>
            <dt className="text-muted">Patient</dt>
            <dd>{a.patient && can(user, "patients") ? <Link href={`/admin/patients/${a.patient.id}`} className="font-semibold text-med-700 underline">{a.patient.code} – voir la fiche</Link> : a.patient?.code ?? "—"}</dd>
            <dt className="text-muted">Téléphone</dt><dd>{anonym ? "—" : <a className="text-med-700 underline" href={`tel:${a.phone}`}>{formatCiPhone(a.phone)}</a>}</dd>
            <dt className="text-muted">Email</dt><dd>{a.email || "—"}</dd>
            <dt className="text-muted">Spécialité</dt><dd>{a.specialty?.name ?? "—"}</dd>
            <dt className="text-muted">Prestation</dt><dd>{a.service?.name ?? "Consultation"}</dd>
            <dt className="text-muted">Motif</dt><dd>{readInsurance(a.reason).reason || "—"}</dd>
            <dt className="text-muted">Assurance</dt><dd className="font-semibold">{readInsurance(a.reason).insurance ?? "Non renseignée"}</dd>
            {a.cancelReason && (<><dt className="text-muted">Motif d&apos;annulation</dt><dd>{a.cancelReason}</dd></>)}
            {a.arrivedAt && (<><dt className="text-muted">Arrivée</dt><dd>{formatTime(a.arrivedAt)}</dd></>)}
            <dt className="text-muted">Consentement</dt><dd>{a.consent ? "Oui" : "Non renseigné"}</dd>
            <dt className="text-muted">Demande reçue le</dt><dd>{formatDateTime(a.createdAt)}</dd>
          </dl>
        </Panel>

        {!anonym ? (
          <Panel title="Coordonnées du patient">
            <ActionForm action={updatePatientAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={a.id} />
              <div><label htmlFor="p-l" className="label">Nom</label><input id="p-l" name="lastName" defaultValue={a.lastName} className="input" required /></div>
              <div><label htmlFor="p-f" className="label">Prénom</label><input id="p-f" name="firstName" defaultValue={a.firstName} className="input" required /></div>
              <div><label htmlFor="p-p" className="label">Téléphone</label><input id="p-p" name="phone" defaultValue={a.phone} className="input" required /></div>
              <div><label htmlFor="p-e" className="label">Email</label><input id="p-e" name="email" type="email" defaultValue={a.email ?? ""} className="input" /></div>
              <div className="sm:col-span-2"><label htmlFor="p-r" className="label">Motif</label><input id="p-r" name="reason" maxLength={200} defaultValue={a.reason ?? ""} className="input" /></div>
              <div><SubmitButton className="btn-outline btn-sm">Enregistrer</SubmitButton></div>
            </ActionForm>
          </Panel>
        ) : <div />}

        <Panel title="Messages envoyés au patient">
          {a.notifications.length === 0 ? (
            <p className="text-sm text-muted">Aucun envoi.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {a.notifications.map((n) => (
                <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{NOTIF_LABEL[n.type] ?? n.type} · {n.channel}</span>
                  <span className="flex items-center gap-2 text-xs text-muted">
                    <Pill tone={SEND[n.status]?.tone ?? "gray"}>{SEND[n.status]?.label ?? n.status}</Pill>
                    {formatDateTime(n.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Historique administratif">
          <ul className="divide-y divide-line text-sm">
            {logs.map((l) => (
              <li key={l.id} className="py-2">
                <span className="font-semibold">{AUDIT_ACTIONS[l.action] ?? l.action}</span> {l.details && `– ${l.details}`}
                <span className="block text-xs text-muted">{l.user?.name ?? "Patient (en ligne)"} · {formatDateTime(l.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
