import { requireUser } from "@/lib/auth";
import { AdminHeader, Panel } from "@/components/admin/ui";

export default async function ExportPage() {
  await requireUser();
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    return {
      value: d.toISOString().slice(0, 7),
      label: new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(d),
    };
  });
  return (
    <div className="max-w-xl">
      <AdminHeader title="Export CSV mensuel" intro="Nombre de rendez-vous, absences et canal (en ligne / manuel), par médecin. Fichier compatible Excel." />
      <Panel>
        <form action="/admin/export/csv" method="get" className="space-y-4">
          <div>
            <label htmlFor="mois" className="label">Mois</label>
            <select id="mois" name="mois" className="input">
              {months.map((m) => <option key={m.value} value={m.value} className="capitalize">{m.label}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-primary">Télécharger le CSV</button>
        </form>
      </Panel>
    </div>
  );
}
