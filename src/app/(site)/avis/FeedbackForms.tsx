"use client";

import { useActionState, useState } from "react";
import { sendReviewAction, sendSurveyAction, type FormState } from "../actions";
import { AntiBotFields } from "@/components/site/AntiBotFields";
import { CheckIcon } from "@/components/icons";
import { MOODS, type MoodKey } from "@/lib/feedback";

function Done({ title, text }: { title: string; text: string }) {
  return (
    <div role="status" className="card flex items-start gap-4 p-6">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
        <CheckIcon size={20} />
      </span>
      <div>
        <p className="font-bold text-royal-900">{title}</p>
        <p className="mt-1 text-muted">{text}</p>
      </div>
    </div>
  );
}

/** Enquête de satisfaction : une émoticône, puis un commentaire facultatif (obligatoire si mécontent). */
export function SurveyForm({ token, services }: { token: string; services: string[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(sendSurveyAction, {});
  const [mood, setMood] = useState<MoodKey | "">("");
  const fe = state.fieldErrors ?? {};
  const angry = mood === "ANGRY";

  if (state.ok) {
    return state.data?.mood === "ANGRY" ? (
      <Done title="Merci, votre plainte est transmise" text="Nous sommes désolés. La direction l'examine et vous rappelle si vous avez laissé votre numéro." />
    ) : (
      <Done title="Merci pour votre réponse !" text="Votre avis nous aide à améliorer l'accueil et les soins." />
    );
  }

  return (
    <form action={action} className="card relative space-y-5 p-6 sm:p-7" noValidate>
      <AntiBotFields token={token} />
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}

      <fieldset>
        <legend className="text-lg font-bold text-royal-900">Comment s&apos;est passée votre visite ?</legend>
        <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
          {MOODS.map((m) => {
            const sel = mood === m.key;
            return (
              <label
                key={m.key}
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 px-1 py-3 text-center transition-all sm:py-4 ${
                  sel ? "scale-105 border-brand-600 bg-brand-50 shadow-sm" : "border-line bg-white hover:border-brand-300 hover:bg-brand-50/40"
                }`}
              >
                <input type="radio" name="mood" value={m.key} checked={sel} onChange={() => setMood(m.key)} className="sr-only" />
                <span aria-hidden className={`text-4xl leading-none transition-transform sm:text-5xl ${sel ? "" : "grayscale-[35%]"}`}>{m.emoji}</span>
                <span className={`text-xs font-semibold sm:text-sm ${sel ? "text-brand-700" : "text-royal-900"}`}>{m.label}</span>
              </label>
            );
          })}
        </div>
        {fe.mood && <p className="error-text">{fe.mood}</p>}
      </fieldset>

      {mood && (
        <div className="step-in space-y-5">
          <div>
            <label htmlFor="sv-service" className="label">Service concerné</label>
            <select id="sv-service" name="service" defaultValue="" className="input">
              <option value="">Non précisé</option>
              {services.map((s) => <option key={s} value={s}>{s}</option>)}
              <option value="Accueil / Secrétariat">Accueil / Secrétariat</option>
              <option value="Caisse">Caisse</option>
            </select>
          </div>
          <div>
            <label htmlFor="sv-comment" className="label">
              {angry ? "Votre plainte" : "Votre commentaire"} {angry ? <span className="text-red-700">*</span> : <span className="font-normal text-muted">(facultatif)</span>}
            </label>
            <textarea
              id="sv-comment"
              name="comment"
              rows={4}
              maxLength={1500}
              className="input"
              placeholder={angry ? "Expliquez-nous ce qui s'est passé…" : "Ce qui vous a plu, ce que nous pouvons améliorer…"}
              aria-invalid={!!fe.comment}
            />
            {fe.comment && <p className="error-text">{fe.comment}</p>}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="sv-name" className="label">Nom <span className="font-normal text-muted">(facultatif)</span></label>
              <input id="sv-name" name="name" autoComplete="name" className="input" />
            </div>
            <div>
              <label htmlFor="sv-phone" className="label">Téléphone <span className="font-normal text-muted">{angry ? "(pour être rappelé)" : "(facultatif)"}</span></label>
              <input id="sv-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" className="input" />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full text-base" disabled={pending}>
            {pending ? "Envoi…" : angry ? "Envoyer ma plainte" : "Envoyer mon avis"}
          </button>
        </div>
      )}
    </form>
  );
}

/** Avis patient : publié sur le site après validation par la clinique. */
export function ReviewForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(sendReviewAction, {});
  const [rating, setRating] = useState(0);
  const fe = state.fieldErrors ?? {};

  if (state.ok) return <Done title="Merci pour votre avis !" text="Il sera publié sur le site après relecture par notre équipe." />;

  return (
    <form action={action} className="card relative space-y-5 p-6 sm:p-7" noValidate>
      <AntiBotFields token={token} />
      {state.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>}
      <fieldset>
        <legend className="label">Votre note <span className="text-red-700">*</span></legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer p-0.5" title={`${n} sur 5`}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <span aria-hidden className={`text-4xl leading-none transition-colors ${n <= rating ? "text-sun-500" : "text-line hover:text-sun-300"}`}>★</span>
              <span className="sr-only">{n} étoile{n > 1 ? "s" : ""}</span>
            </label>
          ))}
        </div>
        {fe.rating && <p className="error-text">{fe.rating}</p>}
      </fieldset>
      <div>
        <label htmlFor="rv-text" className="label">Votre commentaire <span className="text-red-700">*</span></label>
        <textarea id="rv-text" name="text" rows={4} maxLength={800} required className="input" placeholder="Racontez votre consultation…" aria-invalid={!!fe.text} />
        {fe.text && <p className="error-text">{fe.text}</p>}
      </div>
      <div>
        <label htmlFor="rv-author" className="label">Prénom ou initiales <span className="text-red-700">*</span></label>
        <input id="rv-author" name="author" required className="input" placeholder="Ex. Awa K." aria-invalid={!!fe.author} />
        {fe.author ? <p className="error-text">{fe.author}</p> : <p className="hint">Affiché avec votre avis. Évitez votre nom complet.</p>}
      </div>
      <button type="submit" className="btn-primary w-full text-base" disabled={pending}>
        {pending ? "Envoi…" : "Publier mon avis"}
      </button>
    </form>
  );
}
