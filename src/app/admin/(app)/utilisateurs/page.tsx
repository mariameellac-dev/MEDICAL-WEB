import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { PERMISSIONS, ROLES, ROLE_KEYS, effectivePerms, isRole } from "@/lib/permissions";
import { formatDateTime } from "@/lib/time";
import { AdminHeader, EmptyState, Pill, TableWrap } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { UserForm } from "@/components/admin/UserForm";
import { IcEdit, IcKey, IcPlus } from "@/components/admin/icons";
import { resetUserPasswordAction, setUserActiveAction } from "../../actions/users";

const ROLE_TONE = { SUPERADMIN: "red", ADMIN: "blue", SECRETARY: "green", DOCTOR: "amber" } as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const me = await requirePerm("users");
  const roleFilter = (await searchParams).role;
  const [users, doctors] = await Promise.all([
    db.user.findMany({ where: roleFilter && isRole(roleFilter) ? { role: roleFilter } : {}, include: { doctor: { select: { name: true, title: true } } }, orderBy: [{ active: "desc" }, { name: "asc" }] }),
    db.doctor.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true, title: true } }),
  ]);
  const docOpts = doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim() }));
  const canSuper = me.role === "SUPERADMIN";
  const icon = "inline-flex size-9 items-center justify-center rounded-lg hover:bg-med-50";

  return (
    <div>
      <AdminHeader
        title="Utilisateurs et rôles"
        intro="Un compte individuel par personne, jamais de compte partagé. Chaque modification de rôle ou de droits est enregistrée dans le journal."
        actions={
          <Modal trigger={<><IcPlus size={16} /> Ajouter un utilisateur</>} title="Nouvel utilisateur" size="lg">
            <UserForm doctors={docOpts} canSuper={canSuper} />
          </Modal>
        }
      />
      <form action="/admin/utilisateurs" className="no-print mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="ur" className="text-sm text-muted">Rôle</label>
        <select id="ur" name="role" defaultValue={roleFilter ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Tous</option>
          {ROLE_KEYS.map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}
        </select>
        <button type="submit" className="btn-outline btn-sm">Filtrer</button>
      </form>

      <TableWrap>
        {users.length === 0 ? (
          <EmptyState title="Aucun utilisateur" />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Utilisateur</th><th>Rôle</th><th>Accès</th><th>Dernière connexion</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {users.map((u) => {
                const role = isRole(u.role) ? u.role : "SECRETARY";
                const perms = effectivePerms(role, u.permissions);
                const locked = role === "SUPERADMIN" && !canSuper;
                const self = u.id === me.id;
                return (
                  <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                    <td><span className="font-semibold text-ink">{u.name}</span>{self && <span className="ml-1 text-xs text-muted">(vous)</span>}<span className="block text-xs text-muted">{u.email}</span></td>
                    <td>
                      <Pill tone={ROLE_TONE[role]}>{ROLES[role]}</Pill>
                      {u.doctor && <span className="block text-xs text-muted">{`${u.doctor.title} ${u.doctor.name}`.trim()}</span>}
                    </td>
                    <td className="max-w-xs text-xs text-muted">
                      {role === "SUPERADMIN" ? "Accès complet" : perms.map((p) => PERMISSIONS[p]).join(" · ")}
                      {u.permissions && role !== "SUPERADMIN" && <span className="ml-1 font-semibold text-amber-700">(personnalisé)</span>}
                    </td>
                    <td className="whitespace-nowrap text-sm text-muted">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Jamais"}</td>
                    <td>{u.active ? <Pill tone="green">Actif</Pill> : <Pill>Désactivé</Pill>}</td>
                    <td>
                      {!locked && (
                        <div className="flex justify-end gap-1">
                          <Modal trigger={<><IcEdit size={16} /><span className="sr-only">Modifier {u.name}</span></>} triggerClassName={`${icon} text-med-700`} title={`Modifier ${u.name}`} size="lg">
                            <UserForm u={u} doctors={docOpts} canSuper={canSuper} isSelf={self} />
                          </Modal>
                          <Modal trigger={<><IcKey size={16} /><span className="sr-only">Réinitialiser le mot de passe</span></>} triggerClassName={`${icon} text-muted`} title="Réinitialiser le mot de passe" description={`Nouveau mot de passe pour ${u.name}.`} size="sm">
                            <ActionForm action={resetUserPasswordAction} resetOnSuccess className="grid gap-4">
                              <input type="hidden" name="id" value={u.id} />
                              <div><label htmlFor={`pw1-${u.id}`} className="label">Nouveau mot de passe</label><input id={`pw1-${u.id}`} name="password" type="password" minLength={10} required autoComplete="new-password" className="input" /></div>
                              <div><label htmlFor={`pw2-${u.id}`} className="label">Confirmer</label><input id={`pw2-${u.id}`} name="password2" type="password" minLength={10} required autoComplete="new-password" className="input" /></div>
                              <div className="flex justify-end"><SubmitButton className="btn-primary btn-sm">Réinitialiser</SubmitButton></div>
                            </ActionForm>
                          </Modal>
                          {!self && (
                            <ActionForm action={setUserActiveAction} inline danger={u.active} confirm={u.active ? `Désactiver le compte de ${u.name} ? L'accès est coupé immédiatement.` : undefined}>
                              <input type="hidden" name="id" value={u.id} />
                              <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                              <SubmitButton className={`btn-ghost btn-sm ${u.active ? "text-red-700" : ""}`} pendingText="…">{u.active ? "Désactiver" : "Réactiver"}</SubmitButton>
                            </ActionForm>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}
