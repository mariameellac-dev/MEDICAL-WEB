"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { createAppointmentAction, deleteAppointmentAction, editAppointmentAction, getAppointmentDetailAction, handleRequestAction, searchPatientsAction, setStatusAction, type AppointmentDetail } from "@/app/admin/actions/appointments";
import { ActionForm, Modal, RowMenu, SubmitButton, useModal } from "./ActionForm";
import { IcCalendarCheck, IcCheck, IcClock, IcDots, IcEdit, IcEye, IcTrash, IcUser, IcX } from "./icons";
import { StatusBadge } from "./ui";

export type DoctorOpt = { id: string; name: string; specialtyIds: string[]; duration: number };
export type Opt = { id: string; name: string };
export type ServiceOpt = { id: string; name: string; specialtyId: string | null; doctorIds: string[] };

const longFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const shortFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const fmtDay = (k: string) => longFmt.format(new Date(`${k}T12:00:00Z`));

// ------------------------------------------------------------------ Choix d'un créneau réellement libre
function useAvailability(doctorId: string) {
  // Résultat rattaché au médecin demandé : changer de médecin réaffiche le chargement sans remise à zéro dans l'effet.
  const [state, setState] = useState<{ id: string; days?: Record<string, string[]>; err?: string } | null>(null);
  useEffect(() => {
    if (!doctorId) return;
    let live = true;
    fetch(`/api/admin/disponibilites?medecin=${encodeURIComponent(doctorId)}&jours=60`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => live && setState({ id: doctorId, days: j.days }))
      .catch(() => live && setState({ id: doctorId, err: "Impossible de charger les disponibilités." }));
    return () => {
      live = false;
    };
  }, [doctorId]);
  const cur = state?.id === doctorId ? state : null;
  return { days: cur?.days ?? null, err: cur?.err ?? "" };
}

