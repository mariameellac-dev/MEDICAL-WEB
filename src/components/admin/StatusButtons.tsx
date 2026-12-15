"use client";

import { useActionState } from "react";
import { setStatusAction } from "@/app/admin/actions/appointments";
import type { ActionState } from "@/app/admin/actions/types";

const OPTIONS = [
  { v: "HONORED", label: "Honoré", cls: "border-royal-200 text-royal-700 hover:bg-royal-50" },
  { v: "NO_SHOW", label: "Absent", cls: "border-amber-200 text-amber-800 hover:bg-amber-50" },
  { v: "CANCELLED", label: "Annuler", cls: "border-red-200 text-red-700 hover:bg-red-50" },
  { v: "CONFIRMED", label: "Rétablir", cls: "border-green-200 text-green-800 hover:bg-green-50" },
];

export function StatusButtons({ id, status }: { id: string; status: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(setStatusAction, {});
  const opts = OPTIONS.filter((o) => o.v !== status && (o.v !== "CONFIRMED" || status !== "CONFIRMED"));
  return (
    <form
      action={action}
      className="flex flex-wrap items-center gap-1.5"
      onSubmit={(e) => {
        const s = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (s?.value === "CANCELLED" && !window.confirm("Annuler ce rendez-vous ? Le patient sera prévenu.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      {opts.map((o) => (
        <button key={o.v} type="submit" name="status" value={o.v} disabled={pending} className={`rounded-lg border bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ${o.cls}`}>
          {o.label}
        </button>
      ))}
      {state.error && <span role="alert" className="text-xs text-red-700">{state.error}</span>}
    </form>
  );
}
