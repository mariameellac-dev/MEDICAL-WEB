"use client";

import { useActionState, useState } from "react";
import { loginAction } from "../actions/auth";
import { IcEye, IcEyeOff } from "@/components/admin/icons";

/** Formulaire de connexion. « space » distingue l'espace administration de l'espace secrétariat. */
export function LoginForm({ space = "admin" }: { space?: "admin" | "secretariat" }) {
  const [state, action, pending] = useActionState(loginAction, {} as { error?: string });
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState("CapsLock"));

  return (
    <form action={action} className="card space-y-4 p-6">
      <input type="hidden" name="space" value={space} />
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" />
      </div>
      <div>
        <label htmlFor="password" className="label">Mot de passe</label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            onKeyUp={onKey}
            onKeyDown={onKey}
            className="input pr-12"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-pressed={show}
            aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            title={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute inset-y-1 right-1 flex w-10 items-center justify-center rounded-lg text-med-700 hover:bg-med-50 focus-visible:outline-2 focus-visible:outline-med-600"
          >
            {show ? <IcEyeOff size={20} /> : <IcEye size={20} />}
          </button>
        </div>
        {caps && <p className="mt-1.5 text-sm font-semibold text-amber-700">Attention : la touche Verr. Maj est activée.</p>}
      </div>
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
