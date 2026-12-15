import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addDays, addMinutes, formatDate, formatDateShort, hmToMinutes, minutesToHm, parseYmd, startOfDay, startOfWeek, ymd } from "@/lib/time";
import { formatCiPhone } from "@/lib/phone";
import { AdminHeader, ChannelBadge, STATUS_META, StatusBadge } from "@/components/admin/ui";
import { StatusButtons } from "@/components/admin/StatusButtons";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";

type SP = Promise<{ medecin?: string; date?: string; vue?: string; refuse?: string; cree?: string }>;

export default async function AgendaPage({ searchParams }: { searchParams: SP }) {
  await requireUser();
  const sp = await searchParams;
  const doctors = await db.doctor.findMany({ where: { active: true }, orderBy: { order: "asc" }, include: { schedules: true } });
  const view = sp.vue === "semaine" ? "semaine" : "jour";
  const date = parseYmd(sp.date ?? "") ?? startOfDay(new Date());
  const doctorId = sp.medecin === "tous" ? "tous" : doctors.find((d) => d.id === sp.medecin)?.id ?? doctors[0]?.id ?? "tous";
  const doctor = doctors.find((d) => d.id === doctorId);

  const from = view === "semaine" ? startOfWeek(date) : date;
  const to = addDays(from, view === "semaine" ? 7 : 1);
  const doctorFilter = doctorId === "tous" ? {} : { doctorId };

  const [appts, blocks] = await Promise.all([
    db.appointment.findMany({
      where: { ...doctorFilter, startAt: { gte: from, lt: to } },
      include: { doctor: true, specialty: true },
      orderBy: { startAt: "asc" },
    }),
    db.unavailability.findMany({
      where: { ...(doctorId === "tous" ? {} : { OR: [{ doctorId }, { doctorId: null }] }), startAt: { lt: to }, endAt: { gt: from } },
      include: { doctor: true },
    }),
  ]);

  const q = (o: Partial<{ medecin: string; date: string; vue: string }>) => {
    const p = new URLSearchParams({ medecin: doctorId, date: ymd(date), vue: view, ...o });
    return `/admin?${p}`;
  };
  const step = view === "semaine" ? 7 : 1;
  const today = ymd(startOfDay(new Date()));
  const active = appts.filter((a) => a.status !== "CANCELLED");

  return (
    <div>
      {sp.refuse && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Cette page est réservée aux administrateurs.</p>}
      {sp.cree && <p className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">Rendez-vous créé.</p>}
      <AdminHeader
        title="Agenda"
        intro={`${active.length} rendez-vous ${view === "semaine" ? "cette semaine" : "ce jour"}${doctor ? ` · ${doctor.title} ${doctor.name}`.trimEnd() : ""}`}
        actions={
          <Link href={`/admin/rendez-vous/nouveau?medecin=${doctor?.id ?? ""}&date=${ymd(date)}`} className="btn-primary btn-sm">
            + Nouveau rendez-vous
          </Link>
        }
      />

      {/* Barre d'outils */}
      <div className="card mb-5 flex flex-col gap-3 p-3 md:flex-row md:items-center md:justify-between">
        <form className="flex flex-wrap items-center gap-2" action="/admin">
          <input type="hidden" name="vue" value={view} />
          <label htmlFor="medecin" className="sr-only">Médecin</label>
          <select id="medecin" name="medecin" defaultValue={doctorId} className="input min-h-10 w-auto py-1.5 text-sm">
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>{`${d.title} ${d.name}`.trim()}</option>
            ))}
            {view === "jour" && <option value="tous">Tous les médecins</option>}
          </select>
          <label htmlFor="date" className="sr-only">Date</label>
          <input id="date" type="date" name="date" defaultValue={ymd(date)} className="input min-h-10 w-auto py-1.5 text-sm" />
          <button type="submit" className="btn-outline btn-sm">Afficher</button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-line bg-white p-0.5 text-sm font-semibold">
            <Link href={q({ vue: "jour", medecin: doctorId })} className={`rounded-full px-3 py-1.5 ${view === "jour" ? "bg-royal-600 text-white" : "text-royal-700"}`}>Jour</Link>
            <Link href={q({ vue: "semaine", medecin: doctorId === "tous" ? doctors[0]?.id ?? "" : doctorId })} className={`rounded-full px-3 py-1.5 ${view === "semaine" ? "bg-royal-600 text-white" : "text-royal-700"}`}>Semaine</Link>
          </div>
          <Link href={q({ date: ymd(addDays(date, -step)) })} className="flex size-10 items-center justify-center rounded-full border border-line bg-white hover:bg-royal-50" aria-label="Précédent"><ChevronLeftIcon /></Link>
          <Link href={q({ date: today })} className="btn-outline btn-sm">Aujourd&apos;hui</Link>
          <Link href={q({ date: ymd(addDays(date, step)) })} className="flex size-10 items-center justify-center rounded-full border border-line bg-white hover:bg-royal-50" aria-label="Suivant"><ChevronRightIcon /></Link>
        </div>
      </div>

      <h2 className="mb-3 text-lg first-letter:uppercase">
        {view === "semaine" ? `Semaine du ${formatDate(from)}` : formatDate(date)}
      </h2>

      {view === "jour" ? (
        <DayView date={date} doctor={doctor} appts={appts} blocks={blocks} />
      ) : (
        <WeekView from={from} doctor={doctor!} appts={appts} blocks={blocks} q={q} />
      )}
    </div>
  );
}

