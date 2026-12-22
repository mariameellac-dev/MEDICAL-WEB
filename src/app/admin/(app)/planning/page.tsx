import Link from "next/link";
import { db } from "@/lib/db";
import { requirePerm, can } from "@/lib/auth";
import { getBookingOptions } from "@/lib/admin-data";
import { getDoctorAvailability } from "@/lib/slots";
import { addDays, addMinutes, formatDate, formatTime, hmToMinutes, minutesToHm, parseYmd, startOfDay, startOfWeek, ymd } from "@/lib/time";
import { formatCiPhone } from "@/lib/phone";
import { BLOCK_KINDS } from "@/lib/labels";
import { AdminHeader, EmptyState, STATUS_META, StatusBadge, Tabs } from "@/components/admin/ui";
import { Modal } from "@/components/admin/ActionForm";
import { AppointmentActions } from "@/components/admin/appointments-client";
import { WeekGrid } from "@/components/admin/WeekGrid";
import { BlockForm } from "@/components/admin/BlockForm";
import { IcBlock, IcChevronLeft, IcChevronRight, IcPlus } from "@/components/admin/icons";

type SP = Promise<{ medecin?: string; date?: string; vue?: string }>;
type View = "jour" | "semaine" | "mois";

export default async function PlanningPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm("planning");
  const sp = await searchParams;
  const opts = await getBookingOptions(user);
  const doctors = await db.doctor.findMany({
    where: { active: true, ...(user.role === "DOCTOR" && user.doctorId ? { id: user.doctorId } : {}) },
    orderBy: { order: "asc" },
    include: { schedules: true },
  });
  const view: View = sp.vue === "jour" || sp.vue === "mois" ? sp.vue : "semaine";
  const date = parseYmd(sp.date ?? "") ?? startOfDay(new Date());
  const pick = doctors.find((d) => d.id === sp.medecin);
  // Par défaut : tous les médecins (le médecin connecté ne voit que son planning).
  const doctorId = pick ? pick.id : user.role === "DOCTOR" ? doctors[0]?.id ?? "" : "tous";
  const doctor = doctors.find((d) => d.id === doctorId);

  let from: Date, to: Date;
  if (view === "jour") [from, to] = [date, addDays(date, 1)];
  else if (view === "semaine") [from, to] = [startOfWeek(date), addDays(startOfWeek(date), 7)];
  else {
    from = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
    to = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  }
  const docFilter = doctor ? { doctorId: doctor.id } : {};

  const [appts, blocks, avail] = await Promise.all([
    db.appointment.findMany({ where: { ...docFilter, anonymizedAt: null, startAt: { gte: from, lt: to } }, include: { doctor: true, specialty: true }, orderBy: { startAt: "asc" } }),
    db.unavailability.findMany({
      where: { ...(doctor ? { OR: [{ doctorId: doctor.id }, { doctorId: null }] } : {}), startAt: { lt: to }, endAt: { gt: from } },
      include: { doctor: true },
      orderBy: { startAt: "asc" },
    }),
    doctor && view !== "mois" ? getDoctorAvailability(doctor.id, from, view === "jour" ? 1 : 7, { minLeadMinutes: 0 }) : null,
  ]);

  const step = view === "jour" ? 1 : view === "semaine" ? 7 : 0;
  const shift = (n: number) => (view === "mois" ? new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + n, 1)) : addDays(date, n * step));
  const q = (o: Partial<{ medecin: string; date: string; vue: string }>) => `/admin/planning?${new URLSearchParams({ medecin: doctorId, date: ymd(date), vue: view, ...o })}`;
  const today = ymd(startOfDay(new Date()));
  const title =
    view === "jour" ? formatDate(date) : view === "semaine" ? `Semaine du ${formatDate(from)}` : new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "long", year: "numeric" }).format(from);
  const active = appts.filter((a) => !["CANCELLED", "REFUSED"].includes(a.status));

  return (
    <div>
      <AdminHeader
        title="Planning"
        intro={`${active.length} rendez-vous${doctor ? ` · ${doctor.title} ${doctor.name}`.trimEnd() : " · tous les médecins"}. Les créneaux réservés ou bloqués ne sont plus proposés sur le site.`}
        actions={
          <>
            <Modal trigger={<><IcBlock size={16} /> Bloquer / congé</>} triggerClassName="btn-outline btn-sm" title="Bloquer une période" description="Créneau, pause, congé, jour férié ou fermeture." size="md">
              <BlockForm doctors={doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim() }))} defaultDoctorId={doctor?.id ?? ""} defaultDate={ymd(date)} lockDoctor={user.role === "DOCTOR"} />
            </Modal>
            {can(user, "appointments") && (
              <Link href={`/admin/rendez-vous/nouveau?medecin=${doctor?.id ?? ""}&date=${ymd(date)}`} className="btn-primary btn-sm"><IcPlus size={16} /> Rendez-vous</Link>
            )}
          </>
        }
      />
      <Tabs
        current="planning"
        items={[
          { key: "planning", label: "Calendrier", href: "/admin/planning" },
          { key: "blocages", label: "Blocages, pauses et congés", href: "/admin/planning/blocages" },
          ...(can(user, ["doctors", "doctorsView"]) ? [{ key: "horaires", label: "Horaires de travail", href: "/admin/medecins" }] : []),
        ]}
      />

      {/* Barre d'outils */}
      <div className="no-print card mb-4 flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
        <form className="flex flex-wrap items-center gap-2" action="/admin/planning">
          <input type="hidden" name="vue" value={view} />
          <input type="hidden" name="date" value={ymd(date)} />
          {user.role !== "DOCTOR" && (
            <>
              <label htmlFor="pl-med" className="sr-only">Médecin</label>
              <select id="pl-med" name="medecin" defaultValue={doctorId} className="input min-h-10 w-auto py-1.5 text-sm">
                <option value="tous">Tous les médecins</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{`${d.title} ${d.name}`.trim()}</option>)}
              </select>
              <button type="submit" className="btn-outline btn-sm">Afficher</button>
            </>
          )}
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-line bg-white p-0.5 text-sm font-semibold">
            {(["jour", "semaine", "mois"] as View[]).map((v) => (
              <Link key={v} href={q({ vue: v })} className={`rounded-md px-3 py-1.5 capitalize ${view === v ? "bg-med-600 text-white" : "text-ink/75 hover:bg-med-50"}`}>
                {v}
              </Link>
            ))}
          </div>
          <Link href={q({ date: ymd(shift(-1)) })} className="flex size-9 items-center justify-center rounded-lg border border-line bg-white hover:bg-med-50" aria-label="Précédent"><IcChevronLeft /></Link>
          <Link href={q({ date: today })} className="btn-outline btn-sm">Aujourd&apos;hui</Link>
          <Link href={q({ date: ymd(shift(1)) })} className="flex size-9 items-center justify-center rounded-lg border border-line bg-white hover:bg-med-50" aria-label="Suivant"><IcChevronRight /></Link>
        </div>
      </div>

      <h2 className="mb-3 text-lg font-bold capitalize text-ink">{title}</h2>

      {view === "jour" && <DayView date={date} doctor={doctor} appts={appts} blocks={blocks} free={avail?.days[ymd(date)] ?? []} doctors={opts.doctors} />}

      {view === "semaine" && doctor && (() => {
        const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(from, i)));
        const ranges = doctor.schedules.map((s) => [hmToMinutes(s.startTime), s.endTime === "00:00" ? 1440 : hmToMinutes(s.endTime)]);
        const minM = Math.min(8 * 60, ...ranges.map((r) => r[0]), ...appts.map((a) => a.startAt.getUTCHours() * 60));
        const maxM = Math.max(18 * 60, ...ranges.map((r) => r[1]), ...appts.map((a) => a.endAt.getUTCHours() * 60 + a.endAt.getUTCMinutes()));
        const gridStep = doctor.consultDuration >= 15 && doctor.consultDuration <= 60 ? doctor.consultDuration : 30;
        const fromM = Math.floor(minM / gridStep) * gridStep;
        const toM = Math.min(1440, Math.ceil(maxM / gridStep) * gridStep);
        return (
          <>
            <WeekGrid
              days={days}
              from={fromM}
              to={toM}
              step={gridStep}
              doctorId={doctor.id}
              today={today}
              free={avail?.days ?? {}}
              appts={appts.map((a) => ({ id: a.id, date: ymd(a.startAt), start: a.startAt.getUTCHours() * 60 + a.startAt.getUTCMinutes(), duration: Math.round((a.endAt.getTime() - a.startAt.getTime()) / 60000), patient: `${a.lastName} ${a.firstName}`, status: a.status }))}
              blocks={days.flatMap((d) => {
                const day = parseYmd(d)!;
                return blocks
                  .filter((b) => b.startAt < addDays(day, 1) && b.endAt > day)
                  .map((b) => ({
                    date: d,
                    start: b.startAt <= day ? 0 : b.startAt.getUTCHours() * 60 + b.startAt.getUTCMinutes(),
                    end: b.endAt >= addDays(day, 1) ? 1440 : b.endAt.getUTCHours() * 60 + b.endAt.getUTCMinutes(),
                    label: `${BLOCK_KINDS[b.kind] ?? "Bloqué"}${b.reason ? ` – ${b.reason}` : ""}`,
                  }));
              })}
            />
            <Legend />
            <p className="mt-1 text-xs text-muted">Astuce : glissez un rendez-vous sur un autre créneau pour le déplacer. Cliquez un créneau vert pour ajouter un rendez-vous.</p>
          </>
        );
      })()}
      {view === "semaine" && !doctor && (doctors.length === 0 ? <EmptyState title="Aucun médecin actif" /> : <WeekAgenda from={from} appts={appts} blocks={blocks} today={today} q={q} />)}

      {view === "mois" && <MonthView from={from} to={to} appts={appts} blocks={blocks} q={q} today={today} />}
    </div>
  );
}

