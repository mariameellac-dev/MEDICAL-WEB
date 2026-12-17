import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { getBookingOptions, toRequestInfo } from "@/lib/admin-data";
import { RequestButton } from "@/components/admin/secretary-client";
import { formatCiPhone } from "@/lib/phone";
import { formatDateShort, formatTime, parseYmd, addDays, ymd } from "@/lib/time";
import { STATUS_LABELS } from "@/lib/labels";
import { AdminHeader, ChannelBadge, EmptyState, Pagination, StatusBadge, TableWrap, paginate } from "@/components/admin/ui";
import { Modal } from "@/components/admin/ActionForm";
import { AppointmentActions, AppointmentWizard } from "@/components/admin/appointments-client";
import { IcDownload, IcPlus } from "@/components/admin/icons";

type SP = Promise<{ du?: string; au?: string; medecin?: string; specialite?: string; statut?: string; canal?: string; q?: string; page?: string; nouveau?: string; quand?: string }>;

export default async function AppointmentsPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm("appointments");
  const sp = await searchParams;
  const opts = await getBookingOptions(user);
  const quand = sp.quand ?? (sp.du || sp.au ? "periode" : "avenir");

  const where: Prisma.AppointmentWhereInput = { anonymizedAt: null };
  if (user.role === "DOCTOR") where.doctorId = user.doctorId ?? "—";
  else if (sp.medecin) where.doctorId = sp.medecin;
  if (sp.specialite) where.specialtyId = sp.specialite;
  if (sp.statut && sp.statut in STATUS_LABELS) where.status = sp.statut;
  if (sp.canal === "ONLINE" || sp.canal === "MANUAL") where.channel = sp.canal;
  const du = parseYmd(sp.du ?? "");
  const au = parseYmd(sp.au ?? "");
  if (quand === "avenir" && !du && !au) where.startAt = { gte: new Date(new Date().setUTCHours(0, 0, 0, 0)) };
  else if (quand === "passes" && !du && !au) where.startAt = { lt: new Date() };
  else if (du || au) where.startAt = { ...(du ? { gte: du } : {}), ...(au ? { lt: addDays(au, 1) } : {}) };
  const term = (sp.q ?? "").trim().slice(0, 60);
  if (term.length >= 2) {
    const digits = term.replace(/\D/g, "");
    const ci = { contains: term, mode: "insensitive" as const };
    where.OR = [{ lastName: ci }, { firstName: ci }, { reason: ci }, ...(digits.length >= 4 ? [{ phone: { contains: digits.slice(-8) } }] : [])];
  }

  const total = await db.appointment.count({ where });
  const pg = paginate(sp.page, total, 25);
  const list = await db.appointment.findMany({
    where,
    include: { doctor: true, specialty: true, service: true, patient: { select: { id: true, code: true } } },
    orderBy: { startAt: quand === "passes" ? "desc" : "asc" },
    skip: pg.skip,
    take: pg.take,
  });

  const params = { du: sp.du, au: sp.au, medecin: sp.medecin, specialite: sp.specialite, statut: sp.statut, canal: sp.canal, q: sp.q, quand };
  const tab = (k: string, label: string) => (
    <Link
      href={`/admin/rendez-vous?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([, v]) => v)), quand: k, du: "", au: "" })}`}
      className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${quand === k ? "bg-med-600 text-white" : "text-ink/75 hover:bg-med-50"}`}
    >
      {label}
    </Link>
  );
  const now = new Date();

  return (
    <div>
      <AdminHeader
        title="Rendez-vous"
        intro="Toutes les réservations, en ligne et au secrétariat. Les créneaux réservés ou bloqués ne sont jamais proposés deux fois."
        actions={
          <>
            <Link href={`/admin/rapports/export?type=rdv&${new URLSearchParams(Object.fromEntries(Object.entries(params).filter(([, v]) => v)) as Record<string, string>)}`} className="btn-outline btn-sm"><IcDownload size={16} /> Exporter</Link>
            <Modal trigger={<><IcPlus size={16} /> Nouveau rendez-vous</>} title="Nouveau rendez-vous" description="Patient, consultation, créneau libre, puis confirmation." size="lg" defaultOpen={sp.nouveau === "1"}>
              <AppointmentWizard {...opts} />
            </Modal>
          </>
        }
      />

      {/* Filtres */}
      <div className="no-print card mb-4 p-3">
        <div className="mb-3 flex flex-wrap gap-1">
          {tab("avenir", "À venir")}
          {tab("passes", "Passés")}
          {tab("tous", "Tous")}
        </div>
        <form action="/admin/rendez-vous" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(5,1fr)_auto]">
          <input type="hidden" name="quand" value={sp.du || sp.au ? "periode" : quand} />
          <div>
            <label htmlFor="f-q" className="sr-only">Nom ou téléphone</label>
            <input id="f-q" name="q" type="search" defaultValue={sp.q} placeholder="Nom, téléphone, motif…" className="input min-h-10 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="f-du" className="sr-only">Du</label>
            <input id="f-du" name="du" type="date" defaultValue={sp.du} className="input min-h-10 py-2 text-sm" title="Du" />
          </div>
          <div>
            <label htmlFor="f-au" className="sr-only">Au</label>
            <input id="f-au" name="au" type="date" defaultValue={sp.au} className="input min-h-10 py-2 text-sm" title="Au" />
          </div>
          {user.role !== "DOCTOR" && (
            <div>
              <label htmlFor="f-med" className="sr-only">Médecin</label>
              <select id="f-med" name="medecin" defaultValue={sp.medecin ?? ""} className="input min-h-10 py-2 text-sm">
                <option value="">Tous les médecins</option>
                {opts.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="f-sp" className="sr-only">Spécialité</label>
            <select id="f-sp" name="specialite" defaultValue={sp.specialite ?? ""} className="input min-h-10 py-2 text-sm">
              <option value="">Toutes spécialités</option>
              {opts.specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-st" className="sr-only">Statut</label>
            <select id="f-st" name="statut" defaultValue={sp.statut ?? ""} className="input min-h-10 py-2 text-sm">
              <option value="">Tous statuts</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary btn-sm flex-1">Filtrer</button>
            <Link href="/admin/rendez-vous" className="btn-ghost btn-sm">Effacer</Link>
          </div>
        </form>
      </div>

      <TableWrap>
        {list.length === 0 ? (
          <EmptyState title="Aucun rendez-vous" text="Aucun rendez-vous ne correspond à ces filtres." />
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Réf.</th><th>Patient</th><th>Téléphone</th><th>Médecin</th><th>Spécialité</th><th>Date</th><th>Heure</th><th>Motif</th><th>Statut</th><th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id} className={a.status === "PENDING" ? "bg-amber-50/50" : ""}>
                  <td className="font-mono text-xs text-muted">{a.id.slice(-6).toUpperCase()}</td>
                  <td>
                    <Link href={`/admin/rendez-vous/${a.id}`} className="font-semibold text-ink hover:text-med-700 hover:underline">{a.lastName} {a.firstName}</Link>
                    <span className="mt-0.5 flex gap-1"><ChannelBadge channel={a.channel} /></span>
                  </td>
                  <td className="whitespace-nowrap tabular-nums"><a href={`tel:${a.phone}`} className="hover:text-med-700">{formatCiPhone(a.phone)}</a></td>
                  <td className="whitespace-nowrap">{`${a.doctor.title} ${a.doctor.name}`.trim()}</td>
                  <td className="whitespace-nowrap text-muted">{a.specialty?.name ?? "—"}</td>
                  <td className="whitespace-nowrap capitalize">{formatDateShort(a.startAt)}</td>
                  <td className="font-semibold tabular-nums">{formatTime(a.startAt)}</td>
                  <td className="max-w-48 truncate text-muted" title={a.reason ?? ""}>{a.reason ?? "—"}</td>
                  <td><StatusBadge status={a.status} /></td>
                  <td className="whitespace-nowrap text-right">
                    {a.status === "PENDING" && (
                      <RequestButton r={toRequestInfo(a)} doctors={opts.doctors} className="mr-1 inline-flex items-center rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200">
                        Traiter
                      </RequestButton>
                    )}
                    <AppointmentActions
                      doctors={opts.doctors}
                      a={{ id: a.id, status: a.status, doctorId: a.doctorId, date: ymd(a.startAt), time: formatTime(a.startAt), reason: a.reason ?? "", patient: `${a.lastName} ${a.firstName}`, future: a.startAt > now }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
      <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/rendez-vous" params={params} />
    </div>
  );
}
