"use client";

import { useState } from "react";
import { handleRequestAction } from "@/app/admin/actions/appointments";
import { ActionForm, Modal, SubmitButton } from "./ActionForm";
import { SlotChooser, type DoctorOpt } from "./appointments-client";
import { IcCalendar, IcCheck, IcClock, IcEdit, IcPhone, IcX } from "./icons";

/** Données d'une demande, sérialisables (passées par les pages serveur). */
export type RequestInfo = {
  id: string;
  doctorId: string;
  doctor: string;
  specialty: string | null;
  service: string | null;
  date: string; // AAAA-MM-JJ
  time: string; // HH:MM
  dateLabel: string; // « mercredi 16 décembre 2026 »
  reason: string;
  insurance: string | null; // « AXA », « Sans assurance / Payant » ou null (non renseigné)
  patient: string;
  phone: string;
  phoneLabel: string;
  email: string | null;
  channel: string;
  received: string;
};

type Stage = "view" | "modify" | "propose" | "refuse";

const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 py-1.5 text-sm">
      <dt className="w-28 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 font-medium text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function NotifyBox({ label = "Prévenir le patient (email / WhatsApp)" }: { label?: string }) {
  return (
    <>
      <input type="hidden" name="notifyAsked" value="1" />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="notify" defaultChecked className="mt-0.5 size-4 accent-med-600" /> {label}
      </label>
    </>
  );
}

