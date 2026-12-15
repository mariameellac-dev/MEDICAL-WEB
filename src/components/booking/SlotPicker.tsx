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
const toMin = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
const fmtHm = (hm: string) => hm.replace(":", " h ");

/**
 * Choix du créneau : un champ Date (ouvre un calendrier mensuel compact) et un champ Heure à saisir.
 * Seuls les jours et heures réellement libres sont acceptés.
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
  const [calOpen, setCalOpen] = useState(!value);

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
      <div className="grid items-start gap-3 sm:grid-cols-2">
        <div>
          <button
            type="button"
            onClick={() => setCalOpen((o) => !o)}
            aria-expanded={calOpen}
            aria-controls="sp-calendar"
            className={`flex min-h-16 w-full items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left transition-colors ${
              calOpen ? "border-brand-600 ring-1 ring-brand-600" : "border-line hover:border-brand-300"
            }`}
          >
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${day ? "bg-brand-600 text-white" : "bg-brand-100 text-brand-700"}`}>
              <CalendarIcon size={20} />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold tracking-wide text-muted uppercase">Date</span>
              <span className={`block truncate font-semibold first-letter:uppercase ${day ? "text-royal-900" : "text-muted"}`}>
                {day ? longFmt.format(new Date(`${day}T12:00:00Z`)) : "Choisir une date"}
              </span>
            </span>
          </button>

          {calOpen && (
            <div id="sp-calendar" className="step-in mt-2 rounded-2xl border border-line bg-white p-3 shadow-sm">
              <MonthCalendar
                days={days}
                selected={day}
                onSelect={(k) => {
                  setDay(k);
                  onChange("");
                  setCalOpen(false);
                  // Place le curseur directement dans le champ Heure
                  requestAnimationFrame(() => document.getElementById("sp-time")?.focus());
                }}
              />
            </div>
          )}
        </div>

        <TimeInput
          key={day}
          slots={day ? days[day] ?? [] : []}
          disabled={!day}
          value={time}
          onSelect={(hm) => onChange(hm ? `${day}T${hm}` : "")}
        />
      </div>
    </div>
  );
}

/** Calendrier mensuel compact : jours libres cliquables, autres grisés. */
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
    <div className="mx-auto max-w-[16.5rem]">
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setM((x) => x - 1)}
          disabled={m === 0}
          aria-label="Mois précédent"
          className="flex size-8 items-center justify-center rounded-full border border-line hover:bg-royal-50 disabled:opacity-30"
        >
          <ChevronLeftIcon size={16} />
        </button>
        <p className="text-sm font-bold capitalize text-royal-900" aria-live="polite">{monthFmt.format(new Date(`${ym}-15T12:00:00Z`))}</p>
        <button
          type="button"
          onClick={() => setM((x) => x + 1)}
          disabled={m >= months.length - 1}
          aria-label="Mois suivant"
          className="flex size-8 items-center justify-center rounded-full border border-line hover:bg-royal-50 disabled:opacity-30"
        >
          <ChevronRightIcon size={16} />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[0.7rem] font-bold text-muted" aria-hidden="true">
        {WD.map((w) => <span key={w} className="py-0.5">{w}</span>)}
      </div>
      <div role="group" aria-label={t.booking.chooseDay} className="mt-0.5 grid grid-cols-7 gap-0.5">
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
              className={`relative flex h-9 items-center justify-center rounded-lg text-[0.8rem] font-semibold transition-colors ${
                sel ? "bg-brand-600 text-white" : n ? "bg-brand-50 text-royal-900 hover:bg-brand-100" : "cursor-not-allowed text-gray-300"
              }`}
            >
              {d.getUTCDate()}
              {n > 0 && <span className={`absolute bottom-1 size-1 rounded-full ${sel ? "bg-white" : "bg-brand-500"}`} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 flex items-center gap-2 text-[0.7rem] text-muted">
        <span className="size-1.5 rounded-full bg-brand-500" aria-hidden="true" /> Jours avec des places libres
      </p>
    </div>
  );
}

