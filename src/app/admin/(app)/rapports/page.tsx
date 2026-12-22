import { requirePerm } from "@/lib/auth";
import { bucketize } from "@/lib/period";
import { buildReport, type ReportParams } from "@/lib/reports";
import { AdminHeader, EmptyState, Panel, StatCard, TableWrap } from "@/components/admin/ui";
import { BarList, DonutChart, LineChart } from "@/components/admin/charts";
import { PeriodFilter } from "@/components/admin/PeriodFilter";
import { PrintButton } from "@/components/admin/PrintButton";
import { IcCalendarCheck, IcCheck, IcDownload, IcUser, IcUsers, IcX } from "@/components/admin/icons";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<ReportParams> }) {
  const user = await requirePerm("reports");
  const sp = await searchParams;
  const r = await buildReport(sp, user);
  const t = r.totals;
  const extra: Record<string, string> = Object.fromEntries(Object.entries({ medecin: sp.medecin, specialite: sp.specialite }).filter(([, v]) => v)) as Record<string, string>;
  const qs = new URLSearchParams({ periode: r.period.key, du: r.period.du, au: r.period.au, ...extra }).toString();
  const series = bucketize(r.appts.filter((a) => !["CANCELLED", "REFUSED"].includes(a.status)).map((a) => a.startAt), r.period.from, r.period.to);
  const pct = (n: number) => (t.total ? `${Math.round((n / t.total) * 100)} % du total` : undefined);

  return (
    <div>
      <AdminHeader
        title="Rapports et statistiques"
        intro={<>Période : <strong>{r.period.label}</strong> ({r.period.du} → {r.period.au}). Chiffres agrégés, sans données nominatives.</>}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <a href={`/admin/rapports/export?type=synthese&format=csv&${qs}`} className="btn-outline btn-sm"><IcDownload size={16} /> CSV</a>
            <a href={`/admin/rapports/export?type=synthese&format=xls&${qs}`} className="btn-outline btn-sm"><IcDownload size={16} /> Excel</a>
            <PrintButton />
          </div>
        }
      />
      <PeriodFilter base="/admin/rapports" current={r.period.key} du={r.period.du} au={r.period.au} extra={extra} />
      {user.role !== "DOCTOR" && (
        <form action="/admin/rapports" className="no-print -mt-3 mb-6 flex flex-wrap items-center gap-2">
          <input type="hidden" name="periode" value={r.period.key} />
          <input type="hidden" name="du" value={r.period.du} />
          <input type="hidden" name="au" value={r.period.au} />
          <label htmlFor="rm" className="sr-only">Médecin</label>
          <select id="rm" name="medecin" defaultValue={sp.medecin ?? ""} className="input min-h-10 w-auto py-2 text-sm">
            <option value="">Tous les médecins</option>
            {r.doctors.map((d) => <option key={d.id} value={d.id}>{`${d.title} ${d.name}`.trim()}</option>)}
          </select>
          <label htmlFor="rs" className="sr-only">Spécialité</label>
          <select id="rs" name="specialite" defaultValue={sp.specialite ?? ""} className="input min-h-10 w-auto py-2 text-sm">
            <option value="">Toutes les spécialités</option>
            {r.specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button type="submit" className="btn-outline btn-sm">Appliquer</button>
        </form>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Rendez-vous" value={t.total} hint={`${t.online} en ligne · ${t.manual} secrétariat`} icon={<IcCalendarCheck size={18} />} />
        <StatCard label="Patients reçus" value={t.patients} hint="Patients distincts" icon={<IcUsers size={18} />} tone="violet" />
        <StatCard label="Nouveaux patients" value={t.newPatients} hint="Fiches créées sur la période" icon={<IcUser size={18} />} tone="green" />
        <StatCard label="Terminés" value={t.honored} hint={pct(t.honored)} icon={<IcCheck size={18} />} tone="green" />
        <StatCard label="Absents" value={t.noShow} hint={`Taux d'absence : ${t.noShowRate} %`} icon={<IcX size={18} />} tone="amber" />
        <StatCard label="Annulés" value={t.cancelled} hint={pct(t.cancelled)} icon={<IcX size={18} />} tone="red" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Panel title="Rendez-vous sur la période (hors annulations)" className="xl:col-span-2">
          {t.total === 0 ? <EmptyState title="Aucun rendez-vous sur la période" /> : <LineChart data={series} />}
        </Panel>
        <Panel title="Par spécialité">
          {r.bySpecialty.length === 0 ? <EmptyState title="Aucune donnée" /> : <DonutChart data={r.bySpecialty.map((s) => ({ label: s.name, value: s.total }))} />}
        </Panel>
      </div>

      <Panel title="Répartition par statut" className="mt-5">
        <BarList
          data={[
            { label: "En attente", value: t.pending },
            { label: "Confirmés", value: t.confirmed },
            { label: "Patients arrivés", value: t.arrived },
            { label: "En consultation", value: t.inConsultation },
            { label: "Terminés", value: t.honored },
            { label: "Absents", value: t.noShow },
            { label: "Refusés", value: t.refused },
            { label: "Annulés", value: t.cancelled },
          ]}
        />
      </Panel>

      <h2 className="mb-3 mt-8 text-lg font-bold text-ink">Activité par médecin</h2>
      <TableWrap>
        {r.byDoctor.length === 0 ? (
          <EmptyState title="Aucune activité sur la période" />
        ) : (
          <table className="admin-table">
            <thead>
              <tr><th>Médecin</th><th className="text-right">Total</th><th className="text-right">Confirmés</th><th className="text-right">Terminés</th><th className="text-right">Absents</th><th className="text-right">Annulés</th><th className="text-right">Taux d&apos;absence</th><th className="text-right">En ligne</th></tr>
            </thead>
            <tbody>
              {r.byDoctor.map((d) => (
                <tr key={d.id}>
                  <td className="font-semibold text-ink">{d.name}</td>
                  <td className="text-right font-semibold tabular-nums">{d.total}</td>
                  <td className="text-right tabular-nums">{d.confirmed}</td>
                  <td className="text-right tabular-nums">{d.honored}</td>
                  <td className="text-right tabular-nums">{d.noShow}</td>
                  <td className="text-right tabular-nums">{d.cancelled}</td>
                  <td className="text-right tabular-nums">{d.noShowRate} %</td>
                  <td className="text-right tabular-nums">{d.online}</td>
                </tr>
              ))}
              <tr className="bg-med-50/60 font-semibold">
                <td>Total</td>
                <td className="text-right tabular-nums">{t.total}</td>
                <td className="text-right tabular-nums">{t.confirmed}</td>
                <td className="text-right tabular-nums">{t.honored}</td>
                <td className="text-right tabular-nums">{t.noShow}</td>
                <td className="text-right tabular-nums">{t.cancelled}</td>
                <td className="text-right tabular-nums">{t.noShowRate} %</td>
                <td className="text-right tabular-nums">{t.online}</td>
              </tr>
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}
