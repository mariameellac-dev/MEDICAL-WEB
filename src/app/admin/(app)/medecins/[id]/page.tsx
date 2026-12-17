import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { getDoctorAvailability } from "@/lib/slots";
import { BLOCK_KINDS } from "@/lib/labels";
import { formatCiPhone } from "@/lib/phone";
import { WEEKDAYS, formatDate, formatDateShort, formatDateTime, formatTime, parseYmd, startOfDay, ymd } from "@/lib/time";
import { AdminHeader, EmptyState, Panel, Pill, StatusBadge, Tabs } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { DoctorForm } from "@/components/admin/DoctorForm";
import { BlockForm } from "@/components/admin/BlockForm";
import { DoctorAvatar } from "@/components/site/ui";
import { IcCalendar, IcPlus, IcTrash } from "@/components/admin/icons";
import { setDoctorActiveAction } from "../../../actions/catalog";
import { deleteUnavailabilityAction } from "../../../actions/appointments";

type SP = Promise<{ onglet?: string }>;

export default async function DoctorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requirePerm(["doctors", "doctorsView"]);
  const edit = can(user, "doctors");
  const { id } = await params;
  if (id === "nouveau") redirect("/admin/medecins");
  const tab = (await searchParams).onglet ?? "profil";
  const d = await db.doctor.findUnique({ where: { id }, include: { specialties: true, schedules: true } });
  if (!d) notFound();
  const now = new Date();
  const today = startOfDay(now);
  const [specialties, upcoming, recent, leaves, counts, avail] = await Promise.all([
    db.specialty.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    db.appointment.findMany({ where: { doctorId: id, startAt: { gte: now }, status: { notIn: ["CANCELLED", "REFUSED"] } }, include: { specialty: true }, orderBy: { startAt: "asc" }, take: 50 }),
    db.appointment.findMany({ where: { doctorId: id, startAt: { lt: now } }, include: { specialty: true }, orderBy: { startAt: "desc" }, take: 20 }),
    db.unavailability.findMany({ where: { OR: [{ doctorId: id }, { doctorId: null }], endAt: { gte: today } }, orderBy: { startAt: "asc" } }),
    db.appointment.groupBy({ by: ["status"], where: { doctorId: id }, _count: true }),
    d.active ? getDoctorAvailability(id, today, 14) : null,
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const name = `${d.title} ${d.name}`.trim();
  const base = `/admin/medecins/${id}`;
  const sched = [1, 2, 3, 4, 5, 6, 0].map((wd) => ({
    wd,
    ranges: d.schedules.filter((s) => s.weekday === wd).sort((a, b) => a.startTime.localeCompare(b.startTime)).map((s) => `${s.startTime} – ${s.endTime === "00:00" ? "24:00" : s.endTime}`),
  }));

  return (
    <div className="max-w-6xl">
      <Link href="/admin/medecins" className="text-sm font-semibold text-med-600 hover:underline">← Médecins</Link>
      <div className="mb-2 mt-3 flex items-center gap-4">
        <DoctorAvatar name={d.name} photo={d.photo} size={64} />
        <div className="min-w-0 flex-1">
          <AdminHeader
            title={name}
            intro={<>{d.specialties.map((s) => s.name).join(", ")} · {d.consultDuration} min {d.active ? <Pill tone="green">Actif</Pill> : <Pill>Inactif</Pill>}</>}
            actions={
              <>
                {can(user, "planning") && <Link href={`/admin/planning?medecin=${id}&vue=semaine`} className="btn-outline btn-sm"><IcCalendar size={16} /> Planning</Link>}
                {can(user, "appointments") && d.active && <Link href={`/admin/rendez-vous/nouveau?medecin=${id}`} className="btn-primary btn-sm"><IcPlus size={16} /> Rendez-vous</Link>}
              </>
            }
          />
        </div>
      </div>

      <Tabs
        current={tab}
        items={[
          { key: "profil", label: "Profil", href: base },
          { key: "rdv", label: "Rendez-vous", href: `${base}?onglet=rdv`, count: upcoming.length },
          { key: "dispo", label: "Disponibilités", href: `${base}?onglet=dispo` },
          { key: "conges", label: "Congés et absences", href: `${base}?onglet=conges`, count: leaves.filter((l) => l.doctorId).length },
        ]}
      />

      {tab === "profil" && (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="space-y-5">
            <Panel title="Contact">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted">Téléphone</dt><dd>{d.phone ? <a href={`tel:${d.phone}`} className="text-med-700 underline">{formatCiPhone(d.phone)}</a> : "—"}</dd>
                <dt className="text-muted">Email</dt><dd className="[overflow-wrap:anywhere]">{d.email ? <a href={`mailto:${d.email}`} className="text-med-700 underline">{d.email}</a> : "—"}</dd>
                <dt className="text-muted">Fiche publique</dt><dd><a href={`/equipe-medicale#${d.slug}`} target="_blank" rel="noreferrer" className="text-med-700 underline">Équipe médicale</a></dd>
              </dl>
            </Panel>
            <Panel title="Activité">
              <div className="grid grid-cols-2 gap-3 text-center">
                {[["À venir", upcoming.length], ["Terminés", count("HONORED")], ["Absences", count("NO_SHOW")], ["Annulés", count("CANCELLED")]].map(([l, v]) => (
                  <div key={l} className="rounded-xl bg-med-50/60 p-3"><p className="text-xl font-bold tabular-nums text-ink">{v}</p><p className="text-xs text-muted">{l}</p></div>
                ))}
              </div>
            </Panel>
            <Panel title="Horaires hebdomadaires">
              <ul className="space-y-1.5 text-sm">
                {sched.map((s) => (
                  <li key={s.wd} className="flex justify-between gap-3"><span className="font-semibold">{WEEKDAYS[s.wd]}</span><span className={s.ranges.length ? "tabular-nums" : "text-muted"}>{s.ranges.join(", ") || "—"}</span></li>
                ))}
              </ul>
            </Panel>
            {edit && <ActionForm
              action={setDoctorActiveAction}
              confirm={d.active ? `Désactiver ${name} ? Il ne sera plus proposé à la réservation en ligne. Les rendez-vous existants sont conservés.` : undefined}
              danger={d.active}
            >
              <input type="hidden" name="id" value={d.id} />
              <input type="hidden" name="active" value={d.active ? "0" : "1"} />
              <SubmitButton className={d.active ? "btn-ghost btn-sm text-red-700" : "btn-outline btn-sm"} pendingText="…">{d.active ? "Désactiver ce médecin" : "Réactiver ce médecin"}</SubmitButton>
            </ActionForm>}
          </div>
          {edit ? (
            <Panel title="Modifier la fiche" className="lg:col-span-2">
              <DoctorForm d={d} specialties={specialties} />
            </Panel>
          ) : (
            <Panel title="Présentation" className="lg:col-span-2">
              <dl className="space-y-4 text-sm">
                <div><dt className="font-semibold text-ink">Spécialités</dt><dd className="mt-1 flex flex-wrap gap-1.5">{d.specialties.length ? d.specialties.map((s) => <Pill key={s.id} tone="blue">{s.name}</Pill>) : "—"}</dd></div>
                <div><dt className="font-semibold text-ink">Durée d&apos;une consultation</dt><dd className="mt-1">{d.consultDuration} minutes</dd></div>
                {d.qualifications.trim() && (
                  <div><dt className="font-semibold text-ink">Diplômes et qualifications</dt><dd className="mt-1"><ul className="list-disc space-y-0.5 pl-5">{d.qualifications.split("\n").filter((l) => l.trim()).map((l) => <li key={l}>{l}</li>)}</ul></dd></div>
                )}
                {d.bio.trim() && <div><dt className="font-semibold text-ink">Biographie</dt><dd className="mt-1 whitespace-pre-line text-ink/80">{d.bio}</dd></div>}
              </dl>
              <p className="hint mt-5">Consultation seule : la fiche est modifiée par l&apos;administration. Les congés et absences se gèrent dans l&apos;onglet dédié.</p>
            </Panel>
          )}
        </div>
      )}

      {tab === "rdv" && (
        <div className="grid gap-5 lg:grid-cols-2">
          {[["Prochains rendez-vous", upcoming], ["Derniers rendez-vous passés", recent]].map(([title, list]) => (
            <Panel key={title as string} title={title as string}>
              {(list as typeof upcoming).length === 0 ? (
                <EmptyState title="Aucun rendez-vous" />
              ) : (
                <ul className="-my-2 divide-y divide-line">
                  {(list as typeof upcoming).map((a) => (
                    <li key={a.id}>
                      <Link href={`/admin/rendez-vous/${a.id}`} className="flex items-center gap-3 py-2.5 hover:opacity-80">
                        <span className="w-28 shrink-0 text-sm"><span className="block font-semibold capitalize">{formatDateShort(a.startAt)}</span><span className="tabular-nums text-muted">{formatTime(a.startAt)}</span></span>
                        <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-semibold text-ink">{a.lastName} {a.firstName}</span><span className="block truncate text-muted">{a.reason || a.specialty?.name || "—"}</span></span>
                        <StatusBadge status={a.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          ))}
        </div>
      )}

      {tab === "dispo" && (
        <Panel title="Créneaux libres sur 14 jours" actions={<Link href={`/admin/planning?medecin=${id}&vue=semaine`} className="btn-ghost btn-sm">Ouvrir le planning</Link>}>
          {!avail ? (
            <EmptyState title="Médecin inactif" text="Réactivez la fiche pour proposer des créneaux." />
          ) : (
            <div className="space-y-3">
              {Object.entries(avail.days).sort(([a], [b]) => a.localeCompare(b)).filter(([, s]) => s.length).map(([day, slots]) => (
                <div key={day} className="grid gap-2 sm:grid-cols-[10rem_1fr]">
                  <p className="text-sm font-semibold capitalize">{formatDate(parseYmd(day)!)}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {slots.map((t) => (
                      can(user, "appointments") ? (
                        <Link key={t} href={`/admin/rendez-vous/nouveau?medecin=${id}&date=${day}&heure=${t}`} className="rounded-lg border border-med-200 bg-white px-2 py-1 text-xs font-semibold tabular-nums text-med-700 hover:bg-med-50">{t}</Link>
                      ) : (
                        <span key={t} className="rounded-lg border border-line px-2 py-1 text-xs tabular-nums">{t}</span>
                      )
                    ))}
                  </div>
                </div>
              ))}
              {Object.values(avail.days).every((s) => s.length === 0) && <EmptyState title="Aucun créneau libre" text="Vérifiez les horaires hebdomadaires et les congés." />}
            </div>
          )}
        </Panel>
      )}

      {tab === "conges" && (
        <Panel
          title="Congés, absences et fermetures à venir"
          actions={
            can(user, "planning") && <Modal trigger={<><IcPlus size={16} /> Ajouter</>} title="Ajouter une absence" size="md">
              <BlockForm doctors={[{ id: d.id, name }]} defaultDoctorId={d.id} defaultDate={ymd(today)} defaultKind="LEAVE" />
            </Modal>
          }
        >
          {leaves.length === 0 ? (
            <EmptyState title="Aucune absence prévue" />
          ) : (
            <ul className="-my-2 divide-y divide-line">
              {leaves.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{BLOCK_KINDS[l.kind] ?? l.kind}</span>
                    {!l.doctorId && <span className="ml-2"><Pill tone="blue">Toute la clinique</Pill></span>}
                    <span className="block text-muted">{formatDateTime(l.startAt)} → {formatDateTime(l.endAt)}{l.reason ? ` · ${l.reason}` : ""}</span>
                  </span>
                  {l.doctorId && can(user, "planning") && (
                    <ActionForm action={deleteUnavailabilityAction} confirm="Supprimer cette absence ? Les créneaux redeviendront réservables." danger inline>
                      <input type="hidden" name="id" value={l.id} />
                      <SubmitButton className="inline-flex size-9 items-center justify-center rounded-lg text-red-700 hover:bg-red-50" pendingText="…"><IcTrash size={16} /><span className="sr-only">Supprimer</span></SubmitButton>
                    </ActionForm>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}
    </div>
  );
}

