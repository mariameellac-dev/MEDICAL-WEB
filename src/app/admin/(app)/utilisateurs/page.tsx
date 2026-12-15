import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { saveUserAction } from "../../actions/content";

export default async function UsersPage() {
  const me = await requireAdmin();
  const users = await db.user.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] });
  return (
    <div className="max-w-4xl space-y-6">
      <AdminHeader title="Utilisateurs" intro="Un compte individuel par personne – aucun compte partagé. Rôles : Administrateur (tout) ou Secrétariat (agenda, rendez-vous, blocages, export)." />
      <Panel title="Nouvel utilisateur">
        <ActionForm action={saveUserAction} className="grid gap-4 sm:grid-cols-2" resetOnSuccess>
          <div><label htmlFor="n-name" className="label">Nom</label><input id="n-name" name="name" required className="input" /></div>
          <div><label htmlFor="n-email" className="label">Email</label><input id="n-email" name="email" type="email" required className="input" autoComplete="off" /></div>
          <div>
            <label htmlFor="n-role" className="label">Rôle</label>
            <select id="n-role" name="role" className="input"><option value="SECRETARY">Secrétariat</option><option value="ADMIN">Administrateur</option></select>
          </div>
          <div><label htmlFor="n-pw" className="label">Mot de passe initial</label><input id="n-pw" name="password" type="password" minLength={10} required className="input" autoComplete="new-password" /><p className="hint">10 caractères minimum, à changer par l&apos;utilisateur dans « Mon compte ».</p></div>
          <div><SubmitButton>Créer le compte</SubmitButton></div>
        </ActionForm>
      </Panel>

      <div className="space-y-3">
        {users.map((u) => (
          <details key={u.id} className="card p-4">
            <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
              <span>
                <span className="font-semibold">{u.name}</span> <span className="text-sm text-muted">{u.email}</span>
              </span>
              <span className="flex gap-1.5">
                <span className={`badge ${u.role === "ADMIN" ? "bg-brand-100 text-brand-700" : "bg-royal-100 text-royal-700"}`}>{u.role === "ADMIN" ? "Administrateur" : "Secrétariat"}</span>
                {!u.active && <span className="badge bg-gray-100 text-gray-600">Désactivé</span>}
              </span>
            </summary>
            <p className="mt-2 text-xs text-muted">Dernière connexion : {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "jamais"}</p>
            <ActionForm action={saveUserAction} className="mt-4 grid gap-4 sm:grid-cols-2">
              <input type="hidden" name="id" value={u.id} />
              <div><label htmlFor={`un-${u.id}`} className="label">Nom</label><input id={`un-${u.id}`} name="name" defaultValue={u.name} className="input" /></div>
              <div><label htmlFor={`ue-${u.id}`} className="label">Email</label><input id={`ue-${u.id}`} name="email" type="email" defaultValue={u.email} className="input" /></div>
              <div>
                <label htmlFor={`ur-${u.id}`} className="label">Rôle</label>
                <select id={`ur-${u.id}`} name="role" defaultValue={u.role} className="input"><option value="SECRETARY">Secrétariat</option><option value="ADMIN">Administrateur</option></select>
              </div>
              <div><label htmlFor={`up-${u.id}`} className="label">Nouveau mot de passe</label><input id={`up-${u.id}`} name="password" type="password" className="input" placeholder="Laisser vide pour conserver" autoComplete="new-password" /></div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={u.active} disabled={u.id === me.id} className="size-4 accent-brand-600" /> Compte actif</label>
              {u.id === me.id && <input type="hidden" name="active" value="on" />}
              <div><SubmitButton className="btn-outline btn-sm">Enregistrer</SubmitButton></div>
            </ActionForm>
          </details>
        ))}
      </div>
    </div>
  );
}