type Appt = Awaited<ReturnType<typeof db.appointment.findMany<{ include: { doctor: true; specialty: true } }>>>[number];
type Block = { id: string; startAt: Date; endAt: Date; reason: string; doctorId: string | null; doctor: { name: string; title: string } | null };
type Doc = { id: string; title: string; name: string; consultDuration: number; schedules: { weekday: number; startTime: string; endTime: string }[] };

function DayView({ date, doctor, appts, blocks }: { date: Date; doctor?: Doc; appts: Appt[]; blocks: Block[] }) {
  // Lignes : créneaux théoriques du médecin + RDV existants (y compris hors horaires)
  const rows = new Map<string, { time: string; appts: Appt[]; free: boolean; blocked?: Block }>();
  if (doctor) {
    for (const s of doctor.schedules.filter((x) => x.weekday === date.getUTCDay())) {
      const end = s.endTime === "00:00" ? 1440 : hmToMinutes(s.endTime);
      for (let m = hmToMinutes(s.startTime); m + doctor.consultDuration <= end; m += doctor.consultDuration) {
        const start = addMinutes(date, m);
        const endAt = addMinutes(start, doctor.consultDuration);
        const blocked = blocks.find((b) => b.startAt < endAt && start < b.endAt);
        rows.set(minutesToHm(m), { time: minutesToHm(m), appts: [], free: true, blocked });
      }
    }
  }
  for (const a of appts) {
    const t = a.startAt.toISOString().slice(11, 16);
    const r = rows.get(t) ?? { time: t, appts: [], free: false };
    r.appts.push(a);
    if (a.status !== "CANCELLED") r.free = false;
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
              <strong>Bloqué</strong> {b.doctor ? `(${b.doctor.title} ${b.doctor.name})`.replace("( ", "(") : "(toute la clinique)"} :{" "}
              {b.startAt.toISOString().slice(11, 16)} → {b.endAt.toISOString().slice(0, 10) === ymd(date) ? b.endAt.toISOString().slice(11, 16) : formatDateShort(b.endAt)}
              {b.reason && ` – ${b.reason}`}
            </li>
          ))}
        </ul>
      )}
      {list.length === 0 ? (
        <div className="card p-8 text-center text-muted">
          Aucune consultation prévue ce jour{doctor ? " pour ce médecin (hors jours de consultation)" : ""}.
        </div>
      ) : (
        <ol className="card divide-y divide-line overflow-hidden">
          {list.map((r) => {
            const startAt = new Date(`${ymd(date)}T${r.time}:00.000Z`);
            const isPast = startAt < now;
            return (
              <li key={r.time} className="flex gap-3 px-3 py-3 sm:px-4">
                <span className={`w-14 shrink-0 pt-1 text-sm font-bold tabular-nums ${isPast ? "text-muted" : "text-royal-900"}`}>{r.time}</span>
                <div className="min-w-0 flex-1 space-y-2">
                  {r.appts.map((a) => (
                    <div key={a.id} className={`rounded-xl border p-3 ${a.status === "CANCELLED" ? "border-line bg-gray-50 opacity-70" : "border-line bg-white"}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link href={`/admin/rendez-vous/${a.id}`} className="font-semibold text-royal-900 hover:underline">
                            {a.lastName} {a.firstName}
                          </Link>
                          <p className="text-sm text-muted">
                            <a href={`tel:${a.phone}`} className="hover:text-royal-700">{formatCiPhone(a.phone)}</a>
                            {!doctor && ` · ${a.doctor.title} ${a.doctor.name}`}
                          </p>
                          {a.reason && <p className="mt-1 text-sm text-ink/80">Motif : {a.reason}</p>}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <StatusBadge status={a.status} />
                          <ChannelBadge channel={a.channel} />
                        </div>
                      </div>
                      {a.status !== "CANCELLED" || !isPast ? (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <StatusButtons id={a.id} status={a.status} />
                          <Link href={`/admin/rendez-vous/${a.id}`} className="text-xs font-semibold text-royal-600 hover:underline">Modifier / reporter</Link>
                        </div>
                      ) : null}
                    </div>
                  ))}
                  {r.free && !r.blocked && doctor && (
                    isPast ? (
                      <span className="block pt-1 text-sm text-muted">—</span>
                    ) : (
                      <Link
                        href={`/admin/rendez-vous/nouveau?medecin=${doctor.id}&date=${ymd(date)}&heure=${r.time}`}
                        className="flex min-h-10 items-center rounded-xl border border-dashed border-line px-3 text-sm text-muted hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                      >
                        Libre · + ajouter
                      </Link>
                    )
                  )}
                  {r.free && r.blocked && r.appts.length === 0 && <span className="block pt-1 text-sm text-amber-800">Bloqué</span>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

function WeekView({ from, doctor, appts, blocks, q }: { from: Date; doctor: Doc; appts: Appt[]; blocks: Block[]; q: (o: Record<string, string>) => string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const today = ymd(startOfDay(new Date()));
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div className="grid min-w-[56rem] grid-cols-7 gap-2">
        {days.map((d) => {
          const key = ymd(d);
          const dayAppts = appts.filter((a) => ymd(a.startAt) === key);
          const dayBlocks = blocks.filter((b) => b.startAt < addDays(d, 1) && b.endAt > d);
          const works = doctor?.schedules.some((s) => s.weekday === d.getUTCDay());
          return (
            <div key={key} className={`card flex min-h-64 flex-col p-2 ${key === today ? "ring-2 ring-brand-500" : ""}`}>
              <Link href={q({ vue: "jour", date: key })} className="mb-2 rounded-lg px-1.5 py-1 hover:bg-royal-50">
                <span className="block text-sm font-bold capitalize text-royal-900">{formatDateShort(d)}</span>
                <span className="text-xs text-muted">{works ? `${dayAppts.filter((a) => a.status !== "CANCELLED").length} RDV` : "Pas de consultation"}</span>
              </Link>
              {dayBlocks.map((b) => (
                <p key={b.id} className="mb-1.5 rounded-md bg-amber-50 px-1.5 py-1 text-[0.7rem] text-amber-900">Bloqué{b.reason ? ` – ${b.reason}` : ""}</p>
              ))}
              <ul className="space-y-1.5">
                {dayAppts.map((a) => (
                  <li key={a.id}>
                    <Link
                      href={`/admin/rendez-vous/${a.id}`}
                      className={`block rounded-md border border-line px-1.5 py-1 text-xs hover:border-royal-300 hover:bg-royal-50 ${a.status === "CANCELLED" ? "line-through opacity-50" : ""}`}
                    >
                      <span className="flex items-center gap-1 font-bold tabular-nums">
                        <span className={`size-1.5 rounded-full ${STATUS_META[a.status]?.dot}`} aria-hidden />
                        {a.startAt.toISOString().slice(11, 16)}
                      </span>
                      <span className="block truncate">{a.lastName} {a.firstName}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
        {Object.entries(STATUS_META).map(([k, m]) => (
          <span key={k} className="flex items-center gap-1.5"><span className={`size-2 rounded-full ${m.dot}`} />{m.label}</span>
        ))}
      </p>
    </div>
  );
}
