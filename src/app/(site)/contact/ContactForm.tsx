"use client";

import { useActionState } from "react";
import { sendContactAction, type FormState } from "../actions";
import { AntiBotFields } from "@/components/site/AntiBotFields";
import { CheckIcon } from "@/components/icons";

export function ContactForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(sendContactAction, {});
  const fe = state.fieldErrors ?? {};

  if (state.ok) {
    return (
      <div role="status" className="card flex items-start gap-4 p-6">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
          <CheckIcon size={20} />
        </span>
        <div>
          <p className="font-bold text-royal-900">Message envoyé</p>
          <p className="mt-1 text-muted">Merci, notre équipe vous répondra rapidement. Pour une urgence, appelez-nous directement.</p>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="card relative space-y-5 p-6 sm:p-7" noValidate>
      <AntiBotFields token={token} />
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <div>
        <label htmlFor="c-name" className="label">Nom et prénom</label>
        <input id="c-name" name="name" className="input" autoComplete="name" required aria-invalid={!!fe.name} aria-describedby={fe.name ? "e-name" : undefined} />
        {fe.name && <p id="e-name" className="error-text">{fe.name}</p>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="c-phone" className="label">Téléphone</label>
          <input id="c-phone" name="phone" type="tel" inputMode="tel" className="input" autoComplete="tel" placeholder="07 58 30 87 81" aria-invalid={!!fe.phone} aria-describedby={fe.phone ? "e-phone" : undefined} />
          {fe.phone && <p id="e-phone" className="error-text">{fe.phone}</p>}
        </div>
        <div>
          <label htmlFor="c-email" className="label">Email</label>
          <input id="c-email" name="email" type="email" className="input" autoComplete="email" aria-invalid={!!fe.email} aria-describedby={fe.email ? "e-email" : undefined} />
          {fe.email && <p id="e-email" className="error-text">{fe.email}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="c-subject" className="label">Objet</label>
        <select id="c-subject" name="subject" className="input" defaultValue="Renseignement">
          <option>Renseignement</option>
          <option>Rendez-vous</option>
          <option>Documents et résultats</option>
          <option>Facturation</option>
          <option>Suggestion</option>
          <option>Autre</option>
        </select>
      </div>
      <div>
        <label htmlFor="c-message" className="label">Message</label>
        <textarea id="c-message" name="message" rows={5} className="input" required aria-invalid={!!fe.message} aria-describedby={fe.message ? "e-message" : "h-message"} />
        {fe.message ? (
          <p id="e-message" className="error-text">{fe.message}</p>
        ) : (
          <p id="h-message" className="hint">N&apos;indiquez pas d&apos;informations médicales détaillées. Pour un rendez-vous, utilisez la réservation en ligne.</p>
        )}
      </div>
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={pending}>
        {pending ? "Envoi…" : "Envoyer le message"}
      </button>
    </form>
  );
}
