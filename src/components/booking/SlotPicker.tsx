"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon } from "@/components/icons";
import { t } from "@/i18n";

type Days = Record<string, string[]>;
const TZ = "Africa/Abidjan";
const WD = ["Lu", "Ma", "Me", "Je", "Ve", "Sa", "Di"];

const longFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { timeZone: TZ, month: "long", year: "numeric" });
const pad = (n: number) => String(n).padStart(2, "0");
const ymKey = (k: string) => k.slice(0, 7);

/**
 * Choix du créneau : un champ Date (ouvre un calendrier mensuel) et un champ Heure (ouvre une horloge).
 * Seuls les jours et heures réellement libres sont cliquables.
 * value = "AAAA-MM-JJTHH:MM" (heure d'Abidjan = UTC).
 */
export function SlotPicker({
  doctorId,
  value,
  onChange,
  exclude,
}: {
  doctorId: string;
  value: string;
  onChange: (v: string) => void;
  exclude?: string;
}) {
  const [days, setDays] = useState<Days | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [day, setDay] = useState<string>(value ? value.slice(0, 10) : "");
  const [open, setOpen] = useState<"date" | "time" | null>(value ? null : "date");

  useEffect(() => {
    let live = true;
    fetch(`/api/disponibilites?medecin=${encodeURIComponent(doctorId)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j: { days: Days }) => {
        if (!live) return;
        if (exclude) {
          const [d, hm] = [exclude.slice(0, 10), exclude.slice(11, 16)];
          if (j.days[d]) j.days[d] = j.days[d].filter((x) => x !== hm);
        }
        setDays(j.days);
        // Aucune date présélectionnée : le patient choisit lui-même
        setDay((cur) => (cur && j.days[cur]?.length ? cur : ""));
      })
      .catch(() => live && setError("Impossible de charger les disponibilités. Vérifiez votre connexion et réessayez."));
    return () => {
      live = false;
    };
  }, [doctorId, exclude]);

  const time = value && value.slice(0, 10) === day ? value.slice(11, 16) : "";

  if (error) return <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>;
  if (!days) {
    return (
      <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-live="polite">
        <span className="sr-only">Chargement des disponibilités…</span>
        <div className="h-16 animate-pulse rounded-xl bg-royal-50" />
        <div className="h-16 animate-pulse rounded-xl bg-royal-50" />
      </div>
    );
  }
  if (!Object.values(days).some((s) => s.length)) {
    return <p className="rounded-xl bg-sun-100 px-4 py-3 text-sm text-ink">{t.booking.noSlotMonth}</p>;
  }

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldButton
          icon={<CalendarIcon size={20} />}
          label="Date"
          value={day ? longFmt.format(new Date(`${day}T12:00:00Z`)) : ""}
          placeholder="Choisir une date"
          active={open === "date"}
          onClick={() => setOpen(open === "date" ? null : "date")}
          controls="sp-calendar"
        />
        <FieldButton
          icon={<ClockIcon size={20} />}
          label="Heure"
          value={time ? time.replace(":", " h ") : ""}
          placeholder={day ? "Choisir une heure" : "Choisissez d'abord la date"}
          active={open === "time"}
          disabled={!day}
          onClick={() => setOpen(open === "time" ? null : "time")}
          controls="sp-clock"
        />
      </div>

      {open === "date" && (
        <div id="sp-calendar" className="step-in mt-3 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <MonthCalendar
            days={days}
            selected={day}
            onSelect={(k) => {
              setDay(k);
              onChange("");
              setOpen("time");
            }}
          />
        </div>
      )}

      {open === "time" && day && (
        <div id="sp-clock" className="step-in mt-3 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
          <ClockPicker
            key={day}
            slots={days[day] ?? []}
            value={time}
            onSelect={(hm) => {
              onChange(`${day}T${hm}`);
              setOpen(null);
            }}
          />
        </div>
      )}
    </div>
  );
}

function FieldButton({
  icon,
  label,
  value,
  placeholder,
  active,
  disabled,
  onClick,
  controls,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  placeholder: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={active}
      aria-controls={controls}
      className={`flex min-h-16 w-full items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
        active ? "border-brand-600 ring-1 ring-brand-600" : "border-line hover:border-brand-300"
      }`}
    >
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${value ? "bg-brand-600 text-white" : "bg-brand-100 text-brand-700"}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-xs font-bold tracking-wide text-muted uppercase">{label}</span>
        <span className={`block truncate font-semibold first-letter:uppercase ${value ? "text-royal-900" : "text-muted"}`}>{value || placeholder}</span>
      </span>
    </button>
  );
}

/** Calendrier mensuel : jours libres cliquables, autres grisés. */
function MonthCalendar({ days, selected, onSelect }: { days: Days; selected: string; onSelect: (k: string) => void }) {
  const keys = useMemo(() => Object.keys(days).sort(), [days]);
  const months = useMemo(() => [...new Set(keys.map(ymKey))], [keys]);
  const firstFree = keys.find((k) => days[k].length) ?? keys[0];
  const [m, setM] = useState(() => Math.max(0, months.indexOf(ymKey(selected || firstFree))));
  const ym = months[m];
  const [y, mo] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // lundi = 0
  const count = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => `${ym}-${pad(i + 1)}`)];

  return (
    <div className="mx-auto max-w-sm">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setM((x) => x - 1)}
          disabled={m === 0}
          aria-label="Mois précédent"
          className="flex size-10 items-center justify-center rounded-full border border-line hover:bg-royal-50 disabled:opacity-30"
        >
          <ChevronLeftIcon size={18} />
        </button>
        <p className="font-bold capitalize text-royal-900" aria-live="polite">{monthFmt.format(new Date(`${ym}-15T12:00:00Z`))}</p>
        <button
          type="button"
          onClick={() => setM((x) => x + 1)}
          disabled={m >= months.length - 1}
          aria-label="Mois suivant"
          className="flex size-10 items-center justify-center rounded-full border border-line hover:bg-royal-50 disabled:opacity-30"
        >
          <ChevronRightIcon size={18} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted" aria-hidden="true">
        {WD.map((w) => <span key={w} className="py-1">{w}</span>)}
      </div>
      <div role="group" aria-label={t.booking.chooseDay} className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((k, i) => {
          if (!k) return <span key={`e${i}`} />;
          const n = days[k]?.length ?? 0;
          const sel = k === selected;
          const d = new Date(`${k}T12:00:00Z`);
          return (
            <button
              key={k}
              type="button"
              disabled={!n}
              onClick={() => onSelect(k)}
              aria-pressed={sel}
              aria-label={`${longFmt.format(d)}${n ? `, ${n} créneaux libres` : ", indisponible"}`}
              className={`relative flex aspect-square min-h-10 flex-col items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                sel ? "bg-brand-600 text-white" : n ? "bg-brand-50 text-royal-900 hover:bg-brand-100" : "cursor-not-allowed text-gray-300"
              }`}
            >
              {d.getUTCDate()}
              {n > 0 && <span className={`absolute bottom-1.5 size-1 rounded-full ${sel ? "bg-white" : "bg-brand-500"}`} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted">
        <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" /> Jours avec des places libres
      </p>
    </div>
  );
}

/** Horloge : on choisit l'heure sur le cadran (cercle extérieur 00–11, intérieur 12–23), puis les minutes. */
function ClockPicker({ slots, value, onSelect }: { slots: string[]; value: string; onSelect: (hm: string) => void }) {
  const byHour = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const s of slots) {
      const h = Number(s.slice(0, 2));
      m.set(h, [...(m.get(h) ?? []), s.slice(3, 5)]);
    }
    return m;
  }, [slots]);
  const [hour, setHour] = useState<number | null>(value ? Number(value.slice(0, 2)) : null);
  const [mode, setMode] = useState<"h" | "m">(value ? "m" : "h");
  const [typed, setTyped] = useState(value);
  const [typedError, setTypedError] = useState<{ msg: string; near: string[] } | null>(null);

  /** Saisie au clavier : « 10:20 », « 10h20 », « 1020 » ou « 10 ». */
  const submitTyped = () => {
    const m = typed.trim().toLowerCase().replace(/\s+/g, "").match(/^(\d{1,2})(?:[:h.]?(\d{2}))?h?$/);
    if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) {
      setTypedError({ msg: "Format non reconnu. Exemple : 10:20", near: [] });
      return;
    }
    const hm = `${pad(Number(m[1]))}:${m[2] ?? "00"}`;
    if (slots.includes(hm)) {
      setTypedError(null);
      setHour(Number(hm.slice(0, 2)));
      onSelect(hm);
      return;
    }
    const toMin = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
    const near = [...slots].sort((a, b) => Math.abs(toMin(a) - toMin(hm)) - Math.abs(toMin(b) - toMin(hm))).slice(0, 4).sort();
    setTypedError({ msg: `${hm.replace(":", " h ")} n'est pas disponible ce jour-là. Heures libres proches :`, near });
  };

  if (!slots.length) return <p className="text-sm text-muted">{t.booking.noSlot}</p>;

  const minutes = hour !== null ? byHour.get(hour) ?? [] : [];
  const selMin = value && hour === Number(value.slice(0, 2)) ? value.slice(3, 5) : "";
  // Minutes proposées : les quarts/cinq minutes du cadran + les créneaux réels (ex. 20, 40)
  const marks = [...new Set([...Array.from({ length: 12 }, (_, i) => pad(i * 5)), ...minutes])].sort();

  const pos = (frac: number, r: number) => {
    const a = frac * 2 * Math.PI - Math.PI / 2;
    return { left: `${50 + r * Math.cos(a)}%`, top: `${50 + r * Math.sin(a)}%` };
  };
  let hand: { angle: number; length: number } | null = null;
  if (mode === "h" && hour !== null) hand = { angle: ((hour % 12) / 12) * 360, length: hour >= 12 ? 26 : 40 };
  if (mode === "m" && selMin) hand = { angle: (Number(selMin) / 60) * 360, length: 40 };

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-1 text-4xl font-extrabold tabular-nums text-royal-900">
        <button
          type="button"
          onClick={() => setMode("h")}
          className={`rounded-xl px-3 py-1 ${mode === "h" ? "bg-brand-100 text-brand-700" : "hover:bg-royal-50"}`}
          aria-label="Choisir l'heure"
        >
          {hour !== null ? pad(hour) : "--"}
        </button>
        <span aria-hidden="true">:</span>
        <button
          type="button"
          onClick={() => hour !== null && setMode("m")}
          disabled={hour === null}
          className={`rounded-xl px-3 py-1 ${mode === "m" ? "bg-brand-100 text-brand-700" : "hover:bg-royal-50"} disabled:opacity-50`}
          aria-label="Choisir les minutes"
        >
          {selMin || "--"}
        </button>
      </div>
      <p className="mt-1 text-sm text-muted" aria-live="polite">
        {mode === "h" ? "Touchez une heure sur l'horloge" : `Choisissez les minutes (${pad(hour ?? 0)} h)`}
      </p>

      {/* Saisie directe de l'heure */}
      <div className="mt-4 w-full max-w-[17rem]">
        <label htmlFor="sp-typed" className="label">Écrivez l&apos;heure… </label>
        <div className="flex gap-2">
          <input
            id="sp-typed"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="ex. 10:20"
            maxLength={6}
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setTypedError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submitTyped();
              }
            }}
            aria-invalid={!!typedError}
            aria-describedby={typedError ? "sp-typed-err" : "sp-typed-hint"}
            className="input min-w-0 flex-1 text-center text-lg font-semibold tabular-nums"
          />
          <button type="button" onClick={submitTyped} className="btn-royal shrink-0 px-4">OK</button>
        </div>
        {typedError ? (
          <div id="sp-typed-err" role="alert" className="mt-2 text-sm text-red-800">
            <p>{typedError.msg}</p>
            {typedError.near.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {typedError.near.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setTyped(n);
                      setTypedError(null);
                      setHour(Number(n.slice(0, 2)));
                      onSelect(n);
                    }}
                    className="min-h-10 rounded-lg border border-royal-300 bg-white px-3 font-semibold tabular-nums text-royal-800 hover:bg-royal-50"
                  >
                    {n.replace(":", " h ")}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p id="sp-typed-hint" className="hint">Heures et minutes, par exemple 10:20 ou 10h20.</p>
        )}
      </div>

      <p className="mt-4 text-xs font-bold tracking-wide text-muted uppercase">… ou touchez l&apos;horloge</p>
      <div className="relative mt-2 aspect-square w-full max-w-[17rem] rounded-full bg-royal-50">
        <span className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600" aria-hidden="true" />
        {hand && (
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 h-0.5 origin-left bg-brand-600 transition-transform"
            style={{ width: `${hand.length}%`, transform: `rotate(${hand.angle - 90}deg)` }}
          />
        )}
        {mode === "h" ? (
          <div role="group" aria-label="Heures">
            {Array.from({ length: 24 }, (_, hh) => {
              const inner = hh >= 12;
              const free = byHour.has(hh);
              const sel = hh === hour;
              return (
                <button
                  key={hh}
                  type="button"
                  disabled={!free}
                  onClick={() => {
                    setHour(hh);
                    setMode("m");
                  }}
                  aria-label={`${hh} heures${free ? "" : ", indisponible"}`}
                  aria-pressed={sel}
                  style={pos((hh % 12) / 12, inner ? 26 : 40)}
                  className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full font-semibold tabular-nums transition-colors ${
                    inner ? "size-9 text-xs" : "size-10 text-sm"
                  } ${sel ? "bg-brand-600 text-white" : free ? "bg-white text-royal-900 shadow-sm hover:bg-brand-100" : "cursor-not-allowed text-gray-300"}`}
                >
                  {pad(hh)}
                </button>
              );
            })}
          </div>
        ) : (
          <div role="group" aria-label="Minutes">
            {marks.map((mm) => {
              const free = minutes.includes(mm);
              const sel = mm === selMin;
              return (
                <button
                  key={mm}
                  type="button"
                  disabled={!free}
                  onClick={() => onSelect(`${pad(hour!)}:${mm}`)}
                  aria-label={`${pad(hour!)} h ${mm}${free ? "" : ", indisponible"}`}
                  aria-pressed={sel}
                  style={pos(Number(mm) / 60, 40)}
                  className={`absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors ${
                    sel ? "bg-brand-600 text-white" : free ? "bg-white text-royal-900 shadow-sm ring-1 ring-brand-300 hover:bg-brand-100" : "cursor-not-allowed text-gray-300"
                  }`}
                >
                  {mm}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {mode === "m" && (
        <button type="button" className="btn-ghost btn-sm mt-3" onClick={() => setMode("h")}>
          <ChevronLeftIcon size={16} /> Changer l&apos;heure
        </button>
      )}
    </div>
  );
}
