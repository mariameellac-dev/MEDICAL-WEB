"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { bookOnlineAction, type BookingResult } from "@/app/(site)/actions";
import { AntiBotFields } from "@/components/site/AntiBotFields";
import { SlotPicker } from "./SlotPicker";
import { CalendarIcon, CheckIcon, ChevronLeftIcon, SpecialtyIcon } from "@/components/icons";
import { t } from "@/i18n";
import { INSURERS, NO_INSURANCE, OTHER_INSURER } from "@/lib/insurance";

type Doctor = { id: string; slug: string; name: string; title: string; photo: string | null; duration: number; specialtyIds: string[]; days: string };
type Specialty = { id: string; slug: string; name: string; icon: string; summary: string };
type Step = 1 | 2 | 3;

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const dtFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Abidjan", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Consultation" },
  { n: 2, label: "Créneau" },
  { n: 3, label: "Coordonnées" },
];

/** Assistant de réservation en 3 étapes successives (page /rendez-vous et modale). */
export function BookingWizard({
  specialties,
  doctors,
  initialSpecialty,
  initialDoctor,
  token,
  inModal = false,
}: {
  specialties: Specialty[];
  doctors: Doctor[];
  initialSpecialty?: string;
  initialDoctor?: string;
  token: string;
  inModal?: boolean;
}) {
  const doctorsOf = (spId: string) => doctors.filter((d) => d.specialtyIds.includes(spId));
  const [specialtyId, setSpecialtyId] = useState(initialSpecialty ?? "");
  const [pickedDoctorId, setDoctorId] = useState(initialDoctor ?? "");
  const [startAt, setStartAt] = useState("");
  const [step, setStep] = useState<Step>(() =>
    initialDoctor || (initialSpecialty && doctorsOf(initialSpecialty).length === 1) ? 2 : 1
  );
  const [state, action, pending] = useActionState<BookingResult, FormData>(bookOnlineAction, {});
  const rootRef = useRef<HTMLDivElement>(null);
  const tracked = useRef(false);

  const sameDoctors = useMemo(
    () => (specialtyId ? doctors.filter((d) => d.specialtyIds.includes(specialtyId)) : doctors),
    [doctors, specialtyId]
  );
  // Une spécialité avec un seul médecin : sélection automatique
  const doctorId = pickedDoctorId || (specialtyId && sameDoctors.length === 1 ? sameDoctors[0].id : "");
  const doctor = doctors.find((d) => d.id === doctorId);
  const specialty = specialties.find((s) => s.id === specialtyId);

  const go = (n: Step) => {
    setStep(n);
    requestAnimationFrame(() => rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  // Événement de conversion GA4 – aucune donnée patient transmise (CDC §3.3 et §6)
  useEffect(() => {
    if (state.ok && !tracked.current) {
      tracked.current = true;
      window.gtag?.("event", "rendez_vous_confirme", { channel: "online" });
      rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [state.ok]);

  if (state.ok && state.appointment) {
    return (
      <div ref={rootRef} role="status" className="card mx-auto max-w-xl scroll-mt-32 p-7 text-center sm:p-10">
        <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-green-100 text-green-700">
          <CheckIcon size={32} />
        </span>
        <h2 className="mt-5 text-2xl">{state.appointment.pending ? "Demande de rendez-vous envoyée" : t.booking.confirmedTitle}</h2>
        <p className="mt-3 text-lg font-semibold text-royal-900 first-letter:uppercase">{state.appointment.date}</p>
        <p className="text-muted">avec {state.appointment.doctor}</p>
        <p className="mt-5 text-sm text-muted">
          {state.appointment.pending
            ? "Le créneau vous est réservé. Le secrétariat confirme votre demande au plus vite et vous recevez alors un message."
            : <>{t.booking.confirmedText} et un rappel la veille à 18 h. Présentez-vous 10 minutes avant l&apos;heure.</>}
        </p>
        <div className="mt-7 flex flex-col gap-3">
          <Link href={`/rendez-vous/gerer/${state.appointment.token}`} className="btn-outline">
            {t.booking.manageLink}
          </Link>
          <Link href="/" className="btn-ghost">Retour à l&apos;accueil</Link>
        </div>
      </div>
    );
  }

  const fe = state.fieldErrors ?? {};
  const canReach = (n: Step) => n === 1 || (n === 2 && !!doctorId) || (n === 3 && !!doctorId && !!startAt);
  const doctorLabel = doctor ? `${doctor.title} ${doctor.name}`.trim() : "";

  return (
    <div ref={rootRef} className={`mx-auto max-w-3xl ${inModal ? "scroll-mt-4" : "scroll-mt-32"}`}>
      {/* Progression : les 3 étapes sur un même trait */}
      <nav aria-label="Étapes de la réservation">
        <ol className="flex items-center">
          {STEPS.map(({ n, label }, idx) => {
            const current = n === step;
            const done = n < step;
            const reachable = canReach(n) && !current;
            return (
              <li key={n} className={`flex items-center ${idx < STEPS.length - 1 ? "min-w-0 flex-1" : "shrink-0"}`}>
                <button
                  type="button"
                  disabled={!reachable}
                  onClick={() => go(n)}
                  aria-current={current ? "step" : undefined}
                  className="group flex shrink-0 items-center gap-2 rounded-full py-1 pr-1 text-left disabled:cursor-default"
                >
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors ${
                      done ? "bg-green-600 text-white" : current ? "bg-brand-600 text-white ring-4 ring-brand-100" : "border-2 border-line bg-white text-muted"
                    }`}
                  >
                    {done ? <CheckIcon size={16} /> : n}
                  </span>
                  <span
                    className={`text-sm font-semibold whitespace-nowrap ${current ? "text-royal-900" : "hidden text-muted sm:inline"} ${reachable ? "group-hover:text-brand-700" : ""}`}
                  >
                    {label}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <span aria-hidden="true" className={`mx-2 h-1 min-w-4 flex-1 rounded-full transition-colors sm:mx-3 ${done ? "bg-green-600" : "bg-line"}`} />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="card mt-5 p-5 sm:p-7">
        {/* Étape 1 : consultation */}
        {step === 1 && (
          <section aria-labelledby="st1" className="step-in">
            <h3 id="st1" className="text-lg">{t.booking.chooseSpecialty}</h3>
            <div role="radiogroup" aria-labelledby="st1" className="mt-4 grid gap-2 sm:grid-cols-2">
              {specialties.map((s) => {
                const sel = s.id === specialtyId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="radio"
                    aria-checked={sel}
                    onClick={() => {
                      setSpecialtyId(s.id);
                      setDoctorId("");
                      setStartAt("");
                      if (doctorsOf(s.id).length === 1) go(2);
                    }}
                    className={`flex min-h-16 items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left transition-colors ${
                      sel ? "border-brand-600 bg-brand-50 ring-1 ring-brand-600" : "border-line hover:border-brand-300 hover:bg-brand-50/50"
                    }`}
                  >
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${sel ? "bg-brand-600 text-white" : "bg-brand-100 text-brand-700"}`}>
                      <SpecialtyIcon name={s.icon} size={20} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-royal-900">{s.name}</span>
                      {s.summary && <span className="block text-xs leading-snug text-muted">{s.summary}</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            {specialtyId && sameDoctors.length > 1 && (
              <div className="mt-6">
                <h3 id="st1b" className="text-lg">{t.booking.chooseDoctor}</h3>
                <div role="radiogroup" aria-labelledby="st1b" className="mt-4 grid gap-2 sm:grid-cols-2">
                  {sameDoctors.map((d) => {
                    const sel = d.id === pickedDoctorId;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        role="radio"
                        aria-checked={sel}
                        onClick={() => {
                          setDoctorId(d.id);
                          setStartAt("");
                          go(2);
                        }}
                        className={`flex min-h-14 flex-col items-start rounded-xl border bg-white px-4 py-3 text-left transition-colors ${
                          sel ? "border-royal-600 bg-royal-50 ring-1 ring-royal-600" : "border-line hover:border-royal-400 hover:bg-royal-50/50"
                        }`}
                      >
                        <span className="font-semibold text-royal-900">{`${d.title} ${d.name}`.trim()}</span>
                        <span className="text-xs text-muted">
                          {d.days} · {d.duration} min
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {doctorId && (
              <div className="mt-6 flex justify-end">
                <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => go(2)}>
                  Choisir un créneau
                </button>
              </div>
            )}
          </section>
        )}

        {/* Étape 2 : créneau */}
        {step === 2 && doctorId && (
          <section aria-labelledby="st2" className="step-in">
            <Summary
              icon={<SpecialtyIcon name={specialty?.icon ?? "stethoscope"} size={20} />}
              title={specialty?.name ?? doctorLabel}
              sub={specialty && doctorLabel !== specialty.name ? `${doctorLabel} · ${doctor?.days}` : doctor?.days}
              onChange={() => go(1)}
            />
            <h3 id="st2" className="mt-6 text-lg">Choisissez la date et l&apos;heure</h3>
            <div className="mt-4">
              <SlotPicker
                key={doctorId}
                doctorId={doctorId}
                value={startAt}
                onChange={setStartAt}
              />
            </div>
            <div className={`${inModal ? "sticky bottom-0" : ""} -mx-5 mt-6 flex flex-col gap-3 border-t border-line bg-white/95 px-5 py-4 backdrop-blur sm:-mx-7 sm:flex-row sm:items-center sm:justify-between sm:px-7`}>
              <p className="text-sm text-muted" aria-live="polite">
                {startAt ? (
                  <>
                    Créneau choisi :{" "}
                    <strong className="text-royal-900 first-letter:uppercase">{dtFmt.format(new Date(`${startAt}:00Z`))}</strong>
                  </>
                ) : (
                  "Choisissez une date puis une heure."
                )}
              </p>
              <button type="button" className="btn-primary w-full sm:w-auto" disabled={!startAt} onClick={() => go(3)}>
                Continuer
              </button>
            </div>
          </section>
        )}

        {/* Étape 3 : coordonnées */}
        {step === 3 && startAt && (
          <section aria-labelledby="st3" className="step-in">
            <Summary
              icon={<CalendarIcon size={20} />}
              title={<span className="first-letter:uppercase">{dtFmt.format(new Date(`${startAt}:00Z`))}</span>}
              sub={doctorLabel}
              onChange={() => go(2)}
            />
            <h3 id="st3" className="mt-6 text-lg">{t.booking.step3}</h3>

            <form action={action} className="relative mt-4 space-y-5" noValidate>
              <AntiBotFields token={token} />
              <input type="hidden" name="doctorId" value={doctorId} />
              <input type="hidden" name="specialtyId" value={specialtyId} />
              <input type="hidden" name="startAt" value={startAt} />

              {(state.error || fe.startAt) && (
                <div role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">
                  <p>{fe.startAt ?? state.error}</p>
                  {fe.startAt && (
                    <button type="button" className="mt-2 font-semibold underline" onClick={() => { setStartAt(""); go(2); }}>
                      Choisir un autre créneau
                    </button>
                  )}
                </div>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="b-last" name="lastName" label={t.booking.lastName} autoComplete="family-name" error={fe.lastName} />
                <Field id="b-first" name="firstName" label={t.booking.firstName} autoComplete="given-name" error={fe.firstName} />
              </div>
              <Field id="b-phone" name="phone" type="tel" inputMode="tel" label="Téléphone / WhatsApp" hint={t.booking.phoneHint} autoComplete="tel" error={fe.phone} placeholder="07 05 46 83 26" />
              <InsuranceFields error={fe.insured ?? fe.insurer ?? fe.insurerOther} />
              <Field id="b-email" name="email" type="email" label={t.booking.email} hint={t.booking.emailHint} autoComplete="email" error={fe.email} required={false} />
              <div>
                <label htmlFor="b-reason" className="label">{t.booking.reason}</label>
                <textarea id="b-reason" name="reason" rows={2} maxLength={200} className="input" aria-describedby="h-reason" aria-invalid={!!fe.reason} />
                <p id="h-reason" className={fe.reason ? "error-text" : "hint"}>{fe.reason ?? t.booking.reasonHint}</p>
              </div>
              <div>
                <label className="flex items-start gap-3 text-sm leading-relaxed">
                  <input type="checkbox" name="consent" required className="mt-1 size-5 shrink-0 accent-brand-600" aria-invalid={!!fe.consent} aria-describedby={fe.consent ? "e-consent" : undefined} />
                  <span>
                    {t.booking.consent}{" "}
                    <Link href="/politique-de-confidentialite" target="_blank" className="font-semibold text-royal-700 underline">
                      politique de confidentialité
                    </Link>
                    . <span className="text-red-700">*</span>
                  </span>
                </label>
                {fe.consent && <p id="e-consent" className="error-text">{fe.consent}</p>}
              </div>
              <button type="submit" className="btn-primary w-full text-base" disabled={pending}>
                {pending ? t.booking.confirming : t.booking.confirm}
              </button>
            </form>
          </section>
        )}

        {step > 1 && (
          <div className="mt-6 border-t border-line pt-4">
            <button type="button" className="btn-ghost btn-sm" onClick={() => go((step - 1) as Step)}>
              <ChevronLeftIcon size={16} /> Étape précédente
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** « Êtes-vous assuré ? » puis, si oui, le choix de l'assurance. */
function InsuranceFields({ error }: { error?: string }) {
  const [insured, setInsured] = useState<"" | "oui" | "non">("");
  const [insurer, setInsurer] = useState("");
  return (
    <fieldset aria-describedby={error ? "e-insured" : undefined}>
      <legend className="label">
        Êtes-vous assuré ? <span className="text-red-700">*</span>
      </legend>
      <div className="mt-1 grid grid-cols-2 gap-2">
        {(["oui", "non"] as const).map((v) => (
          <label
            key={v}
            className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-base font-semibold transition-colors ${
              insured === v ? "border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600" : "border-line bg-white text-royal-900 hover:border-brand-300"
            }`}
          >
            <input type="radio" name="insured" value={v} required checked={insured === v} onChange={() => setInsured(v)} className="size-4 accent-brand-600" />
            {v === "oui" ? (
              "Oui"
            ) : (
              <span className="flex flex-col leading-tight">
                Non
                <span className="text-xs font-medium text-muted">{NO_INSURANCE}</span>
              </span>
            )}
          </label>
        ))}
      </div>
      {insured === "oui" && (
        <div className="mt-3">
          <label htmlFor="b-insurer" className="label">
            Si oui, quelle assurance ? <span className="text-red-700">*</span>
          </label>
          <select id="b-insurer" name="insurer" required value={insurer} onChange={(e) => setInsurer(e.target.value)} className="input">
            <option value="" disabled>Choisissez votre assurance</option>
            {INSURERS.map((i) => <option key={i} value={i}>{i}</option>)}
            <option value={OTHER_INSURER}>{OTHER_INSURER}</option>
          </select>
          {insurer === OTHER_INSURER && (
            <div className="mt-3">
              <label htmlFor="b-insurer-other" className="label">
                Nom de votre assurance <span className="text-red-700">*</span>
              </label>
              <input id="b-insurer-other" name="insurerOther" type="text" required maxLength={60} autoFocus placeholder="Écrivez le nom de votre assurance" className="input" />
            </div>
          )}
        </div>
      )}
      {error && <p id="e-insured" className="error-text">{error}</p>}
    </fieldset>
  );
}

function Summary({ icon, title, sub, onChange }: { icon: React.ReactNode; title: React.ReactNode; sub?: string; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-royal-50 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white text-royal-600">{icon}</span>
        <div className="min-w-0">
          <p className="font-semibold text-royal-900">{title}</p>
          {sub && <p className="text-sm text-muted">{sub}</p>}
        </div>
      </div>
      <button type="button" className="btn-ghost btn-sm shrink-0" onClick={onChange}>
        {t.booking.change}
      </button>
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  required = true,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; hint?: string; error?: string }) {
  const desc = error ? `e-${id}` : hint ? `h-${id}` : undefined;
  return (
    <div>
      <label htmlFor={id} className="label">
        {label} {required && <span className="text-red-700">*</span>}
      </label>
      <input id={id} className="input" required={required} aria-invalid={!!error} aria-describedby={desc} {...rest} />
      {error ? <p id={`e-${id}`} className="error-text">{error}</p> : hint ? <p id={`h-${id}`} className="hint">{hint}</p> : null}
    </div>
  );
}
