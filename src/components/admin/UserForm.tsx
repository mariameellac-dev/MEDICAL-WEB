"use client";

import { useState } from "react";
import { saveUserAction } from "@/app/admin/actions/users";
import { PERMISSIONS, PERM_KEYS, ROLES, ROLE_FORBIDDEN, ROLE_HINTS, ROLE_KEYS, ROLE_PERMS, isRole, type Perm, type Role } from "@/lib/permissions";
import { ActionForm, SubmitButton } from "./ActionForm";

type U = { id: string; name: string; email: string; role: string; permissions: string; doctorId: string | null; active: boolean };

export function UserForm({ u, doctors, canSuper, isSelf }: { u?: U; doctors: { id: string; name: string }[]; canSuper: boolean; isSelf?: boolean }) {
  const k = u?.id ?? "new";
  const [role, setRole] = useState<Role>(u && isRole(u.role) ? u.role : "SECRETARY");
  const initialCustom = u?.permissions ? u.permissions.split(",").filter((p): p is Perm => p in PERMISSIONS) : [];
  const [custom, setCustom] = useState(initialCustom.length > 0);
  const [perms, setPerms] = useState<Perm[]>(initialCustom.length ? initialCustom : ROLE_PERMS[role]);
  const shown = custom ? perms : ROLE_PERMS[role];

  return (
    <ActionForm action={saveUserAction} resetOnSuccess={!u} className="grid gap-4 sm:grid-cols-2">
      {u && <input type="hidden" name="id" value={u.id} />}
      <div><label htmlFor={`us-n-${k}`} className="label">Nom complet *</label><input id={`us-n-${k}`} name="name" required minLength={2} defaultValue={u?.name} className="input" /></div>
      <div><label htmlFor={`us-e-${k}`} className="label">Email de connexion *</label><input id={`us-e-${k}`} name="email" type="email" required defaultValue={u?.email} className="input" autoComplete="off" /></div>

      <fieldset className="sm:col-span-2" disabled={isSelf}>
        <legend className="label">Rôle *</legend>
        {isSelf && <input type="hidden" name="role" value={role} />}
        <div className="grid gap-2 sm:grid-cols-2">
          {ROLE_KEYS.filter((r) => r !== "SUPERADMIN" || canSuper).map((r) => (
            <label key={r} className="flex cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm has-[:checked]:border-med-400 has-[:checked]:bg-med-50">
              <input
                type="radio"
                name="role"
                value={r}
                checked={role === r}
                onChange={() => {
                  setRole(r);
                  setPerms((cur) => (custom ? cur : ROLE_PERMS[r]).filter((p) => !ROLE_FORBIDDEN[r].includes(p)));
                }}
                className="mt-0.5 accent-med-600"
              />
              <span><span className="font-semibold text-ink">{ROLES[r]}</span><span className="block text-muted">{ROLE_HINTS[r]}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      {role === "DOCTOR" && (
        <div className="sm:col-span-2">
          <label htmlFor={`us-d-${k}`} className="label">Fiche médecin associée *</label>
          <select id={`us-d-${k}`} name="doctorId" defaultValue={u?.doctorId ?? ""} required className="input">
            <option value="">— Choisir —</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <p className="hint">Le médecin ne voit que son planning et ses rendez-vous.</p>
        </div>
      )}

      {role !== "SUPERADMIN" && (
        <fieldset className="sm:col-span-2" disabled={isSelf}>
          <legend className="label flex w-full items-center justify-between">
            <span>Permissions</span>
            <label className="flex items-center gap-2 text-sm font-normal">
              <input type="checkbox" name="customPerms" checked={custom} onChange={(e) => { setCustom(e.target.checked); if (!e.target.checked) setPerms(ROLE_PERMS[role]); }} className="size-4 accent-med-600" /> Personnaliser
            </label>
          </legend>
          <div className="grid gap-1.5 rounded-xl border border-line p-3 sm:grid-cols-2">
            {PERM_KEYS.filter((p) => !ROLE_FORBIDDEN[role].includes(p)).map((p) => (
              <label key={p} className={`flex items-center gap-2 text-sm ${custom ? "" : "text-muted"}`}>
                <input
                  type="checkbox"
                  name="perms"
                  value={p}
                  disabled={!custom}
                  checked={shown.includes(p)}
                  onChange={(e) => setPerms((cur) => (e.target.checked ? [...cur, p] : cur.filter((x) => x !== p)))}
                  className="size-4 accent-med-600"
                />
                {PERMISSIONS[p]}
              </label>
            ))}
          </div>
          {!custom && <p className="hint">Droits par défaut du rôle. Cochez « Personnaliser » pour les ajuster.</p>}
        </fieldset>
      )}

      {!u ? (
        <div className="sm:col-span-2">
          <label htmlFor={`us-p-${k}`} className="label">Mot de passe initial *</label>
          <input id={`us-p-${k}`} name="password" type="password" minLength={10} required className="input" autoComplete="new-password" />
          <p className="hint">10 caractères minimum ; l&apos;utilisateur le changera dans « Mon compte ».</p>
        </div>
      ) : (
        !isSelf && (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="active" defaultChecked={u.active} className="size-4 accent-med-600" /> Compte actif
          </label>
        )
      )}
      {u && isSelf && <input type="hidden" name="active" value="on" />}
      <div className="flex justify-end sm:col-span-2"><SubmitButton className="btn-primary btn-sm">{u ? "Enregistrer" : "Créer le compte"}</SubmitButton></div>
    </ActionForm>
  );
}
