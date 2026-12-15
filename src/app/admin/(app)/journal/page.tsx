import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { AdminHeader } from "@/components/admin/ui";

export default async function JournalPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await requireAdmin();
  const tab = (await searchParams).onglet === "envois" ? "envois" : "actions";
  const [logs, notifs] = await Promise.all([
    tab === "actions" ? db.auditLog.findMany({ include: { user: true }, orderBy: { createdAt: "desc" }, take: 300 }) : [],
    tab === "envois" ? db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 300 }) : [],
  ]);

  return (
    <div className="max-w-5xl">
      <AdminHeader title="Journal et envois" intro="Traçabilité des actions (utilisateur et horodatage) et statut de chaque message envoyé." />
      <div className="mb-4 flex gap-2">
        <Link href="/admin/journal" className={`btn-sm btn ${tab === "actions" ? "bg-royal-600 text-white" : "btn-outline"}`}>Actions</Link>
        <Link href="/admin/journal?onglet=envois" className={`btn-sm btn ${tab === "envois" ? "bg-royal-600 text-white" : "btn-outline"}`}>Messages envoyés</Link>
      </div>
      <div className="card overflow-x-auto">
        {tab === "actions" ? (
          <table className="admin-table">
            <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Objet</th><th>Détail</th></tr></thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                  <td>{l.user?.name ?? <span className="text-muted">Patient / système</span>}</td>
                  <td className="font-semibold">{l.action}</td>
                  <td>
                    {l.entity === "Appointment" && l.entityId ? <Link href={`/admin/rendez-vous/${l.entityId}`} className="text-royal-600 hover:underline">Rendez-vous</Link> : l.entity}
                  </td>
                  <td className="text-muted">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="admin-table">
            <thead><tr><th>Date</th><th>Type</th><th>Canal</th><th>Statut</th><th>Erreur</th><th /></tr></thead>
            <tbody>
              {notifs.map((n) => (
                <tr key={n.id}>
                  <td className="whitespace-nowrap">{formatDateTime(n.createdAt)}</td>
                  <td>{n.type}</td>
                  <td>{n.channel}</td>
                  <td><span className={`badge ${n.status === "SENT" ? "bg-green-100 text-green-800" : n.status === "FAILED" ? "bg-red-100 text-red-800" : "bg-gray-100 text-gray-700"}`}>{n.status}</span></td>
                  <td className="max-w-xs text-xs text-red-700">{n.error}</td>
                  <td>{n.appointmentId && <Link href={`/admin/rendez-vous/${n.appointmentId}`} className="text-royal-600 hover:underline">RDV</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="mt-3 text-xs text-muted">Statut SIMULATED : canal non configuré (identifiants absents) – le message n&apos;a pas été réellement envoyé.</p>
    </div>
  );
}