/** Choix d'un nouveau créneau (médecin + date + heure libre), partagé par « Modifier » et « Proposer ». */
function SlotStep({ r, doctors, op, onBack }: { r: RequestInfo; doctors: DoctorOpt[]; op: "modify" | "propose"; onBack: () => void }) {
  const [doctorId, setDoctorId] = useState(r.doctorId);
  const [date, setDate] = useState(op === "modify" ? r.date : "");
  const [time, setTime] = useState(op === "modify" ? r.time : "");
  const doc = doctors.find((d) => d.id === doctorId)?.name ?? r.doctor;
  const proposeText = date && time ? `Bonjour, la clinique vous propose un nouveau rendez-vous le ${date.split("-").reverse().join("/")} à ${time} avec ${doc}. Merci de nous confirmer.` : "";
  return (
    <ActionForm
      action={handleRequestAction}
      confirm={
        op === "modify"
          ? `Confirmer le rendez-vous de ${r.patient} le ${date.split("-").reverse().join("/")} à ${time} avec ${doc} ?`
          : `Proposer le ${date.split("-").reverse().join("/")} à ${time} à ${r.patient} ? La demande restera en attente.`
      }
      className="space-y-4"
    >
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="doctorId" value={doctorId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="time" value={time} />
      <p className="rounded-xl bg-med-50 px-3 py-2 text-sm text-med-900">
        {op === "modify" ? "Choisissez le nouveau créneau : le rendez-vous sera confirmé directement." : "Choisissez la date à proposer : la demande reste « En attente » jusqu'à la réponse du patient."}
        <span className="block text-xs text-muted">Demande initiale : {r.dateLabel} à {r.time}.</span>
      </p>
      <div>
        <label htmlFor={`rq-doc-${r.id}`} className="label">Médecin</label>
        <select id={`rq-doc-${r.id}`} value={doctorId} onChange={(e) => { setDoctorId(e.target.value); setDate(""); setTime(""); }} className="input">
          {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>
      <SlotChooser doctorId={doctorId} date={date} time={time} onDate={(d) => { setDate(d); setTime(""); }} onTime={setTime} />
      {op === "propose" && (
        <div>
          <label htmlFor={`rq-msg-${r.id}`} className="label">Note (facultatif, enregistrée dans l&apos;historique)</label>
          <input id={`rq-msg-${r.id}`} name="message" maxLength={300} className="input" placeholder="ex. Médecin indisponible le matin" />
        </div>
      )}
      <NotifyBox />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <button type="button" onClick={onBack} className="btn-ghost btn-sm">← Retour</button>
        <span className="flex flex-wrap gap-2">
          {op === "propose" && proposeText && (
            <a href={waLink(r.phone, proposeText)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">Écrire sur WhatsApp</a>
          )}
          <SubmitButton className="btn-primary btn-sm" pendingText="Enregistrement…">
            {op === "modify" ? "Modifier et confirmer" : "Proposer cette date"}
          </SubmitButton>
        </span>
      </div>
      {!(date && time) && <p className="text-right text-xs text-muted">Sélectionnez une date puis une heure.</p>}
    </ActionForm>
  );
}

/** Modale de validation d'une demande : informations, puis Confirmer / Modifier / Proposer / Refuser. */
export function RequestModal({ r, doctors, open, onClose }: { r: RequestInfo; doctors: DoctorOpt[]; open: boolean; onClose: () => void }) {
  const [stage, setStage] = useState<Stage>("view");
  const close = () => {
    setStage("view");
    onClose();
  };
  const titles: Record<Stage, string> = { view: "Demande de rendez-vous", modify: "Modifier le créneau", propose: "Proposer une autre date", refuse: "Refuser la demande" };

  return (
    <Modal trigger={null} open={open} onClose={close} title={titles[stage]} description={`${r.patient} · ${r.channel === "ONLINE" ? "demande du site" : "saisie secrétariat"} · reçue ${r.received}`} size="lg">
      {stage === "view" && (
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-line p-4">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-med-700">Patient</h3>
              <dl>
                <Row label="Nom">{r.patient}</Row>
                <Row label="Téléphone">
                  <a href={`tel:${r.phone}`} className="inline-flex items-center gap-1 text-med-700 underline"><IcPhone size={14} /> {r.phoneLabel}</a>
                </Row>
                <Row label="WhatsApp"><a href={waLink(r.phone, `Bonjour ${r.patient}, `)} target="_blank" rel="noreferrer" className="text-mint-700 underline">Écrire</a></Row>
                <Row label="Email">{r.email ? <a href={`mailto:${r.email}`} className="text-med-700 underline">{r.email}</a> : "—"}</Row>
              </dl>
            </section>
            <section className="rounded-xl border border-line p-4">
              <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-med-700">Rendez-vous demandé</h3>
              <dl>
                <Row label="Médecin">{r.doctor}</Row>
                <Row label="Spécialité">{r.specialty ?? "—"}</Row>
                {r.service && <Row label="Prestation">{r.service}</Row>}
                <Row label="Date"><span className="capitalize">{r.dateLabel}</span></Row>
                <Row label="Heure">{r.time}</Row>
              </dl>
            </section>
          </div>
          <section className="mt-4 rounded-xl bg-med-50/70 p-4">
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-med-700">Motif</h3>
            <p className="whitespace-pre-line text-sm text-ink">{r.reason || "Non précisé"}</p>
            <h3 className="mb-1 mt-3 text-xs font-bold uppercase tracking-wide text-med-700">Assurance</h3>
            <p className="text-sm font-semibold text-ink">{r.insurance ?? "Non renseignée"}</p>
          </section>

          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <ActionForm action={handleRequestAction} confirm={`Confirmer le rendez-vous de ${r.patient} le ${r.dateLabel} à ${r.time} ? Le patient recevra sa confirmation.`}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="op" value="confirm" />
              <SubmitButton className="btn w-full bg-mint-600 text-white hover:bg-mint-700" pendingText="Vérification du créneau…">
                <IcCheck size={18} /> Confirmer le rendez-vous
              </SubmitButton>
            </ActionForm>
            <button type="button" onClick={() => setStage("modify")} className="btn-outline w-full"><IcEdit size={18} /> Modifier le créneau</button>
            <button type="button" onClick={() => setStage("propose")} className="btn-outline w-full"><IcCalendar size={18} /> Proposer une autre date</button>
            <button type="button" onClick={() => setStage("refuse")} className="btn w-full border border-red-200 bg-white text-red-700 hover:bg-red-50"><IcX size={18} /> Refuser la demande</button>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><IcClock size={13} /> La disponibilité du créneau est revérifiée au moment de confirmer.</p>
        </div>
      )}

      {(stage === "modify" || stage === "propose") && <SlotStep r={r} doctors={doctors} op={stage} onBack={() => setStage("view")} />}

      {stage === "refuse" && (
        <ActionForm action={handleRequestAction} confirm={`Refuser définitivement la demande de ${r.patient} ?`} danger className="space-y-4">
          <input type="hidden" name="id" value={r.id} />
          <input type="hidden" name="op" value="refuse" />
          <p className="text-sm text-muted">Le créneau du {r.dateLabel} à {r.time} sera libéré et de nouveau proposé sur le site.</p>
          <div>
            <label htmlFor={`rq-rf-${r.id}`} className="label">Motif du refus</label>
            <select id={`rq-rf-${r.id}`} name="cancelReason" defaultValue="Créneau non disponible" className="input">
              <option>Créneau non disponible</option>
              <option>Médecin absent</option>
              <option>Demande en doublon</option>
              <option>Patient injoignable ou informations incomplètes</option>
              <option>Consultation non adaptée (orientation vers un autre service)</option>
              <option>Autre</option>
            </select>
          </div>
          <NotifyBox />
          <div className="flex justify-between gap-2 border-t border-line pt-4">
            <button type="button" onClick={() => setStage("view")} className="btn-ghost btn-sm">← Retour</button>
            <SubmitButton className="btn btn-sm bg-red-600 text-white hover:bg-red-700" pendingText="Refus…">Refuser la demande</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Modal>
  );
}

/** Bouton (ou ligne cliquable) qui ouvre la modale de validation. */
export function RequestButton({ r, doctors, className = "btn-primary btn-sm", children }: { r: RequestInfo; doctors: DoctorOpt[]; className?: string; children?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children ?? "Traiter la demande"}
      </button>
      <RequestModal r={r} doctors={doctors} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