/** Date puis créneaux libres (aucun créneau réservé ou bloqué n'est proposé). Option « hors horaires ». */
export function SlotChooser({ doctorId, date, time, onDate, onTime, allowForce = true }: { doctorId: string; date: string; time: string; onDate: (d: string) => void; onTime: (t: string) => void; allowForce?: boolean }) {
  const { days, err } = useAvailability(doctorId);
  const [force, setForce] = useState(false);
  const free = useMemo(() => (days ? Object.entries(days).filter(([, s]) => s.length) : []), [days]);
  if (!doctorId) return <p className="text-sm text-muted">Choisissez d&apos;abord un médecin.</p>;
  if (err) return <p className="text-sm text-red-700">{err}</p>;
  if (!days) return <div className="h-24 animate-pulse rounded-xl bg-med-50" aria-busy="true" />;
  const slots = date && days[date] ? days[date] : [];
  return (
    <div className="space-y-4">
      <div>
        <p className="label">Date</p>
        {free.length === 0 && !force ? (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Aucun créneau libre sur les 60 prochains jours.</p>
        ) : (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {free.slice(0, 40).map(([k, s]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  onDate(k);
                  onTime("");
                }}
                aria-pressed={date === k}
                className={`shrink-0 rounded-xl border px-3 py-2 text-left text-sm ${date === k ? "border-med-600 bg-med-600 text-white" : "border-line bg-white hover:border-med-300"}`}
              >
                <span className="block font-semibold capitalize">{shortFmt.format(new Date(`${k}T12:00:00Z`))}</span>
                <span className={`block text-xs ${date === k ? "text-white/80" : "text-muted"}`}>{s.length} libre{s.length > 1 ? "s" : ""}</span>
              </button>
            ))}
          </div>
        )}
        {force && <input type="date" value={date} onChange={(e) => onDate(e.target.value)} className="input mt-2 w-auto" aria-label="Date (hors horaires)" />}
      </div>
      {date && (
        <div>
          <p className="label">Créneaux disponibles · <span className="font-normal capitalize text-muted">{fmtDay(date)}</span></p>
          {slots.length > 0 && !force ? (
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
              {slots.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTime(t)}
                  aria-pressed={time === t}
                  className={`rounded-lg border px-2 py-2 text-sm font-semibold tabular-nums ${time === t ? "border-med-600 bg-med-600 text-white" : "border-line bg-white hover:border-med-300 hover:bg-med-50"}`}
                >
                  {t}
                </button>
              ))}
            </div>
          ) : force ? (
            <input type="time" value={time} onChange={(e) => onTime(e.target.value)} className="input w-auto" aria-label="Heure (hors horaires)" />
          ) : (
            <p className="text-sm text-muted">Aucun créneau libre ce jour.</p>
          )}
        </div>
      )}
      {allowForce && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" name="force" checked={force} onChange={(e) => setForce(e.target.checked)} className="size-4 accent-med-600" />
          Forcer un horaire hors des plages du médecin (urgence, rattrapage). Les doubles réservations restent impossibles.
        </label>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Assistant « Nouveau rendez-vous »
type PatientPick = { id: string; code: string; name: string; phone: string; email: string };
const STEPS = ["Patient", "Consultation", "Créneau", "Motif", "Récapitulatif"];

export function AppointmentWizard({
  specialties,
  doctors,
  services,
  preset,
}: {
  specialties: Opt[];
  doctors: DoctorOpt[];
  services: ServiceOpt[];
  preset?: { doctorId?: string; date?: string; time?: string; patient?: PatientPick };
}) {
  const [step, setStep] = useState(preset?.patient ? 1 : 0);
  const [patient, setPatient] = useState<PatientPick | null>(preset?.patient ?? null);
  const [newP, setNewP] = useState({ lastName: "", firstName: "", phone: "", email: "" });
  const [mode, setMode] = useState<"search" | "new">(preset?.patient ? "search" : "search");
  const presetDoc = doctors.find((d) => d.id === preset?.doctorId);
  const [specialtyId, setSpecialtyId] = useState(presetDoc?.specialtyIds[0] ?? (specialties.length === 1 ? specialties[0].id : ""));
  const [doctorId, setDoctorId] = useState(presetDoc?.id ?? "");
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState(preset?.date ?? "");
  const [time, setTime] = useState(preset?.time ?? "");
  const [reason, setReason] = useState("");
  const [q, setQ] = useState("");
  const [hit, setHit] = useState<{ q: string; r: PatientPick[] } | null>(null);
  const found = q.trim().length >= 2 && hit?.q === q ? hit.r : null;
  const [searching, start] = useTransition();
  const modal = useModal();
  const router = useRouter();

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => start(async () => setHit({ q, r: await searchPatientsAction(q) })), 250);
    return () => clearTimeout(t);
  }, [q]);

  const docs = doctors.filter((d) => !specialtyId || d.specialtyIds.includes(specialtyId));
  const servs = services.filter((s) => (!s.specialtyId || s.specialtyId === specialtyId) && (!s.doctorIds.length || s.doctorIds.includes(doctorId)));
  const doc = doctors.find((d) => d.id === doctorId);
  const newOk = newP.lastName.trim().length >= 2 && newP.firstName.trim().length >= 2 && newP.phone.replace(/\D/g, "").length >= 8;
  const can = [patient || (mode === "new" && newOk), specialtyId && doctorId, date && time, true, true][step];
  const patientLabel = patient ? `${patient.name} · ${patient.phone}` : `${newP.lastName.toUpperCase()} ${newP.firstName} · ${newP.phone} (nouvelle fiche)`;

  return (
    <ActionForm action={createAppointmentAction} onSuccess={() => !modal && router.push("/admin/rendez-vous")}>
      {/* Étapes */}
      <ol className="mb-5 flex items-center">
        {STEPS.map((label, i) => (
          <li key={label} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
            <button
              type="button"
              disabled={i > step}
              onClick={() => setStep(i)}
              className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${i < step ? "bg-mint-500 text-white" : i === step ? "bg-med-600 text-white ring-4 ring-med-100" : "border border-line bg-white text-muted"}`}
              aria-label={`Étape ${i + 1} : ${label}`}
            >
              {i < step ? <IcCheck size={14} /> : i + 1}
            </button>
            <span className={`ml-2 text-xs font-semibold ${i === step ? "inline text-ink" : "hidden sm:inline text-muted"}`}>{label}</span>
            {i < STEPS.length - 1 && <span className={`mx-2 h-0.5 min-w-3 flex-1 rounded ${i < step ? "bg-mint-500" : "bg-line"}`} />}
          </li>
        ))}
      </ol>

      {/* Valeurs envoyées */}
      {patient ? <input type="hidden" name="patientId" value={patient.id} /> : (
        <>
          <input type="hidden" name="lastName" value={newP.lastName} />
          <input type="hidden" name="firstName" value={newP.firstName} />
          <input type="hidden" name="phone" value={newP.phone} />
          <input type="hidden" name="email" value={newP.email} />
        </>
      )}
      <input type="hidden" name="specialtyId" value={specialtyId} />
      <input type="hidden" name="doctorId" value={doctorId} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />
      <input type="hidden" name="reason" value={reason} />

      {step === 0 && (
        <div className="space-y-4">
          <div className="flex rounded-lg border border-line p-0.5 text-sm font-semibold">
            <button type="button" onClick={() => setMode("search")} className={`flex-1 rounded-md px-3 py-1.5 ${mode === "search" ? "bg-med-600 text-white" : "text-ink/75"}`}>Patient existant</button>
            <button type="button" onClick={() => { setMode("new"); setPatient(null); }} className={`flex-1 rounded-md px-3 py-1.5 ${mode === "new" ? "bg-med-600 text-white" : "text-ink/75"}`}>Nouveau patient</button>
          </div>
          {mode === "search" ? (
            <div>
              {patient && (
                <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-mint-200 bg-mint-50 px-3 py-2.5 text-sm">
                  <span><strong>{patient.name}</strong> · {patient.code} · {patient.phone}</span>
                  <button type="button" className="text-xs font-semibold text-med-700 underline" onClick={() => setPatient(null)}>Changer</button>
                </div>
              )}
              <label htmlFor="wz-q" className="label">Rechercher par nom, téléphone ou identifiant</label>
              <input id="wz-q" value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="ex. KOUASSI ou 0758…" autoComplete="off" />
              <ul className="mt-2 max-h-60 space-y-1 overflow-y-auto">
                {searching && !found && <li className="px-2 py-1 text-sm text-muted">Recherche…</li>}
                {found?.length === 0 && (
                  <li className="px-2 py-1 text-sm text-muted">
                    Aucun patient trouvé.{" "}
                    <button type="button" className="font-semibold text-med-700 underline" onClick={() => setMode("new")}>Créer une fiche</button>
                  </li>
                )}
                {found?.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => { setPatient(p); setStep(1); }} className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm hover:bg-med-50 ${patient?.id === p.id ? "border-med-600" : "border-line"}`}>
                      <IcUser size={16} className="text-muted" />
                      <span className="min-w-0 flex-1"><strong>{p.name}</strong> <span className="text-muted">· {p.code}</span></span>
                      <span className="text-muted tabular-nums">{p.phone}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label htmlFor="wz-ln" className="label">Nom *</label><input id="wz-ln" className="input" value={newP.lastName} onChange={(e) => setNewP({ ...newP, lastName: e.target.value })} autoComplete="off" /></div>
              <div><label htmlFor="wz-fn" className="label">Prénom *</label><input id="wz-fn" className="input" value={newP.firstName} onChange={(e) => setNewP({ ...newP, firstName: e.target.value })} autoComplete="off" /></div>
              <div><label htmlFor="wz-ph" className="label">Téléphone *</label><input id="wz-ph" className="input" inputMode="tel" value={newP.phone} onChange={(e) => setNewP({ ...newP, phone: e.target.value })} placeholder="07 58 30 87 81" /></div>
              <div><label htmlFor="wz-em" className="label">Email</label><input id="wz-em" type="email" className="input" value={newP.email} onChange={(e) => setNewP({ ...newP, email: e.target.value })} /></div>
              <p className="hint sm:col-span-2">Une fiche patient est créée à la confirmation du rendez-vous.</p>
            </div>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <p className="label">Spécialité</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {specialties.map((s) => (
                <button key={s.id} type="button" aria-pressed={specialtyId === s.id} onClick={() => { setSpecialtyId(s.id); const d = doctors.filter((x) => x.specialtyIds.includes(s.id)); setDoctorId(d.length === 1 ? d[0].id : ""); setDate(""); setTime(""); }}
                  className={`rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${specialtyId === s.id ? "border-med-600 bg-med-50 text-med-700" : "border-line hover:border-med-300"}`}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          {specialtyId && (
            <div>
              <p className="label">Médecin</p>
              {docs.length === 0 ? <p className="text-sm text-muted">Aucun médecin actif pour cette spécialité.</p> : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {docs.map((d) => (
                    <button key={d.id} type="button" aria-pressed={doctorId === d.id} onClick={() => { setDoctorId(d.id); setDate(""); setTime(""); }}
                      className={`rounded-xl border px-3 py-2.5 text-left text-sm ${doctorId === d.id ? "border-med-600 bg-med-50" : "border-line hover:border-med-300"}`}>
                      <span className="block font-semibold text-ink">{d.name}</span>
                      <span className="text-xs text-muted">Consultation de {d.duration} min</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {step === 2 && <SlotChooser doctorId={doctorId} date={date} time={time} onDate={setDate} onTime={setTime} />}

      {step === 3 && (
        <div className="space-y-4">
          {servs.length > 0 && (
            <div>
              <label htmlFor="wz-sv" className="label">Prestation (facultatif)</label>
              <select id="wz-sv" className="input" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">— Consultation —</option>
                {servs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="wz-rs" className="label">Motif de consultation</label>
            <textarea id="wz-rs" className="input min-h-24" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif administratif (pas de détail médical)" />
            <p className="hint">{reason.length}/200 caractères</p>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <dl className="divide-y divide-line rounded-xl border border-line text-sm">
            {[
              ["Patient", patientLabel],
              ["Spécialité", specialties.find((s) => s.id === specialtyId)?.name ?? "—"],
              ["Médecin", doc?.name ?? "—"],
              ["Date et heure", date && time ? `${fmtDay(date)} à ${time}` : "—"],
              ["Prestation", services.find((s) => s.id === serviceId)?.name ?? "Consultation"],
              ["Motif", reason || "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-3 px-3 py-2.5">
                <dt className="w-32 shrink-0 text-muted">{k}</dt>
                <dd className="min-w-0 font-semibold text-ink first-letter:uppercase">{v}</dd>
              </div>
            ))}
          </dl>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-med-600" /> Envoyer la confirmation au patient (WhatsApp / SMS / email)</label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" defaultChecked className="mt-0.5 size-4 accent-med-600" /> Le patient accepte d&apos;être contacté pour ce rendez-vous</label>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-line pt-4">
        {step > 0 ? <button type="button" className="btn-ghost btn-sm" onClick={() => setStep(step - 1)}>Précédent</button> : <span />}
        {step < STEPS.length - 1 ? (
          <button type="button" className="btn-primary btn-sm" disabled={!can} onClick={() => setStep(step + 1)}>Continuer</button>
        ) : (
          <SubmitButton className="btn btn-sm bg-mint-600 text-white hover:bg-mint-700" pendingText="Réservation…">Confirmer la réservation</SubmitButton>
        )}
      </div>
    </ActionForm>
  );
}

// ------------------------------------------------------------------ Actions sur un rendez-vous
export type ApptLite = { id: string; status: string; doctorId: string; date: string; time: string; reason: string; patient: string; future: boolean };

const IcDoctorMini = () => <span className="inline-block size-4 rounded-full border-2 border-sky-500" aria-hidden="true" />;

export function AppointmentActions({ a, doctors, compact }: { a: ApptLite; doctors: DoctorOpt[]; compact?: boolean }) {
  const [modal, setModal] = useState<"view" | "edit" | "cancel" | "delete" | "validate" | "refuse" | null>(null);
  const pending = a.status === "PENDING";
  const quick = (status: string, label: string, icon: React.ReactNode, confirm?: string) => (
    <ActionForm action={setStatusAction} confirm={confirm}>
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="status" value={status} />
      <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-ink hover:bg-med-50">{icon}{label}</button>
    </ActionForm>
  );
  const live = !["CANCELLED", "REFUSED"].includes(a.status);
  const iconBtn = "inline-flex size-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-med-600";
  return (
    <>
      <span className="inline-flex items-center gap-0.5 align-middle">
        {pending && (
          <>
            <button type="button" onClick={() => setModal("validate")} className={`${iconBtn} bg-mint-600 text-white hover:bg-mint-700`} aria-label={`Valider le rendez-vous de ${a.patient}`} title="Valider">
              <IcCheck size={17} />
            </button>
            <button type="button" onClick={() => setModal("refuse")} className={`${iconBtn} mr-1 border border-red-200 text-red-600 hover:bg-red-50`} aria-label={`Refuser la demande de ${a.patient}`} title="Refuser">
              <IcX size={17} />
            </button>
          </>
        )}
        <button type="button" onClick={() => setModal("view")} className={`${iconBtn} text-med-700 hover:bg-med-50`} aria-label={`Voir le détail du rendez-vous de ${a.patient}`} title="Voir le détail">
          <IcEye size={17} />
        </button>
        {live && (
          <button type="button" onClick={() => setModal("edit")} className={`${iconBtn} text-med-600 hover:bg-med-50`} aria-label={`Modifier le rendez-vous de ${a.patient}`} title="Modifier">
            <IcEdit size={17} />
          </button>
        )}
        <button type="button" onClick={() => setModal("delete")} className={`${iconBtn} text-red-600 hover:bg-red-50`} aria-label={`Supprimer le rendez-vous de ${a.patient}`} title="Supprimer">
          <IcTrash size={17} />
        </button>
      <RowMenu icon={<IcDots />} label={`Actions pour ${a.patient}`}>
        {!compact && <Link href={`/admin/rendez-vous/${a.id}`} className="flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-med-50"><IcEye size={16} /> Voir les détails</Link>}
        {a.status === "PENDING" && quick("CONFIRMED", "Confirmer", <IcCheck size={16} className="text-mint-600" />)}
        {live && <button type="button" onClick={() => setModal("edit")} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-med-50"><IcEdit size={16} /> Modifier / reporter</button>}
        {["PENDING", "CONFIRMED"].includes(a.status) && quick("ARRIVED", "Patient arrivé", <IcUser size={16} className="text-violet-600" />)}
        {["CONFIRMED", "ARRIVED"].includes(a.status) && quick("IN_CONSULTATION", "En consultation", <IcDoctorMini />)}
        {["CONFIRMED", "ARRIVED", "IN_CONSULTATION", "NO_SHOW"].includes(a.status) && quick("HONORED", "Marquer terminé", <IcCalendarCheck size={16} className="text-mint-600" />)}
        {["PENDING", "CONFIRMED", "ARRIVED"].includes(a.status) && quick("NO_SHOW", "Patient absent", <IcClock size={16} className="text-orange-600" />)}
        {!live && quick("CONFIRMED", "Rétablir le rendez-vous", <IcCheck size={16} />, "Rétablir ce rendez-vous annulé ? Le créneau doit être encore libre.")}
        {live && <button type="button" onClick={() => setModal("cancel")} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-red-700 hover:bg-red-50"><IcX size={16} /> Annuler</button>}
      </RowMenu>
      </span>

      <Modal trigger={null} open={modal === "view"} onClose={() => setModal(null)} title="Détail du rendez-vous" description={a.patient} size="md">
        <AppointmentDetailView id={a.id} onEdit={live ? () => setModal("edit") : undefined} />
      </Modal>
      <Modal trigger={null} open={modal === "validate"} onClose={() => setModal(null)} title="Valider le rendez-vous" description={a.patient} size="sm">
        <ActionForm action={handleRequestAction}>
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="op" value="confirm" />
          <p className="text-sm text-ink">
            Confirmer le rendez-vous de <strong>{a.patient}</strong> le <strong>{fmtDay(a.date)}</strong> à <strong>{a.time}</strong> ?
          </p>
          <p className="mt-2 text-xs text-muted">La disponibilité du créneau est revérifiée au moment de valider. Pour changer la date, utilisez ✏️ Modifier.</p>
          <input type="hidden" name="notifyAsked" value="1" />
          <label className="mt-4 flex items-start gap-2 text-sm">
            <input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-med-600" /> Prévenir le patient (email / WhatsApp)
          </label>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className="btn-outline btn-sm">Plus tard</button>
            <SubmitButton className="btn btn-sm bg-mint-600 text-white hover:bg-mint-700" pendingText="Vérification du créneau…"><IcCheck size={16} /> Valider le rendez-vous</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
      <Modal trigger={null} open={modal === "refuse"} onClose={() => setModal(null)} title="Refuser la demande" description={a.patient} size="sm">
        <ActionForm action={handleRequestAction}>
          <input type="hidden" name="id" value={a.id} />
          <input type="hidden" name="op" value="refuse" />
          <p className="text-sm text-muted">Le créneau du {fmtDay(a.date)} à {a.time} sera libéré et de nouveau proposé sur le site.</p>
          <label htmlFor={`rf-${a.id}`} className="label mt-4">Motif du refus</label>
          <select id={`rf-${a.id}`} name="cancelReason" defaultValue="Créneau non disponible" className="input">
            <option>Créneau non disponible</option>
            <option>Médecin absent</option>
            <option>Demande en doublon</option>
            <option>Patient injoignable ou informations incomplètes</option>
            <option>Consultation non adaptée (orientation vers un autre service)</option>
            <option>Autre</option>
          </select>
          <input type="hidden" name="notifyAsked" value="1" />
          <label className="mt-4 flex items-start gap-2 text-sm">
            <input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-med-600" /> Prévenir le patient (email / WhatsApp)
          </label>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className="btn-outline btn-sm">Retour</button>
            <SubmitButton className="btn btn-sm bg-red-600 text-white hover:bg-red-700" pendingText="Refus…">Refuser la demande</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
      <Modal trigger={null} open={modal === "delete"} onClose={() => setModal(null)} title="Supprimer le rendez-vous" description={a.patient} size="sm">
        <ActionForm action={deleteAppointmentAction}>
          <input type="hidden" name="id" value={a.id} />
          <p className="text-sm text-ink">
            Supprimer définitivement le rendez-vous de <strong>{a.patient}</strong> du <strong>{fmtDay(a.date)}</strong> à <strong>{a.time}</strong> ?
          </p>
          <p className="mt-2 text-sm text-muted">Cette action est irréversible. Pour garder une trace, préférez « Annuler » dans le menu ⋮. Le patient n&apos;est pas prévenu.</p>
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={() => setModal(null)} className="btn-outline btn-sm">Garder</button>
            <SubmitButton className="btn btn-sm bg-red-600 text-white hover:bg-red-700" pendingText="Suppression…">Supprimer le rendez-vous</SubmitButton>
          </div>
        </ActionForm>
      </Modal>

      <Modal trigger={null} open={modal === "edit"} onClose={() => setModal(null)} title="Modifier le rendez-vous" description={a.patient} size="lg">
        <EditAppointmentForm a={a} doctors={doctors} />
      </Modal>
      <Modal trigger={null} open={modal === "cancel"} onClose={() => setModal(null)} title="Annuler le rendez-vous" description={a.patient} size="sm">
        <CancelForm id={a.id} future={a.future} />
      </Modal>
    </>
  );
}

/** Contenu de la modale « Voir le détail » : chargé à l'ouverture. */
function AppointmentDetailView({ id, onEdit }: { id: string; onEdit?: () => void }) {
  const [res, setRes] = useState<{ error: string } | { detail: AppointmentDetail } | null>(null);
  useEffect(() => {
    let alive = true;
    getAppointmentDetailAction(id).then((r) => alive && setRes(r)).catch(() => alive && setRes({ error: "Impossible de charger le rendez-vous. Réessayez." }));
    return () => { alive = false; };
  }, [id]);
  if (!res) return <div role="status" className="space-y-3"><span className="sr-only">Chargement…</span>{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-med-50" />)}</div>;
  if ("error" in res) return <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{res.error}</p>;
  const d = res.detail;
  const rows: [string, React.ReactNode][] = [
    ["Référence", <span key="r" className="font-mono">{d.ref}</span>],
    ["Statut", <StatusBadge key="s" status={d.status} />],
    ["Patient", d.patient],
    ["Téléphone", <a key="t" href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-med-700 hover:underline">{d.phone}</a>],
    ...(d.email ? [["Email", d.email] as [string, React.ReactNode]] : []),
    ["Date et heure", <span key="w" className="inline-block first-letter:uppercase">{d.when}</span>],
    ["Médecin / service", d.doctor],
    ...(d.specialty ? [["Spécialité", d.specialty] as [string, React.ReactNode]] : []),
    ["Assurance", d.insurance ?? "Non renseignée"],
    ["Motif", d.reason || "—"],
    ...(d.cancelReason ? [["Motif d'annulation", d.cancelReason] as [string, React.ReactNode]] : []),
    ["Origine", d.channel],
    ["Demande reçue le", d.createdAt],
  ];
  return (
    <div>
      <dl className="divide-y divide-line text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 py-2">
            <dt className="text-muted">{k}</dt>
            <dd className="min-w-0 break-words text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Link href={`/admin/rendez-vous/${d.id}`} className="btn-outline btn-sm">Ouvrir la fiche complète</Link>
        {onEdit && <button type="button" onClick={onEdit} className="btn-primary btn-sm"><IcEdit size={16} /> Modifier</button>}
      </div>
    </div>
  );
}

export function CancelForm({ id, future }: { id: string; future: boolean }) {
  return (
    <ActionForm action={setStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value="CANCELLED" />
      <p className="text-sm text-muted">Le créneau sera libéré et de nouveau proposé sur le site.</p>
      <label htmlFor={`cr-${id}`} className="label mt-4">Motif d&apos;annulation (facultatif)</label>
      <select id={`cr-${id}`} name="cancelReason" className="input">
        <option value="">— Non précisé —</option>
        <option>Demande du patient</option>
        <option>Médecin indisponible</option>
        <option>Doublon</option>
        <option>Fermeture de la clinique</option>
        <option>Autre</option>
      </select>
      <input type="hidden" name="notifyAsked" value="1" />
      {future && (
        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-med-600" />
          Prévenir le patient de l&apos;annulation
        </label>
      )}
      <div className="mt-6 flex justify-end">
        <SubmitButton className="btn btn-sm bg-red-600 text-white hover:bg-red-700" pendingText="Annulation…">Confirmer l&apos;annulation</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function EditAppointmentForm({ a, doctors }: { a: ApptLite; doctors: DoctorOpt[] }) {
  const [doctorId, setDoctorId] = useState(a.doctorId);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  return (
    <ActionForm action={editAppointmentAction}>
      <input type="hidden" name="id" value={a.id} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />
      <p className="mb-4 rounded-xl bg-med-50 px-3 py-2 text-sm text-med-900">
        Actuellement : <strong className="capitalize">{fmtDay(a.date)}</strong> à <strong>{a.time}</strong>. Choisissez un nouveau créneau pour reporter, ou modifiez seulement le motif.
      </p>
      <div className="grid gap-4">
        <div>
          <label htmlFor={`ed-doc-${a.id}`} className="label">Médecin</label>
          <select id={`ed-doc-${a.id}`} name="doctorId" value={doctorId} onChange={(e) => { setDoctorId(e.target.value); setDate(""); setTime(""); }} className="input">
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <SlotChooser doctorId={doctorId} date={date} time={time} onDate={setDate} onTime={setTime} />
        <div>
          <label htmlFor={`ed-rs-${a.id}`} className="label">Motif</label>
          <input id={`ed-rs-${a.id}`} name="reason" defaultValue={a.reason} maxLength={200} className="input" />
        </div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-med-600" /> Prévenir le patient en cas de report</label>
      </div>
      <div className="mt-6 flex justify-end">
        <SubmitButton className="btn-primary btn-sm">Enregistrer</SubmitButton>
      </div>
    </ActionForm>
  );
}
