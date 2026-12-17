"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moveAppointmentAction } from "@/app/admin/actions/appointments";
import { toast } from "./ActionForm";
import { STATUS_META } from "./status-meta";

export type GridAppt = { id: string; date: string; start: number; duration: number; patient: string; status: string };
export type GridBlock = { date: string; start: number; end: number; label: string };

const shortFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * Semaine en grille horaire. Glisser un rendez-vous sur un autre créneau le déplace
 * (vérification serveur : conflits, blocages, horaires). Les créneaux libres sont cliquables.
 */
export function WeekGrid({
  days,
  from,
  to,
  step,
  appts,
  blocks,
  free,
  doctorId,
  today,
}: {
  days: string[];
  from: number;
  to: number;
  step: number;
  appts: GridAppt[];
  blocks: GridBlock[];
  free: Record<string, string[]>;
  doctorId: string;
  today: string;
}) {
  const router = useRouter();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const rowH = 44;
  const rows = Math.ceil((to - from) / step);
  const top = (m: number) => ((m - from) / step) * rowH;

  const drop = (date: string, minute: number) => {
    const id = dragId;
    setDragId(null);
    setOver(null);
    if (!id) return;
    const a = appts.find((x) => x.id === id);
    if (a && a.date === date && a.start === minute) return;
    start(async () => {
      const r = await moveAppointmentAction(id, date, hm(minute), doctorId);
      if (r.error) toast("error", r.error);
      else toast("ok", `Rendez-vous déplacé au ${shortFmt.format(new Date(`${date}T12:00:00Z`))} à ${hm(minute)}.`);
      router.refresh();
    });
  };

  return (
    <div className={`card overflow-x-auto ${pending ? "opacity-70" : ""}`} aria-busy={pending}>
      <div className="grid min-w-[60rem]" style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0,1fr))` }}>
        <div className="sticky top-0 z-10 border-b border-line bg-white" />
        {days.map((d) => (
          <Link
            key={d}
            href={`/admin/planning?vue=jour&date=${d}&medecin=${doctorId}`}
            className={`sticky top-0 z-10 border-b border-l border-line bg-white px-2 py-2 text-center text-sm font-bold capitalize hover:bg-med-50 ${d === today ? "text-med-700" : "text-ink"}`}
          >
            {shortFmt.format(new Date(`${d}T12:00:00Z`))}
          </Link>
        ))}

        {/* Colonne des heures */}
        <div className="relative" style={{ height: rows * rowH }}>
          {Array.from({ length: rows }, (_, i) => (
            <span key={i} className="absolute right-2 -translate-y-1/2 text-[0.7rem] text-muted tabular-nums" style={{ top: i * rowH }}>
              {i === 0 ? "" : hm(from + i * step)}
            </span>
          ))}
        </div>

        {days.map((d) => {
          const freeSet = new Set(free[d] ?? []);
          return (
            <div key={d} className={`relative border-l border-line ${d === today ? "bg-med-50/30" : ""}`} style={{ height: rows * rowH }}>
              {/* Cellules (zones de dépôt + créneaux libres) */}
              {Array.from({ length: rows }, (_, i) => {
                const minute = from + i * step;
                const key = `${d}|${minute}`;
                const isFree = freeSet.has(hm(minute));
                return (
                  <div
                    key={i}
                    onDragOver={(e) => {
                      if (!dragId) return;
                      e.preventDefault();
                      setOver(key);
                    }}
                    onDragLeave={() => over === key && setOver(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      drop(d, minute);
                    }}
                    className={`absolute inset-x-0 border-t border-line/60 ${over === key ? "bg-med-100" : ""}`}
                    style={{ top: i * rowH, height: rowH }}
                  >
                    {isFree && !dragId && (
                      <Link
                        href={`/admin/rendez-vous/nouveau?medecin=${doctorId}&date=${d}&heure=${hm(minute)}`}
                        className="group absolute inset-0.5 flex items-center rounded-md border border-dashed border-mint-200 bg-mint-50/60 px-1.5 text-[0.7rem] text-mint-700 hover:bg-mint-100"
                        title={`Créneau libre ${hm(minute)} – ajouter un rendez-vous`}
                      >
                        <span className="opacity-70 group-hover:opacity-100">{hm(minute)} libre</span>
                      </Link>
                    )}
                  </div>
                );
              })}

              {blocks.filter((b) => b.date === d).map((b, i) => (
                <div
                  key={i}
                  className="pointer-events-none absolute inset-x-0.5 rounded-md border border-amber-200 bg-[repeating-linear-gradient(135deg,#fef3c7_0_6px,#fffbeb_6px_12px)] px-1.5 py-0.5 text-[0.7rem] font-semibold text-amber-900"
                  style={{ top: top(Math.max(b.start, from)), height: Math.max(18, top(Math.min(b.end, to)) - top(Math.max(b.start, from))) }}
                >
                  {b.label}
                </div>
              ))}

              {appts.filter((a) => a.date === d).map((a) => {
                const m = STATUS_META[a.status] ?? STATUS_META.CONFIRMED;
                const movable = !["CANCELLED", "REFUSED", "HONORED", "NO_SHOW"].includes(a.status);
                return (
                  <Link
                    key={a.id}
                    href={`/admin/rendez-vous/${a.id}`}
                    draggable={movable}
                    onDragStart={(e) => {
                      setDragId(a.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOver(null);
                    }}
                    title={`${hm(a.start)} · ${a.patient} · ${m.label}${movable ? " – glisser pour déplacer" : ""}`}
                    className={`absolute inset-x-0.5 z-[2] overflow-hidden rounded-md border-l-[3px] bg-white px-1.5 py-0.5 text-[0.72rem] shadow-sm ring-1 ring-line hover:ring-med-300 ${
                      movable ? "cursor-grab active:cursor-grabbing" : ""
                    } ${["CANCELLED", "REFUSED"].includes(a.status) ? "opacity-50 line-through" : ""} ${dragId === a.id ? "opacity-40" : ""}`}
                    style={{ top: top(a.start) + 1, height: Math.max(20, (a.duration / step) * rowH - 2), borderLeftColor: m.hex }}
                  >
                    <span className="block font-bold tabular-nums">{hm(a.start)}</span>
                    <span className="block truncate">{a.patient}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