/** Lit « 10:20 », « 10h20 », « 10 h 20 », « 1020 » ou « 10 ». Renvoie "HH:MM" ou null. */
function parseTime(raw: string): string | null {
  const m = raw.trim().toLowerCase().replace(/\s+/g, "").match(/^(\d{1,2})(?:[:h.]?(\d{2}))?h?$/);
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  return `${pad(Number(m[1]))}:${m[2] ?? "00"}`;
}

/** Masque HH:MM : garde les chiffres et ajoute « : » tout seul après l'heure. */
function maskTime(raw: string, prev: string): string {
  let d = raw.replace(/\D/g, "").slice(0, 4);
  if (d.length === 1 && Number(d) > 2) d = `0${d}`; // « 9 » → « 09 »
  const growing = raw.length > prev.length;
  if (d.length > 2 || (d.length === 2 && growing)) return `${d.slice(0, 2)}:${d.slice(2)}`;
  return d;
}

/** Champ Heure : l'heure est saisie au clavier et vérifiée contre les créneaux libres du jour. */
function TimeInput({
  slots,
  disabled,
  value,
  onSelect,
}: {
  slots: string[];
  disabled: boolean;
  value: string;
  onSelect: (hm: string) => void;
}) {
  const [typed, setTyped] = useState(value);
  const [err, setErr] = useState<{ msg: string; near: string[] } | null>(null);

  const check = (raw: string, final: boolean) => {
    if (!raw.trim()) {
      setErr(null);
      onSelect("");
      return;
    }
    const hm = parseTime(raw);
    if (!hm) {
      onSelect("");
      if (final) setErr({ msg: "Format non reconnu. Exemple : 10:20", near: [] });
      return;
    }
    if (slots.includes(hm)) {
      setErr(null);
      onSelect(hm);
      return;
    }
    onSelect("");
    if (final) {
      const near = [...slots].sort((a, b) => Math.abs(toMin(a) - toMin(hm)) - Math.abs(toMin(b) - toMin(hm))).slice(0, 4).sort();
      setErr({ msg: `${fmtHm(hm)} n'est pas disponible ce jour-là. Heures libres proches :`, near });
    }
  };

  // Saisie complète (« 10:20 », « 10h20 », « 1020 ») : vérifiée sans attendre
  const complete = (raw: string) => /^\d{2}:\d{2}$/.test(raw);

  const ok = !!value && !err;

  return (
    <div>
      <label
        htmlFor="sp-time"
        className={`flex min-h-16 w-full items-center gap-3 rounded-xl border bg-white px-4 py-2 transition-colors focus-within:border-brand-600 focus-within:ring-1 focus-within:ring-brand-600 ${
          disabled ? "cursor-not-allowed opacity-60" : "cursor-text"
        } ${err ? "border-red-500" : "border-line"}`}
      >
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${ok ? "bg-brand-600 text-white" : "bg-brand-100 text-brand-700"}`}>
          <ClockIcon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold tracking-wide text-muted uppercase">Heure</span>
          <input
            id="sp-time"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            maxLength={5}
            disabled={disabled}
            placeholder={disabled ? "Choisissez d'abord la date" : "HH:MM"}
            value={typed}
            onChange={(e) => {
              const v = maskTime(e.target.value, typed);
              setTyped(v);
              setErr(null);
              if (complete(v)) check(v, true);
              else onSelect("");
            }}
            onBlur={() => check(typed, true)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                check(typed, true);
              }
            }}
            aria-invalid={!!err}
            aria-describedby={err ? "sp-time-err" : !slots.length ? "sp-time-hint" : undefined}
            className="block w-full bg-transparent p-0 text-base font-semibold tabular-nums text-royal-900 outline-none placeholder:font-normal placeholder:text-muted disabled:cursor-not-allowed"
          />
        </span>
      </label>

      {err ? (
        <div id="sp-time-err" role="alert" className="mt-2 text-sm text-red-800">
          <p>{err.msg}</p>
          {err.near.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {err.near.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setTyped(n);
                    setErr(null);
                    onSelect(n);
                  }}
                  className="min-h-10 rounded-lg border border-royal-300 bg-white px-3 font-semibold tabular-nums text-royal-800 hover:bg-royal-50"
                >
                  {fmtHm(n)}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        !disabled && !slots.length && (
          <p id="sp-time-hint" className="hint">
            {t.booking.noSlot}
          </p>
        )
      )}
    </div>
  );
}
