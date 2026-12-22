/**
 * Graphiques SVG/HTML sans dépendance, rendus côté serveur.
 * Une seule série par graphique (une couleur : bleu médical), grille discrète,
 * infobulle au survol de chaque barre et tableau de données dépliable (accessibilité).
 */

type Point = { label: string; value: number; tip?: string };

function niceMax(v: number) {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  const step = n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

/** Histogramme vertical (évolution dans le temps). */
export function ColumnChart({ data, unit = "rendez-vous", height = 220 }: { data: Point[]; unit?: string; height?: number }) {
  const W = 640;
  const H = height;
  const padL = 32;
  const padB = 26;
  const padT = 10;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const plotW = W - padL - 4;
  const plotH = H - padB - padT;
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.max(3, Math.min(28, slot * 0.62));
  const ticks = [0, max / 2, max];
  const every = Math.ceil(data.length / 10);
  const y = (v: number) => padT + plotH - (v / max) * plotH;

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Évolution : ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#ebe3ee" strokeWidth={1} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5b5a73">{Math.round(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = padL + slot * i + slot / 2;
          const h = Math.max(0, y(0) - y(d.value));
          const r = Math.min(4, barW / 2, h);
          const x0 = cx - barW / 2;
          const top = y(d.value);
          return (
            <g key={i} className="group">
              {/* Zone de survol plus large que la barre */}
              <rect x={padL + slot * i} y={padT} width={slot} height={plotH} fill="transparent">
                <title>{`${d.tip ?? d.label} : ${d.value} ${unit}`}</title>
              </rect>
              {d.value > 0 && (
                <path
                  d={`M${x0},${y(0)} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + barW - r} Q${x0 + barW},${top} ${x0 + barW},${top + r} V${y(0)} Z`}
                  className="pointer-events-none fill-med-500 group-hover:fill-med-700"
                />
              )}
              {i % every === 0 && (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#5b5a73">{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      <DataTable data={data} unit={unit} />
    </figure>
  );
}

/** Barres horizontales (répartition par catégorie), triées par valeur. */
export function BarList({ data, unit = "rendez-vous" }: { data: Point[]; unit?: string }) {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map((d) => d.value));
  const total = sorted.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="py-6 text-center text-sm text-muted">Aucune donnée sur la période.</p>;
  return (
    <figure className="m-0">
      <ul className="space-y-3">
        {sorted.map((d) => (
          <li key={d.label} title={`${d.label} : ${d.value} ${unit}`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-ink">{d.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">
                {d.value} <span className="font-normal text-muted">· {Math.round((d.value / total) * 100)} %</span>
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-med-50">
              <div className="h-full rounded-full bg-med-500" style={{ width: `${(d.value / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <DataTable data={sorted} unit={unit} />
    </figure>
  );
}

function DataTable({ data, unit }: { data: Point[]; unit: string }) {
  return (
    <details className="no-print mt-3 text-sm">
      <summary className="cursor-pointer text-xs font-semibold text-med-700">Voir les données</summary>
      <table className="admin-table mt-2">
        <thead>
          <tr><th>Période / catégorie</th><th className="text-right">{unit}</th></tr>
        </thead>
        <tbody>
          {data.map((d, i) => (
            <tr key={i}><td>{d.tip ?? d.label}</td><td className="text-right tabular-nums">{d.value}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Courbe (évolution dans le temps) : trait de 2 px, aire légère, point et infobulle au survol. */
export function LineChart({ data, unit = "rendez-vous", height = 220 }: { data: Point[]; unit?: string; height?: number }) {
  const W = 640;
  const H = height;
  const padL = 32;
  const padR = 12;
  const padB = 26;
  const padT = 12;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const plotW = W - padL - padR;
  const plotH = H - padB - padT;
  const n = data.length;
  const slot = plotW / Math.max(1, n);
  const x = (i: number) => (n === 1 ? padL + plotW / 2 : padL + (plotW * i) / (n - 1));
  const y = (v: number) => padT + plotH - (v / max) * plotH;
  const ticks = [0, max / 2, max];
  const every = Math.ceil(n / 10);
  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const area = n > 1 ? `${line} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : "";

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Évolution : ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="#ebe3ee" strokeWidth={1} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5b5a73">{Math.round(t)}</text>
          </g>
        ))}
        {area && <path d={area} className="fill-med-500" fillOpacity={0.08} />}
        <path d={line} fill="none" className="stroke-med-500" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => {
          const cx = x(i);
          const cy = y(d.value);
          const hx = n === 1 ? padL : Math.max(padL, cx - slot / 2);
          const hw = n === 1 ? plotW : Math.min(slot, W - padR - hx);
          return (
            <g key={i} className="group">
              {/* Repère vertical + point au survol ; zone de survol plus large que le point */}
              <line x1={cx} x2={cx} y1={padT} y2={y(0)} stroke="#c9bfd0" strokeWidth={1} className="pointer-events-none opacity-0 group-hover:opacity-100" />
              <circle cx={cx} cy={cy} r={4} stroke="#fff" strokeWidth={2} className={`pointer-events-none fill-med-500 ${n > 24 ? "opacity-0 group-hover:opacity-100" : ""}`} />
              <rect x={hx} y={padT} width={hw} height={plotH} fill="transparent">
                <title>{`${d.tip ?? d.label} : ${d.value} ${unit}`}</title>
              </rect>
              {i % every === 0 && (
                <text x={cx} y={H - 8} textAnchor={n > 1 && i === 0 ? "start" : n > 1 && i === n - 1 ? "end" : "middle"} fontSize="11" fill="#5b5a73">{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      <DataTable data={data} unit={unit} />
    </figure>
  );
}

/* Palette catégorielle validée (ordre fixe, jamais recyclée). Au-delà de 8 parts : regroupement en « Autres ». */
const PIE_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];

/** Diagramme circulaire (anneau) avec légende : nom, nombre et pourcentage. */
export function DonutChart({ data, unit = "rendez-vous" }: { data: Point[]; unit?: string }) {
  const sorted = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, d) => s + d.value, 0);
  if (total === 0) return <p className="py-6 text-center text-sm text-muted">Aucune donnée sur la période.</p>;
  const slices =
    sorted.length > PIE_COLORS.length
      ? [...sorted.slice(0, PIE_COLORS.length - 1), { label: "Autres", value: sorted.slice(PIE_COLORS.length - 1).reduce((s, d) => s + d.value, 0) }]
      : sorted;
  const R = 80;
  const r = 50;
  const C = 100;
  const pct = (v: number) => Math.round((v / total) * 100);
  const pt = (a: number, rad: number) => `${(C + rad * Math.sin(a)).toFixed(2)},${(C - rad * Math.cos(a)).toFixed(2)}`;
  let acc = 0;

  return (
    <figure className="m-0">
      <div className="flex flex-col items-center gap-5">
        <svg viewBox="0 0 200 200" className="h-auto w-full max-w-[220px]" role="img" aria-label={`Répartition : ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
          {slices.map((s, i) => {
            const a0 = (acc / total) * 2 * Math.PI;
            acc += s.value;
            const a1 = (acc / total) * 2 * Math.PI;
            const color = PIE_COLORS[i];
            const tip = <title>{`${s.label} : ${s.value} ${unit} (${pct(s.value)} %)`}</title>;
            if (slices.length === 1) {
              return (
                <g key={s.label}>
                  <circle cx={C} cy={C} r={(R + r) / 2} fill="none" stroke={color} strokeWidth={R - r}>{tip}</circle>
                </g>
              );
            }
            const large = a1 - a0 > Math.PI ? 1 : 0;
            const d = `M${pt(a0, R)} A${R},${R} 0 ${large} 1 ${pt(a1, R)} L${pt(a1, r)} A${r},${r} 0 ${large} 0 ${pt(a0, r)} Z`;
            return (
              <path key={s.label} d={d} fill={color} stroke="#fff" strokeWidth={2} strokeLinejoin="round" className="transition-opacity hover:opacity-80">
                {tip}
              </path>
            );
          })}
          <text x={C} y={C - 2} textAnchor="middle" fontSize="26" fontWeight="700" fill="#1c1b3a">{total}</text>
          <text x={C} y={C + 18} textAnchor="middle" fontSize="11" fill="#5b5a73">{unit}</text>
        </svg>
        <ul className="w-full space-y-2 text-sm">
          {slices.map((s, i) => (
            <li key={s.label} className="flex items-center gap-2.5" title={`${s.label} : ${s.value} ${unit}`}>
              <span className="size-3 shrink-0 rounded-sm" style={{ background: PIE_COLORS[i] }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-ink">{s.label}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">
                {s.value} <span className="font-normal text-muted">· {pct(s.value)} %</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <DataTable data={slices} unit={unit} />
    </figure>
  );
}
