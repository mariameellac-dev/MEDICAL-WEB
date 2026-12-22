"use client";

import { useState } from "react";
import { saveUserAction } from "@/app/admin/actions/users";
import { ROLES, ROLE_HINTS, isRole, type Role } from "@/lib/permissions";
import { ActionForm, SubmitButton } from "./ActionForm";
import { IcEye, IcEyeOff } from "./icons";

type U = { id: string; name: string; email: string; role: string; permissions: string; doctorId: string | null; active: boolean };

/** Formulaire simple : email, mot de passe (à la création) et rôle. Les droits suivent le rôle. */
export function UserForm({ u, doctors, canSuper, isSelf }: { u?: U; doctors: { id: string; name: string }[]; canSuper: boolean; isSelf?: boolean }) {
  const k = u?.id ?? "new";
  const [role, setRole] = useState<Role>(u && isRole(u.role) ? u.role : "SECRETARY");
  const [show, setShow] = useState(false);
  const choices: Role[] = [
    "SECRETARY",
    "ADMIN",
    ...(canSuper || role === "SUPERADMIN" ? (["SUPERADMIN"] as Role[]) : []),
    ...(u?.role === "DOCTOR" ? (["DOCTOR"] as Role[]) : []),
  ];

  return (
    <ActionForm action={saveUserAction} resetOnSuccess={!u} className="grid gap-4">
      {u && <input type="hidden" name="id" value={u.id} />}
      {u && <input type="hidden" name="name" value={u.name} />}

      <div>
        <label htmlFor={`us-e-${k}`} className="label">Email de connexion *</label>
        <input id={`us-e-${k}`} name="email" type="email" required defaultValue={u?.email} className="input" autoComplete="off" placeholder="exemple@societemedicaledesongon.ci" />
      </div>

      {!u && (
        <div>
          <label htmlFor={`us-p-${k}`} className="label">Mot de passe *</label>
          <div className="relative">
            <input id={`us-p-${k}`} name="password" type={show ? "text" : "password"} minLength={10} required className="input pr-12" autoComplete="new-password" />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
              className="absolute inset-y-0 right-1 my-auto inline-flex size-10 items-center justify-center rounded-lg text-muted hover:text-med-700"
            >
              {show ? <IcEyeOff size={20} /> : <IcEye size={20} />}
            </button>
          </div>
          <p className="hint">10 caractères minimum.</p>
        </div>
      )}

      <div>
        <label htmlFor={`us-r-${k}`} className="label">Rôle *</label>
        {isSelf && <input type="hidden" name="role" value={role} />}
        <select id={`us-r-${k}`} name={isSelf ? undefined : "role"} value={role} disabled={isSelf} onChange={(e) => setRole(e.target.value as Role)} className="input">
          {choices.map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}
        </select>
        <p className="hint">{ROLE_HINTS[role]}</p>
      </div>

      {role === "DOCTOR" && (
        <div>
          <label htmlFor={`us-d-${k}`} className="label">Fiche médecin associée *</label>
          <select id={`us-d-${k}`} name="doctorId" defaultValue={u?.doctorId ?? ""} required className="input">
            <option value="">— Choisir —</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      )}

      {u && !isSelf && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={u.active} className="size-4 accent-med-600" /> Compte actif
        </label>
      )}
      {u && isSelf && <input type="hidden" name="active" value="on" />}
      <div className="flex justify-end"><SubmitButton className="btn-primary btn-sm">{u ? "Enregistrer" : "Créer le compte"}</SubmitButton></div>
    </ActionForm>
  );
}
