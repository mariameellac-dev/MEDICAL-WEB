import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { AUDIT_ACTIONS, AUDIT_ENTITIES } from "@/lib/labels";
import { resolvePeriod } from "@/lib/period";
import { formatDateTime } from "@/lib/time";
import { AdminHeader, EmptyState, Pagination, Pill, TableWrap, Tabs, paginate } from "@/components/admin/ui";

type SP = Promise<{ vue?: string; onglet?: string; action?: string; objet?: string; utilisateur?: string; statut?: string; periode?: string; du?: string; au?: string; page?: string }>;

const ENTITY_LINK: Record<string, (id: string) => string> = {
  Appointment: (id) => `/admin/rendez-vous/${id}`,
  Patient: (id) => `/admin/patients/${id}`,
  Doctor: (id) => `/admin/medecins/${id}`,
  Specialty: (id) => `/admin/specialites/${id}`,
  Article: (id) => `/admin/articles/${id}`,
};

const NOTIF_TYPES: Record<string, string> = { CONFIRMATION: "Confirmation", REMINDER: "Rappel", CANCELLATION: "Annulation", RESCHEDULE: "Report", SECRETARIAT: "Secrétariat" };

export default async function JournalPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("logs");
  const sp = await searchParams;
  const tab = sp.vue === "envois" || sp.onglet === "envois" ? "envois" : "actions";
  const period = resolvePeriod(sp, "semaine");
  const createdAt = { gte: period.from, lt: period.to };
  const params = { vue: tab === "envois" ? "envois" : undefined, periode: period.key, du: sp.periode === "perso" ? period.du : undefined, au: sp.periode === "perso" ? period.au : undefined };
  const sel = "input min-h-10 w-auto py-2 text-sm";

  const filterBar = (extra: React.ReactNode) => (
    <form action="/admin/journal" className="no-print card mb-4 flex flex-wrap items-end gap-2 p-3">
      {tab === "envois" && <input type="hidden" name="vue" value="envois" />}
      <div>
        <label htmlFor="jp" className="label text-xs">Période</label>
        <select id="jp" name="periode" defaultValue={period.key} className={sel}>
          <option value="jour">Aujourd&apos;hui</option>
          <option value="semaine">Cette semaine</option>
          <option value="mois">Ce mois</option>
          <option value="annee">Cette année</option>
          <option value="perso">Personnalisée</option>
        </select>
      </div>
      <div><label htmlFor="jdu" className="label text-xs">Du</label><input id="jdu" name="du" type="date" defaultValue={period.du} className={sel} /></div>
      <div><label htmlFor="jau" className="label text-xs">Au</label><input id="jau" name="au" type="date" defaultValue={period.au} className={sel} /></div>
      {extra}
      <button type="submit" className="btn-primary btn-sm">Filtrer</button>
      <p className="w-full text-xs text-muted">Les dates « Du / Au » s&apos;appliquent avec la période « Personnalisée ».</p>
    </form>
  );

  const header = (
    <>
      <AdminHeader title="Journal d'activité" intro="Qui a fait quoi et quand : connexions, rendez-vous, médecins, droits, paramètres. Aucune donnée médicale n'y figure." />
      <Tabs current={tab} items={[{ key: "actions", label: "Actions", href: "/admin/journal" }, { key: "envois", label: "Messages envoyés", href: "/admin/journal?vue=envois" }]} />
    </>
  );

  if (tab === "envois") {
    const where: Prisma.NotificationWhereInput = { createdAt };
    if (sp.statut) where.status = sp.statut;
    const total = await db.notification.count({ where });
    const pg = paginate(sp.page, total, 50);
    const notifs = await db.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });
    return (
      <div className="max-w-6xl">
        {header}
        {filterBar(
          <div>
            <label htmlFor="jst" className="label text-xs">Statut</label>
            <select id="jst" name="statut" defaultValue={sp.statut ?? ""} className={sel}>
              <option value="">Tous</option>
              <option value="SENT">Envoyé</option>
              <option value="FAILED">Échec</option>
              <option value="SIMULATED">Simulé</option>
            </select>
          </div>
        )}
        <TableWrap>
          {notifs.length === 0 ? (
            <EmptyState title="Aucun envoi sur la période" />
          ) : (
            <table className="admin-table">
              <thead><tr><th>Date</th><th>Type</th><th>Canal</th><th>Statut</th><th>Erreur</th><th /></tr></thead>
              <tbody>
                {notifs.map((n) => (
                  <tr key={n.id}>
                    <td className="whitespace-nowrap">{formatDateTime(n.createdAt)}</td>
                    <td>{NOTIF_TYPES[n.type] ?? n.type}</td>
                    <td>{n.channel}</td>
                    <td>{n.status === "SENT" ? <Pill tone="green">Envoyé</Pill> : n.status === "FAILED" ? <Pill tone="red">Échec</Pill> : <Pill>Simulé</Pill>}</td>
                    <td className="max-w-xs text-xs text-red-700">{n.error}</td>
                    <td>{n.appointmentId && <Link href={`/admin/rendez-vous/${n.appointmentId}`} className="text-med-700 hover:underline">Rendez-vous</Link>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TableWrap>
        <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/journal" params={{ ...params, statut: sp.statut }} />
        <p className="mt-3 text-xs text-muted">« Simulé » : canal non configuré (identifiants absents), le message n&apos;a pas été réellement envoyé.</p>
      </div>
    );
  }

  const where: Prisma.AuditLogWhereInput = { createdAt };
  if (sp.action) where.action = sp.action;
  if (sp.objet) where.entity = sp.objet;
  if (sp.utilisateur === "systeme") where.userId = null;
  else if (sp.utilisateur) where.userId = sp.utilisateur;
  const [total, users] = await Promise.all([db.auditLog.count({ where }), db.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  const pg = paginate(sp.page, total, 50);
  const logs = await db.auditLog.findMany({ where, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });

  return (
    <div className="max-w-6xl">
      {header}
      {filterBar(
        <>
          <div>
            <label htmlFor="ja" className="label text-xs">Action</label>
            <select id="ja" name="action" defaultValue={sp.action ?? ""} className={sel}>
              <option value="">Toutes</option>
              {Object.entries(AUDIT_ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="jo" className="label text-xs">Objet</label>
            <select id="jo" name="objet" defaultValue={sp.objet ?? ""} className={sel}>
              <option value="">Tous</option>
              {Object.entries(AUDIT_ENTITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ju" className="label text-xs">Utilisateur</label>
            <select id="ju" name="utilisateur" defaultValue={sp.utilisateur ?? ""} className={sel}>
              <option value="">Tous</option>
              <option value="systeme">Patient / système</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        </>
      )}
      <TableWrap>
        {logs.length === 0 ? (
          <EmptyState title="Aucune action sur la période" />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Objet</th><th>Détail</th></tr></thead>
            <tbody>
              {logs.map((l) => {
                const link = l.entityId ? ENTITY_LINK[l.entity]?.(l.entityId) : undefined;
                const label = AUDIT_ENTITIES[l.entity] ?? l.entity;
                const tone = l.action === "DELETE" || l.action === "CANCEL" || l.action === "LOGIN_FAIL" ? "red" : l.action === "PERMISSIONS" ? "amber" : l.action === "CREATE" ? "green" : "gray";
                return (
                  <tr key={l.id}>
                    <td className="whitespace-nowrap text-sm">{formatDateTime(l.createdAt)}</td>
                    <td>{l.user?.name ?? <span className="text-muted">Patient / système</span>}</td>
                    <td><Pill tone={tone}>{AUDIT_ACTIONS[l.action] ?? l.action}</Pill></td>
                    <td>{link ? <Link href={link} className="text-med-700 hover:underline">{label}</Link> : label}</td>
                    <td className="max-w-md text-sm text-muted">{l.details}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableWrap>
      <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/journal" params={{ ...params, action: sp.action, objet: sp.objet, utilisateur: sp.utilisateur }} />
    </div>
  );
}
