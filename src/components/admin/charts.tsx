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
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#e3e9f0" strokeWidth={1} />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#5d6b7e">{Math.round(t)}</text>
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
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="11" fill="#5d6b7e">{d.label}</text>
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
