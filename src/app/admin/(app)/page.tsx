import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, requireUser } from "@/lib/auth";
import { resolvePeriod, bucketize } from "@/lib/period";
import { addDays, formatDateShort, formatTime, startOfDay } from "@/lib/time";
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from "@/lib/labels";
import { AdminHeader, EmptyState, Panel, StatCard, StatusBadge } from "@/components/admin/ui";
import { PeriodFilter } from "@/components/admin/PeriodFilter";
import { BarList, ColumnChart } from "@/components/admin/charts";
import { IcCalendar, IcCalendarCheck, IcClock, IcDoctor, IcUsers, IcX } from "@/components/admin/icons";

type SP = Promise<{ periode?: string; du?: string; au?: string; refuse?: string }>;

export default async function DashboardPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  // La secrétaire arrive sur son poste de travail (demandes à valider, journée).
  if (user.role === "SECRETARY" && can(user, "appointments") && !sp.refuse && !sp.periode) redirect("/admin/secretariat");
  // Sans accès au tableau de bord : première page autorisée
  if (!can(user, "dashboard")) {
    return <EmptyState title="Bienvenue" text="Utilisez le menu pour accéder à vos modules." />;
  }
  const p = resolvePeriod(sp, "mois");
  const today = startOfDay(new Date());
  const mine = user.role === "DOCTOR" && user.doctorId ? { doctorId: user.doctorId } : {};
  const inPeriod = { ...mine, startAt: { gte: p.from, lt: p.to } };
  // Le graphique couvre au moins 7 jours, même pour « aujourd'hui »
  const chartFrom = p.key === "jour" ? addDays(p.from, -6) : p.from;

  const [patients, todayCount, pending, confirmed, cancelled, doctorsActive, chartAppts, bySpecialty, upcoming, requests, activity, specialties] = await Promise.all([
    db.patient.count({ where: { isDemo: false } }),
    db.appointment.count({ where: { ...mine, status: { notIn: ["CANCELLED", "REFUSED"] }, startAt: { gte: today, lt: addDays(today, 1) } } }),
    db.appointment.count({ where: { ...inPeriod, status: "PENDING" } }),
    db.appointment.count({ where: { ...inPeriod, status: { in: ["CONFIRMED", "ARRIVED", "HONORED"] } } }),
    db.appointment.count({ where: { ...inPeriod, status: { in: ["CANCELLED", "REFUSED"] } } }),
    db.doctor.count({ where: { active: true } }),
    db.appointment.findMany({ where: { ...mine, status: { notIn: ["CANCELLED", "REFUSED"] }, startAt: { gte: chartFrom, lt: p.to } }, select: { startAt: true } }),
    db.appointment.groupBy({ by: ["specialtyId"], where: { ...inPeriod, status: { notIn: ["CANCELLED", "REFUSED"] } }, _count: { _all: true } }),
    db.appointment.findMany({
      where: { ...mine, status: { in: ["PENDING", "CONFIRMED", "ARRIVED"] }, startAt: { gte: new Date() } },
      include: { doctor: true, specialty: true },
      orderBy: { startAt: "asc" },
      take: 7,
    }),
    db.appointment.findMany({ where: { ...mine, channel: "ONLINE" }, include: { doctor: true }, orderBy: { createdAt: "desc" }, take: 6 }),
    can(user, "logs") || user.role !== "DOCTOR" ? db.auditLog.findMany({ include: { user: true }, orderBy: { createdAt: "desc" }, take: 5 }) : [],
    db.specialty.findMany({ select: { id: true, name: true } }),
  ]);

  const specName = new Map(specialties.map((s) => [s.id, s.name]));
  const repartition = bySpecialty.map((r) => ({ label: r.specialtyId ? specName.get(r.specialtyId) ?? "Autre" : "Non précisée", value: r._count._all }));
  const range = `${formatDateShort(p.from)} → ${formatDateShort(addDays(p.to, -1))}`;
  const q = (o: Record<string, string>) => `/admin/rendez-vous?${new URLSearchParams({ du: p.du, au: p.au, ...o })}`;

  return (
    <div>
      {sp.refuse && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Vous n&apos;avez pas accès à cette page avec votre rôle.</p>}
      <AdminHeader
        title={`Bonjour ${user.name.split(" ")[0]}`}
        intro={`${p.label} · ${range}`}
        actions={
          can(user, "appointments") ? (
            <Link href="/admin/rendez-vous?nouveau=1" className="btn-primary btn-sm">+ Nouveau rendez-vous</Link>
          ) : undefined
        }
      />
      <PeriodFilter base="/admin" current={p.key} du={p.du} au={p.au} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Patients" value={patients} hint="Fiches enregistrées" icon={<IcUsers />} href={can(user, "patients") ? "/admin/patients" : undefined} />
        <StatCard label="Aujourd'hui" value={todayCount} hint="Rendez-vous du jour" icon={<IcCalendar />} tone="violet" href={`/admin/planning?vue=jour`} />
        <StatCard label="En attente" value={pending} hint="À confirmer" icon={<IcClock />} tone="amber" href={q({ statut: "PENDING" })} />
        <StatCard label="Confirmés" value={confirmed} hint="Sur la période" icon={<IcCalendarCheck />} tone="green" href={q({ statut: "CONFIRMED" })} />
        <StatCard label="Annulés" value={cancelled} hint="Sur la période" icon={<IcX />} tone="red" href={q({ statut: "CANCELLED" })} />
        <StatCard label="Médecins actifs" value={doctorsActive} icon={<IcDoctor />} href={can(user, ["doctors", "doctorsView"]) ? "/admin/medecins" : undefined} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Panel title="Évolution des rendez-vous" className="xl:col-span-2">
          <ColumnChart data={bucketize(chartAppts.map((a) => a.startAt), chartFrom, p.to)} />
        </Panel>
        <Panel title="Répartition par spécialité">
          <BarList data={repartition} />
        </Panel>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Panel title="Prochains rendez-vous" actions={<Link href="/admin/planning" className="text-sm font-semibold text-med-600 hover:underline">Planning</Link>}>
          {upcoming.length === 0 ? (
            <EmptyState title="Aucun rendez-vous à venir" />
          ) : (
            <ul className="-my-2 divide-y divide-line">
              {upcoming.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/rendez-vous/${a.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                    <span className="w-16 shrink-0 text-center">
                      <span className="block text-xs text-muted capitalize">{formatDateShort(a.startAt).split(" ").slice(0, 2).join(" ")}</span>
                      <span className="block font-bold tabular-nums text-ink">{formatTime(a.startAt)}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{a.lastName} {a.firstName}</span>
                      <span className="block truncate text-xs text-muted">{`${a.doctor.title} ${a.doctor.name}`.trim()}{a.specialty ? ` · ${a.specialty.name}` : ""}</span>
                    </span>
                    <StatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Dernières demandes en ligne" actions={<Link href="/admin/rendez-vous?canal=ONLINE" className="text-sm font-semibold text-med-600 hover:underline">Tout voir</Link>}>
          {requests.length === 0 ? (
            <EmptyState title="Aucune demande en ligne" text="Les réservations faites sur le site apparaîtront ici." />
          ) : (
            <ul className="-my-2 divide-y divide-line">
              {requests.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/rendez-vous/${a.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{a.lastName} {a.firstName}</span>
                      <span className="block truncate text-xs text-muted">
                        Pour le {formatDateShort(a.startAt)} {formatTime(a.startAt)} · reçu le {formatDateShort(a.createdAt)}
                      </span>
                    </span>
                    <StatusBadge status={a.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Activités récentes" actions={can(user, "logs") ? <Link href="/admin/journal" className="text-sm font-semibold text-med-600 hover:underline">Journal</Link> : undefined}>
          {activity.length === 0 ? (
            <EmptyState title="Aucune activité" />
          ) : (
            <ol className="-my-2 divide-y divide-line">
              {activity.map((l) => (
                <li key={l.id} className="py-2.5 text-sm">
                  <p className="truncate text-ink" title={`${AUDIT_ACTIONS[l.action] ?? l.action} · ${AUDIT_ENTITIES[l.entity] ?? l.entity}${l.details ? ` – ${l.details}` : ""}`}>
                    <span className="font-semibold">{AUDIT_ACTIONS[l.action] ?? l.action}</span> · {AUDIT_ENTITIES[l.entity] ?? l.entity}
                    {l.details && <span className="text-muted"> – {l.details.slice(0, 70)}</span>}
                  </p>
                  <p className="text-xs text-muted">{l.user?.name ?? "Site / système"} · {formatDateShort(l.createdAt)} {formatTime(l.createdAt)}</p>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
