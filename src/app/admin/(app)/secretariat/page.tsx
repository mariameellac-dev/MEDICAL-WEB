import Link from "next/link";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { getBookingOptions, toRequestInfo } from "@/lib/admin-data";
import { formatCiPhone } from "@/lib/phone";
import { getSettings, telHref, waHref } from "@/lib/settings";
import { addDays, formatDate, formatDateShort, formatTime, startOfDay, ymd } from "@/lib/time";
import { AdminHeader, EmptyState, Panel, StatCard, StatusBadge, TableWrap } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { AppointmentActions, AppointmentWizard } from "@/components/admin/appointments-client";
import { RequestButton } from "@/components/admin/secretary-client";
import { PatientForm } from "@/components/admin/PatientForm";
import { IcCalendar, IcCalendarCheck, IcClock, IcPhone, IcPlus, IcUser, IcX } from "@/components/admin/icons";
import { setStatusAction } from "../../actions/appointments";

function Quick({ id, status, label, cls }: { id: string; status: string; label: string; cls: string }) {
  return (
    <ActionForm action={setStatusAction} inline>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <SubmitButton className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${cls}`} pendingText="…">{label}</SubmitButton>
    </ActionForm>
  );
}

type SP = Promise<{ medecin?: string }>;

/** Tableau de bord de la secrétaire : demandes à traiter, journée, prochains rendez-vous, activité récente. */
export default async function SecretariatPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm("appointments");
  const sp = await searchParams;
  const now = new Date();
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const scope = user.role === "DOCTOR" ? { doctorId: user.doctorId ?? "—" } : sp.medecin ? { doctorId: sp.medecin } : {};
  const inc = { doctor: true, specialty: true, service: true } as const;

  const [pending, confirmedCount, todayList, cancelledCount, upcoming, recent, opts, s] = await Promise.all([
    db.appointment.findMany({ where: { ...scope, status: "PENDING", startAt: { gte: today } }, include: inc, orderBy: { createdAt: "desc" }, take: 30 }),
    db.appointment.count({ where: { ...scope, status: "CONFIRMED", startAt: { gte: now } } }),
    db.appointment.findMany({ where: { ...scope, status: { notIn: ["CANCELLED", "REFUSED"] }, startAt: { gte: today, lt: tomorrow } }, include: inc, orderBy: { startAt: "asc" } }),
    db.appointment.count({ where: { ...scope, status: { in: ["CANCELLED", "REFUSED"] }, updatedAt: { gte: monthStart } } }),
    db.appointment.findMany({ where: { ...scope, status: "CONFIRMED", startAt: { gte: tomorrow } }, include: inc, orderBy: { startAt: "asc" }, take: 8 }),
    db.appointment.findMany({ where: { ...scope, anonymizedAt: null }, include: inc, orderBy: { updatedAt: "desc" }, take: 10 }),
    getBookingOptions(user),
    getSettings(),
  ]);

  const waiting = todayList.filter((a) => ["PENDING", "CONFIRMED"].includes(a.status) && a.startAt >= now).length;
  const inRoom = todayList.filter((a) => ["ARRIVED", "IN_CONSULTATION"].includes(a.status)).length;
  const late = todayList.filter((a) => ["PENDING", "CONFIRMED"].includes(a.status) && a.startAt < now).length;
  const lite = (a: (typeof todayList)[number]) => ({ id: a.id, status: a.status, doctorId: a.doctorId, date: ymd(a.startAt), time: formatTime(a.startAt), reason: a.reason ?? "", patient: `${a.lastName} ${a.firstName}`, future: a.startAt > now });
  const doc = (d: { title: string; name: string }) => `${d.title} ${d.name}`.trim();
  const remind = (a: (typeof upcoming)[number]) =>
    `Bonjour ${a.firstName}, la ${s.shortName} vous rappelle votre rendez-vous demain à ${formatTime(a.startAt)} avec ${doc(a.doctor)}. En cas d'empêchement, merci de nous prévenir au ${s.phone}.`;

  return (
    <div>
      <AdminHeader
        title="Tableau de bord"
        intro={<span className="first-letter:uppercase">{formatDate(now)}</span>}
        actions={
          <>
            {can(user, "patients") && (
              <Modal trigger={<><IcUser size={16} /> Nouveau patient</>} triggerClassName="btn-outline btn-sm" title="Ajouter un patient" size="lg">
                <PatientForm />
              </Modal>
            )}
            <Modal trigger={<><IcPlus size={16} /> Nouveau rendez-vous</>} title="Nouveau rendez-vous" description="Patient, consultation, créneau libre, puis confirmation." size="lg">
              <AppointmentWizard {...opts} />
            </Modal>
          </>
        }
      />

      {user.role !== "DOCTOR" && opts.doctors.length > 1 && (
        <nav aria-label="Filtrer par médecin" className="no-print mb-5 flex gap-1 overflow-x-auto pb-1">
          {[{ id: "", name: "Tous les médecins" }, ...opts.doctors].map((d) => (
            <Link
              key={d.id}
              href={d.id ? `/admin/secretariat?medecin=${d.id}` : "/admin/secretariat"}
              aria-current={(sp.medecin ?? "") === d.id ? "page" : undefined}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${(sp.medecin ?? "") === d.id ? "bg-med-600 text-white" : "bg-white text-ink/75 ring-1 ring-line hover:bg-med-50"}`}
            >
              {d.name}
            </Link>
          ))}
        </nav>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Demandes en attente" value={pending.length} hint={pending.length ? "À traiter en priorité" : "Tout est à jour"} icon={<IcClock size={18} />} tone={pending.length ? "amber" : "green"} href="/admin/rendez-vous?statut=PENDING&quand=avenir" />
        <StatCard label="Rendez-vous confirmés" value={confirmedCount} hint="À venir" icon={<IcCalendarCheck size={18} />} tone="green" href="/admin/rendez-vous?statut=CONFIRMED&quand=avenir" />
        <StatCard label="Rendez-vous du jour" value={todayList.length} hint={`${inRoom} en salle · ${waiting} à venir`} icon={<IcCalendar size={18} />} href={`/admin/rendez-vous?du=${ymd(today)}&au=${ymd(today)}`} />
        <StatCard label="Annulés / refusés" value={cancelledCount} hint="Ce mois-ci" icon={<IcX size={18} />} tone="red" href="/admin/rendez-vous?statut=CANCELLED&quand=tous" />
      </div>

      {/* ------------------------------------------------ Dernières demandes reçues */}
      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">
            Dernières demandes reçues {pending.length > 0 && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-sm text-amber-800">{pending.length} en attente</span>}
          </h2>
          <Link href="/admin/rendez-vous?statut=PENDING&quand=avenir" className="btn-ghost btn-sm">Toutes les demandes</Link>
        </div>
        {pending.length === 0 ? (
          <div className="card">
            <EmptyState title="Aucune demande en attente" text={s.autoConfirm === "false" ? "Les demandes envoyées depuis le site apparaîtront ici." : "Les réservations du site sont confirmées automatiquement (Paramètres › Rendez-vous)."} />
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {pending.map((a) => {
              const r = toRequestInfo(a);
              return (
                <li key={a.id} className="card flex flex-col border-l-4 border-l-amber-400 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-base font-bold text-ink">{r.patient}</p>
                    <span className="shrink-0 text-xs text-muted">{r.received}</span>
                  </div>
                  <a href={telHref(a.phone)} className="mt-0.5 inline-flex items-center gap-1 text-sm text-med-700 hover:underline"><IcPhone size={14} /> {formatCiPhone(a.phone)}</a>
                  <p className="mt-3 text-sm"><span className="font-semibold capitalize">{formatDateShort(a.startAt)} · {formatTime(a.startAt)}</span> <span className="text-muted">avec</span> {r.doctor}</p>
                  <p className="truncate text-sm text-muted">{r.specialty ?? "—"}{r.reason ? ` · ${r.reason}` : ""}</p>
                  <RequestButton r={r} doctors={opts.doctors} className="btn-primary btn-sm mt-4 w-full">Traiter la demande</RequestButton>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-8 grid gap-5 xl:grid-cols-3">
        {/* ------------------------------------------------ Rendez-vous du jour */}
        <Panel title={`Rendez-vous du jour (${todayList.length})`} className="xl:col-span-2" actions={<Link href="/admin/planning?vue=jour" className="btn-ghost btn-sm">Planning du jour</Link>}>
          {late > 0 && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{late} patient(s) attendu(s) pas encore marqué(s) : indiquez « Arrivé » ou « Absent ».</p>}
          {todayList.length === 0 ? (
            <EmptyState title="Aucun rendez-vous aujourd'hui" />
          ) : (
            <ul className="-my-2 divide-y divide-line">
              {todayList.map((a) => {
                const isLate = ["PENDING", "CONFIRMED"].includes(a.status) && a.startAt < now;
                return (
                  <li key={a.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 ${a.status === "HONORED" || a.status === "NO_SHOW" ? "opacity-60" : ""}`}>
                    <span className={`w-12 shrink-0 text-base font-bold tabular-nums ${isLate ? "text-amber-700" : "text-ink"}`}>{formatTime(a.startAt)}</span>
                    <span className="min-w-0 flex-1">
                      <Link href={`/admin/rendez-vous/${a.id}`} className="block truncate font-semibold text-ink hover:text-med-700">{a.lastName} {a.firstName}</Link>
                      <span className="block truncate text-xs text-muted">{doc(a.doctor)}{a.reason ? ` · ${a.reason}` : ""}</span>
                    </span>
                    <StatusBadge status={a.status} />
                    <span className="flex flex-wrap items-center gap-1">
                      {a.status === "PENDING" && <RequestButton r={toRequestInfo(a)} doctors={opts.doctors} className="rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200">Traiter</RequestButton>}
                      {["PENDING", "CONFIRMED"].includes(a.status) && <Quick id={a.id} status="ARRIVED" label="Arrivé" cls="bg-violet-50 text-violet-700 hover:bg-violet-100" />}
                      {["CONFIRMED", "ARRIVED"].includes(a.status) && <Quick id={a.id} status="IN_CONSULTATION" label="En consultation" cls="bg-sky-50 text-sky-700 hover:bg-sky-100" />}
                      {["ARRIVED", "IN_CONSULTATION"].includes(a.status) && <Quick id={a.id} status="HONORED" label="Terminé" cls="bg-mint-50 text-mint-700 hover:bg-mint-100" />}
                      {["PENDING", "CONFIRMED"].includes(a.status) && a.startAt < now && <Quick id={a.id} status="NO_SHOW" label="Absent" cls="bg-orange-50 text-orange-700 hover:bg-orange-100" />}
                      <AppointmentActions a={lite(a)} doctors={opts.doctors} />
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {/* ------------------------------------------------ Prochains rendez-vous */}
        <Panel title="Prochains rendez-vous" actions={<Link href="/admin/rendez-vous?statut=CONFIRMED&quand=avenir" className="btn-ghost btn-sm">Tout voir</Link>}>
          {upcoming.length === 0 ? (
            <EmptyState title="Aucun rendez-vous confirmé à venir" />
          ) : (
            <ul className="-my-2 divide-y divide-line">
              {upcoming.map((a) => {
                const isTomorrow = ymd(a.startAt) === ymd(tomorrow);
                return (
                  <li key={a.id} className="flex items-center gap-2 py-2 text-sm">
                    <span className="w-24 shrink-0"><span className="block font-semibold capitalize">{isTomorrow ? "Demain" : formatDateShort(a.startAt)}</span><span className="tabular-nums text-muted">{formatTime(a.startAt)}</span></span>
                    <Link href={`/admin/rendez-vous/${a.id}`} className="min-w-0 flex-1 hover:opacity-80">
                      <span className="block truncate font-semibold text-ink">{a.lastName} {a.firstName}</span>
                      <span className="block truncate text-xs text-muted">{doc(a.doctor)}</span>
                    </Link>
                    {isTomorrow && (
                      <a href={waHref(a.phone, remind(a))} target="_blank" rel="noreferrer" title="Rappel WhatsApp" className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-mint-700 hover:bg-mint-50">Rappel</a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      {/* ------------------------------------------------ Rendez-vous récents */}
      <h2 className="mb-3 mt-8 text-lg font-bold text-ink">Rendez-vous récents</h2>
      <TableWrap>
        {recent.length === 0 ? (
          <EmptyState title="Aucun rendez-vous" />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Réf.</th><th>Patient</th><th>Médecin</th><th>Date du RDV</th><th>Heure</th><th>Demande reçue le</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {recent.map((a) => (
                <tr key={a.id} className={a.status === "PENDING" ? "bg-amber-50/50" : ""}>
                  <td className="font-mono text-xs text-muted">{a.id.slice(-6).toUpperCase()}</td>
                  <td><Link href={`/admin/rendez-vous/${a.id}`} className="font-semibold text-ink hover:text-med-700 hover:underline">{a.lastName} {a.firstName}</Link></td>
                  <td className="whitespace-nowrap">{doc(a.doctor)}</td>
                  <td className="whitespace-nowrap capitalize">{formatDateShort(a.startAt)}</td>
                  <td className="font-semibold tabular-nums">{formatTime(a.startAt)}</td>
                  <td className="whitespace-nowrap text-muted tabular-nums"><span className="capitalize">{formatDateShort(a.createdAt)}</span> à {formatTime(a.createdAt)}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td className="whitespace-nowrap text-right">
                    {a.status === "PENDING" && a.startAt > now && (
                      <RequestButton r={toRequestInfo(a)} doctors={opts.doctors} className="mr-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200">Traiter</RequestButton>
                    )}
                    <AppointmentActions a={lite(a)} doctors={opts.doctors} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}
