"use client";

import { useState } from "react";
import { createUnavailabilityAction } from "@/app/admin/actions/appointments";
import { BLOCK_KINDS } from "@/lib/labels";
import { ActionForm, SubmitButton } from "./ActionForm";

/** Bloquer un créneau, une pause, un congé, un jour férié ou une fermeture exceptionnelle. */
export function BlockForm({ doctors, defaultDoctorId = "", defaultDate, lockDoctor, defaultKind = "BLOCK" }: { doctors: { id: string; name: string }[]; defaultDoctorId?: string; defaultDate: string; lockDoctor?: boolean; defaultKind?: string }) {
  const [kind, setKind] = useState(defaultKind);
  const [allDay, setAllDay] = useState(["LEAVE", "HOLIDAY", "CLOSURE"].includes(defaultKind));
  const clinicWide = kind === "HOLIDAY" || kind === "CLOSURE";
  return (
    <ActionForm action={createUnavailabilityAction} className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="bk-kind" className="label">Type</label>
        <select
          id="bk-kind"
          name="kind"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setAllDay(["LEAVE", "HOLIDAY", "CLOSURE"].includes(e.target.value));
          }}
          className="input"
        >
          {Object.entries(BLOCK_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {!lockDoctor && (
        <div className="sm:col-span-2">
          <label htmlFor="bk-doc" className="label">Concerne</label>
          <select id="bk-doc" name="doctorId" defaultValue={clinicWide ? "" : defaultDoctorId} key={clinicWide ? "c" : "d"} className="input">
            <option value="">Toute la clinique</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="allDay" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="size-4 accent-med-600" /> Journée(s) entière(s)
      </label>
      <div>
        <label htmlFor="bk-sd" className="label">Du</label>
        <input id="bk-sd" type="date" name="startDate" defaultValue={defaultDate} required className="input" />
      </div>
      <div>
        <label htmlFor="bk-ed" className="label">Au</label>
        <input id="bk-ed" type="date" name="endDate" defaultValue={defaultDate} className="input" />
      </div>
      {!allDay && (
        <>
          <div>
            <label htmlFor="bk-st" className="label">De</label>
            <input id="bk-st" type="time" name="startTime" defaultValue="12:00" step={300} className="input" />
          </div>
          <div>
            <label htmlFor="bk-et" className="label">À</label>
            <input id="bk-et" type="time" name="endTime" defaultValue="14:00" step={300} className="input" />
          </div>
        </>
      )}
      <div className="sm:col-span-2">
        <label htmlFor="bk-r" className="label">Motif interne (jamais affiché sur le site)</label>
        <input id="bk-r" name="reason" maxLength={200} className="input" placeholder="ex. Formation, congé annuel, Noël…" />
      </div>
      <p className="hint sm:col-span-2">Les créneaux de cette période disparaissent immédiatement du site public.</p>
      <div className="flex justify-end sm:col-span-2">
        <SubmitButton className="btn-primary btn-sm">Enregistrer</SubmitButton>
      </div>
    </ActionForm>
  );
}