function Legend() {
  return (
    <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
      {Object.entries(STATUS_META).map(([k, m]) => (
        <span key={k} className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${m.dot}`} />{m.label}</span>
      ))}
      <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm border border-dashed border-mint-500 bg-mint-50" />Libre</span>
      <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-amber-200" />Bloqué / congé</span>
    </p>
  );
}

type Appt = Awaited<ReturnType<typeof db.appointment.findMany<{ include: { doctor: true; specialty: true } }>>>[number];
type Block = { id: string; startAt: Date; endAt: Date; reason: string; kind: string; doctorId: string | null; doctor: { name: string; title: string } | null };
type Doc = { id: string; title: string; name: string; consultDuration: number; schedules: { weekday: number; startTime: string; endTime: string }[] };

function DayView({ date, doctor, appts, blocks, free, doctors }: { date: Date; doctor?: Doc; appts: Appt[]; blocks: Block[]; free: string[]; doctors: { id: string; name: string; specialtyIds: string[]; duration: number }[] }) {
  const rows = new Map<string, { time: string; appts: Appt[]; free: boolean; blocked?: Block }>();
  if (doctor) {
    for (const s of doctor.schedules.filter((x) => x.weekday === date.getUTCDay())) {
      const end = s.endTime === "00:00" ? 1440 : hmToMinutes(s.endTime);
      for (let m = hmToMinutes(s.startTime); m + doctor.consultDuration <= end; m += doctor.consultDuration) {
        const start = addMinutes(date, m);
        const endAt = addMinutes(start, doctor.consultDuration);
        const blocked = blocks.find((b) => b.startAt < endAt && start < b.endAt);
        rows.set(minutesToHm(m), { time: minutesToHm(m), appts: [], free: free.includes(minutesToHm(m)), blocked });
      }
    }
  }
  for (const a of appts) {
    const t = formatTime(a.startAt);
    const r = rows.get(t) ?? { time: t, appts: [], free: false };
    r.appts.push(a);
    r.free = false;
    rows.set(t, r);
  }
  const list = [...rows.values()].sort((a, b) => a.time.localeCompare(b.time));
  const now = new Date();

  return (
    <div className="space-y-4">
      {blocks.length > 0 && (
        <ul className="space-y-2">
          {blocks.map((b) => (
            <li key={b.id} className="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
              <strong>{BLOCK_KINDS[b.kind] ?? "Bloqué"}</strong> {b.doctor ? `(${`${b.doctor.title} ${b.doctor.name}`.trim()})` : "(toute la clinique)"} : {formatTime(b.startAt)} → {ymd(b.endAt) === ymd(date) ? formatTime(b.endAt) : "fin de journée"}
              {b.reason && ` – ${b.reason}`}
            </li>
          ))}
        </ul>
      )}
      {list.length === 0 ? (
        <div className="card"><EmptyState title="Aucune consultation ce jour" text={doctor ? "Ce médecin ne consulte pas ce jour-là." : undefined} /></div>
      ) : (
        <ol className="card divide-y divide-line overflow-hidden">
          {list.map((r) => {
            const isPast = new Date(`${ymd(date)}T${r.time}:00.000Z`) < now;
            return (
              <li key={r.time} className="flex gap-3 px-3 py-3 sm:px-4">
                <span className={`w-14 shrink-0 pt-1 text-sm font-bold tabular-nums ${isPast ? "text-muted" : "text-ink"}`}>{r.time}</span>
                <div className="min-w-0 flex-1 space-y-2">
                  {r.appts.map((a) => (
                    <div key={a.id} className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line p-3 ${a.status === "CANCELLED" ? "bg-gray-50 opacity-70" : "bg-white"}`}>
                      <div className="min-w-0">
                        <Link href={`/admin/rendez-vous/${a.id}`} className="font-semibold text-ink hover:text-med-700 hover:underline">{a.lastName} {a.firstName}</Link>
                        <p className="text-sm text-muted">
                          <a href={`tel:${a.phone}`} className="hover:text-med-700">{formatCiPhone(a.phone)}</a>
                          {!doctor && ` · ${a.doctor.title} ${a.doctor.name}`}
                          {a.reason && ` · ${a.reason}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge status={a.status} />
                        <AppointmentActions doctors={doctors} a={{ id: a.id, status: a.status, doctorId: a.doctorId, date: ymd(a.startAt), time: formatTime(a.startAt), reason: a.reason ?? "", patient: `${a.lastName} ${a.firstName}`, future: a.startAt > now }} />
                      </div>
                    </div>
                  ))}
                  {r.appts.length === 0 && r.blocked && <span className="block pt-1 text-sm text-amber-800">{BLOCK_KINDS[r.blocked.kind] ?? "Bloqué"}</span>}
                  {r.appts.length === 0 && !r.blocked && doctor && (isPast || !r.free ? (
                    <span className="block pt-1 text-sm text-muted">—</span>
                  ) : (
                    <Link href={`/admin/rendez-vous/nouveau?medecin=${doctor.id}&date=${ymd(date)}&heure=${r.time}`} className="flex min-h-10 items-center rounded-xl border border-dashed border-mint-200 bg-mint-50/50 px-3 text-sm text-mint-700 hover:bg-mint-100">
                      Libre · + ajouter un rendez-vous
                    </Link>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** Semaine, tous médecins : une colonne par jour avec les rendez-vous (heure, patient, médecin, statut). */
function WeekAgenda({ from, appts, blocks, today, q }: { from: Date; appts: Appt[]; blocks: Block[]; today: string; q: (o: Record<string, string>) => string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((d) => {
          const key = ymd(d);
          const list = appts.filter((a) => ymd(a.startAt) === key && !["CANCELLED", "REFUSED"].includes(a.status));
          const dayBlocks = blocks.filter((b) => b.startAt < addDays(d, 1) && b.endAt > d);
          return (
            <section key={key} className={`card flex min-h-40 flex-col p-2.5 ${key === today ? "ring-2 ring-med-300" : ""}`}>
              <Link href={q({ vue: "jour", date: key })} className="mb-2 flex items-baseline justify-between gap-2 rounded-md px-1 hover:bg-med-50">
                <span className="text-sm font-bold text-ink first-letter:uppercase">{new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(d)}</span>
                <span className="text-xs text-muted">{list.length ? `${list.length} RDV` : ""}</span>
              </Link>
              <ul className="space-y-1.5">
                {dayBlocks.map((b) => (
                  <li key={b.id} className="rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-900">
                    {BLOCK_KINDS[b.kind] ?? "Bloqué"}{b.doctor ? ` · ${`${b.doctor.title} ${b.doctor.name}`.trim()}` : " · Toute la clinique"}
                  </li>
                ))}
                {list.map((a) => (
                  <li key={a.id}>
                    <Link href={`/admin/rendez-vous/${a.id}`} className="block rounded-lg border border-line bg-white px-2 py-1.5 text-xs hover:border-med-300 hover:bg-med-50">
                      <span className="flex items-center gap-1.5 font-semibold text-ink">
                        <span className={`size-2 shrink-0 rounded-full ${STATUS_META[a.status as keyof typeof STATUS_META]?.dot ?? "bg-gray-400"}`} />
                        {formatTime(a.startAt)}
                      </span>
                      <span className="mt-0.5 block truncate font-medium text-ink" title={`${a.lastName} ${a.firstName}`}>{a.lastName} {a.firstName}</span>
                      <span className="mt-0.5 block truncate text-muted">{a.doctor ? `${a.doctor.title} ${a.doctor.name}`.trim() : a.specialty?.name ?? ""}</span>
                    </Link>
                  </li>
                ))}
                {list.length === 0 && dayBlocks.length === 0 && <li className="px-1 text-xs text-muted">Aucun rendez-vous</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <Legend />
      <p className="mt-1 text-xs text-muted">Choisissez un médecin pour voir ses créneaux libres et déplacer un rendez-vous par glisser-déposer.</p>
    </>
  );
}

function MonthView({ from, to, appts, blocks, q, today }: { from: Date; to: Date; appts: Appt[]; blocks: Block[]; q: (o: Record<string, string>) => string; today: string }) {
  const lead = (from.getUTCDay() + 6) % 7;
  const n = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  const cells = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => addDays(from, i))];
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-line bg-med-50 text-center text-xs font-bold text-med-900">
        {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => <span key={d} className="py-2">{d}</span>)}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} className="min-h-20 border-r border-b border-line bg-gray-50/50 sm:min-h-28" />;
          const key = ymd(d);
          const dayAppts = appts.filter((a) => ymd(a.startAt) === key && !["CANCELLED", "REFUSED"].includes(a.status));
          const pending = dayAppts.filter((a) => a.status === "PENDING").length;
          const blocked = blocks.some((b) => b.startAt < addDays(d, 1) && b.endAt > d);
          return (
            <Link key={key} href={q({ vue: "jour", date: key })} className={`min-h-20 border-r border-b border-line p-1.5 hover:bg-med-50 sm:min-h-28 sm:p-2 ${key === today ? "bg-med-50/60" : ""}`}>
              <span className={`flex size-6 items-center justify-center rounded-full text-xs font-bold ${key === today ? "bg-med-600 text-white" : "text-ink"}`}>{d.getUTCDate()}</span>
              {dayAppts.length > 0 && <span className="mt-1 block truncate rounded bg-med-100 px-1 text-[0.68rem] font-semibold text-med-800 sm:text-xs">{dayAppts.length} RDV</span>}
              {pending > 0 && <span className="mt-0.5 block truncate rounded bg-amber-100 px-1 text-[0.68rem] font-semibold text-amber-800 sm:text-xs">{pending} à confirmer</span>}
              {blocked && <span className="mt-0.5 block truncate rounded bg-amber-50 px-1 text-[0.68rem] text-amber-900 sm:text-xs">Bloqué</span>}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
