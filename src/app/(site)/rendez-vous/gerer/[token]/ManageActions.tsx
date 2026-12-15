"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { cancelByTokenAction, rescheduleByTokenAction, type FormState } from "../../../actions";
import { SlotPicker } from "@/components/booking/SlotPicker";
import { CheckIcon } from "@/components/icons";

export function ManageActions({ token, doctorId, current }: { token: string; doctorId: string; current: string }) {
  const [mode, setMode] = useState<"idle" | "cancel" | "move">("idle");
  const [startAt, setStartAt] = useState("");
  const [cState, cancel, cPending] = useActionState<FormState, FormData>(cancelByTokenAction, {});
  const [rState, move, rPending] = useActionState<FormState, FormData>(rescheduleByTokenAction, {});

  if (cState.ok) {
    return (
      <div role="status" className="mt-6 rounded-xl bg-green-50 p-5">
        <p className="flex items-center gap-2 font-semibold text-green-800"><CheckIcon size={18} /> Rendez-vous annulé</p>
        <p className="mt-1 text-sm text-muted">Merci de nous avoir prévenus. Une confirmation vous est envoyée.</p>
        <Link href="/rendez-vous" className="btn-primary btn-sm mt-4">Reprendre rendez-vous</Link>
      </div>
    );
  }
  if (rState.ok) {
    return (
      <div role="status" className="mt-6 rounded-xl bg-green-50 p-5">
        <p className="flex items-center gap-2 font-semibold text-green-800"><CheckIcon size={18} /> Rendez-vous reporté</p>
        <p className="mt-1 text-sm first-letter:uppercase">Nouveau créneau : <strong>{rState.data?.date}</strong></p>
        <p className="mt-1 text-sm text-muted">Une confirmation vous est envoyée.</p>
      </div>
    );
  }

  return (
    <div className="mt-6 border-t border-line pt-6">
      {mode === "idle" && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <button type="button" className="btn-royal" onClick={() => setMode("move")}>Reporter le rendez-vous</button>
          <button type="button" className="btn-outline border-red-200 text-red-700 hover:border-red-400 hover:bg-red-50" onClick={() => setMode("cancel")}>
            Annuler le rendez-vous
          </button>
        </div>
      )}

      {mode === "cancel" && (
        <form action={cancel} className="rounded-xl bg-red-50/60 p-5">
          <input type="hidden" name="token" value={token} />
          <p className="font-semibold text-red-900">Annuler ce rendez-vous ?</p>
          <p className="mt-1 text-sm text-muted">Le créneau sera libéré pour un autre patient.</p>
          {cState.error && <p role="alert" className="error-text">{cState.error}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" className="btn bg-red-700 text-white hover:bg-red-800" disabled={cPending}>
              {cPending ? "Annulation…" : "Annuler le rendez-vous"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setMode("idle")}>Garder mon rendez-vous</button>
          </div>
        </form>
      )}

      {mode === "move" && (
        <form action={move}>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="startAt" value={startAt} />
          <p className="mb-4 font-semibold text-royal-900">Choisissez un nouveau créneau</p>
          <SlotPicker doctorId={doctorId} value={startAt} onChange={setStartAt} exclude={current} />
          {rState.error && <p role="alert" className="error-text mt-3">{rState.error}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="submit" className="btn-primary" disabled={!startAt || rPending}>
              {rPending ? "Report…" : "Confirmer le report"}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setMode("idle")}>Retour</button>
          </div>
        </form>
      )}
    </div>
  );
}
