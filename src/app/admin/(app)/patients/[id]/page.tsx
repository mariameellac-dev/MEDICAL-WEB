import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { formatCiPhone } from "@/lib/phone";
import { formatDateShort, formatDateTime, formatDayMonth, formatTime } from "@/lib/time";
import { AUDIT_ACTIONS } from "@/lib/labels";
import { AdminHeader, EmptyState, Panel, Pill, StatusBadge } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { PatientForm } from "@/components/admin/PatientForm";
import { IcEdit, IcPlus } from "@/components/admin/icons";
import { setPatientStatusAction } from "../../../actions/patients";

function age(b: Date) {
  const n = new Date();
  let a = n.getUTCFullYear() - b.getUTCFullYear();
  if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate())) a--;
  return a;
}

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("patients");
  const { id } = await params;
  const p = await db.patient.findUnique({
    where: { id },
    include: { appointments: { include: { doctor: true, specialty: true }, orderBy: { startAt: "desc" } } },
  });
  if (!p) notFound();
  const now = new Date();
  const upcoming = p.appointments.filter((a) => a.startAt >= now && !["CANCELLED", "REFUSED"].includes(a.status)).reverse();
  const past = p.appointments.filter((a) => a.startAt < now || ["CANCELLED", "REFUSED"].includes(a.status));
  const logs = await db.auditLog.findMany({
    where: { OR: [{ entity: "Patient", entityId: id }, { entity: "Appointment", entityId: { in: p.appointments.map((a) => a.id) } }] },
    include: { user: true },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const stats = {
    total: p.appointments.length,
    done: p.appointments.filter((a) => a.status === "HONORED").length,
    noShow: p.appointments.filter((a) => a.status === "NO_SHOW").length,
    cancelled: p.appointments.filter((a) => ["CANCELLED", "REFUSED"].includes(a.status)).length,
  };

  const Row = ({ a }: { a: (typeof p.appointments)[number] }) => (
    <li>
      <Link href={`/admin/rendez-vous/${a.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
        <span className="w-28 shrink-0 text-sm">
          <span className="block font-semibold capitalize text-ink">{formatDateShort(a.startAt)}</span>
          <span className="text-muted tabular-nums">{formatTime(a.startAt)}</span>
        </span>
        <span className="min-w-0 flex-1 text-sm">
          <span className="block truncate text-ink">{`${a.doctor.title} ${a.doctor.name}`.trim()}</span>
          <span className="block truncate text-muted">{a.specialty?.name ?? "—"}{a.reason ? ` · ${a.reason}` : ""}</span>
        </span>
        <StatusBadge status={a.status} />
      </Link>
    </li>
  );

  return (
    <div className="max-w-6xl">
      <Link href="/admin/patients" className="text-sm font-semibold text-med-600 hover:underline">← Patients</Link>
      <AdminHeader
        title={`${p.lastName} ${p.firstName}`}
        intro={`${p.code} · inscrit le ${formatDayMonth(p.createdAt)}`}
        actions={
          <>
            <Modal trigger={<><IcEdit size={16} /> Modifier</>} triggerClassName="btn-outline btn-sm" title="Modifier la fiche patient" size="lg">
              <PatientForm p={p} />
            </Modal>
            {can(user, "appointments") && p.status === "ACTIVE" && (
              <Link href={`/admin/rendez-vous/nouveau?patient=${p.id}`} className="btn-primary btn-sm"><IcPlus size={16} /> Prendre un rendez-vous</Link>
            )}
          </>
        }
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Informations générales">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Statut</dt><dd>{p.status === "ACTIVE" ? <Pill tone="green">Actif</Pill> : <Pill>Désactivé</Pill>}{p.isDemo && <span className="ml-1"><Pill tone="amber">Démo</Pill></span>}</dd>
            <dt className="text-muted">Naissance</dt><dd>{p.birthDate ? `${formatDayMonth(p.birthDate)} (${age(p.birthDate)} ans)` : "—"}</dd>
            <dt className="text-muted">Sexe</dt><dd>{p.sex === "F" ? "Femme" : p.sex === "M" ? "Homme" : "—"}</dd>
            <dt className="text-muted">Téléphone</dt><dd><a href={`tel:${p.phone}`} className="text-med-700 underline">{formatCiPhone(p.phone)}</a></dd>
            <dt className="text-muted">Email</dt><dd className="[overflow-wrap:anywhere]">{p.email ?? "—"}</dd>
            <dt className="text-muted">Adresse</dt><dd>{p.address ?? "—"}</dd>
            <dt className="text-muted">Urgence</dt><dd>{p.emergencyContact ?? "—"}</dd>
            {p.notes && (<><dt className="text-muted">Remarques</dt><dd>{p.notes}</dd></>)}
          </dl>
          <div className="mt-5 grid grid-cols-4 gap-2 border-t border-line pt-4 text-center">
            {[["RDV", stats.total], ["Terminés", stats.done], ["Absences", stats.noShow], ["Annulés", stats.cancelled]].map(([l, v]) => (
              <div key={l}><p className="text-xl font-bold tabular-nums text-ink">{v}</p><p className="text-xs text-muted">{l}</p></div>
            ))}
          </div>
          <ActionForm action={setPatientStatusAction} confirm={p.status === "ACTIVE" ? "Désactiver cette fiche ? Elle n'apparaîtra plus dans la recherche de l'assistant de rendez-vous." : undefined} className="mt-4">
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="status" value={p.status === "ACTIVE" ? "INACTIVE" : "ACTIVE"} />
            <SubmitButton className="btn-ghost btn-sm" pendingText="…">{p.status === "ACTIVE" ? "Désactiver la fiche" : "Réactiver la fiche"}</SubmitButton>
          </ActionForm>
        </Panel>

        <div className="space-y-5 lg:col-span-2">
          <Panel title={`Rendez-vous à venir (${upcoming.length})`}>
            {upcoming.length === 0 ? <EmptyState title="Aucun rendez-vous à venir" /> : <ul className="-my-2 divide-y divide-line">{upcoming.map((a) => <Row key={a.id} a={a} />)}</ul>}
          </Panel>
          <Panel title={`Rendez-vous passés et annulés (${past.length})`}>
            {past.length === 0 ? <EmptyState title="Aucun historique" /> : <ul className="-my-2 divide-y divide-line">{past.map((a) => <Row key={a.id} a={a} />)}</ul>}
          </Panel>
          <Panel title="Historique administratif">
            {logs.length === 0 ? (
              <p className="text-sm text-muted">Aucune action enregistrée.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {logs.map((l) => (
                  <li key={l.id} className="py-2">
                    <span className="font-semibold">{AUDIT_ACTIONS[l.action] ?? l.action}</span> · {l.entity === "Patient" ? "fiche" : "rendez-vous"}{l.details && ` – ${l.details}`}
                    <span className="block text-xs text-muted">{l.user?.name ?? "Site (en ligne)"} · {formatDateTime(l.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
