import Link from "next/link";

export function AdminHeader({ title, intro, actions }: { title: string; intro?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export const STATUS_META: Record<string, { label: string; cls: string; dot: string }> = {
  PENDING: { label: "En attente", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  CONFIRMED: { label: "Confirmé", cls: "bg-med-100 text-med-700", dot: "bg-med-500" },
  ARRIVED: { label: "Patient arrivé", cls: "bg-violet-100 text-violet-800", dot: "bg-violet-500" },
  IN_CONSULTATION: { label: "En consultation", cls: "bg-sky-100 text-sky-800", dot: "bg-sky-500" },
  HONORED: { label: "Terminé", cls: "bg-mint-100 text-mint-700", dot: "bg-mint-500" },
  REFUSED: { label: "Refusé", cls: "bg-gray-200 text-gray-700", dot: "bg-gray-500" },
  CANCELLED: { label: "Annulé", cls: "bg-red-100 text-red-800", dot: "bg-red-500" },
  NO_SHOW: { label: "Patient absent", cls: "bg-orange-100 text-orange-800", dot: "bg-orange-500" },
};

export function StatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] ?? STATUS_META.CONFIRMED;
  return (
    <span className={`badge gap-1.5 ${m.cls}`}>
      <span className={`size-1.5 rounded-full ${m.dot}`} aria-hidden="true" />
      {m.label}
    </span>
  );
}

export function ChannelBadge({ channel }: { channel: string }) {
  return (
    <span className={`badge ${channel === "ONLINE" ? "bg-med-50 text-med-700" : "bg-gray-100 text-gray-700"}`}>
      {channel === "ONLINE" ? "En ligne" : "Secrétariat"}
    </span>
  );
}

export function Pill({ children, tone = "gray" }: { children: React.ReactNode; tone?: "gray" | "green" | "blue" | "amber" | "red" }) {
  const cls = { gray: "bg-gray-100 text-gray-700", green: "bg-mint-100 text-mint-700", blue: "bg-med-100 text-med-700", amber: "bg-amber-100 text-amber-800", red: "bg-red-100 text-red-800" }[tone];
  return <span className={`badge ${cls}`}>{children}</span>;
}

export function Panel({ title, actions, children, className = "" }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card min-w-0 p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-bold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, htmlFor, hint, children }: { label: string; htmlFor: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">{label}</label>
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = "blue", href }: { label: string; value: React.ReactNode; hint?: string; icon?: React.ReactNode; tone?: "blue" | "green" | "amber" | "red" | "violet"; href?: string }) {
  const t = {
    blue: "bg-med-50 text-med-600",
    green: "bg-mint-50 text-mint-600",
    amber: "bg-amber-50 text-amber-600",
    red: "bg-red-50 text-red-600",
    violet: "bg-violet-50 text-violet-600",
  }[tone];
  const body = (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-muted">{label}</p>
        <p className="mt-1.5 text-3xl font-bold tabular-nums text-ink">{value}</p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      {icon && <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${t}`}>{icon}</span>}
    </div>
  );
  return href ? (
    <Link href={href} className="card block p-4 transition-shadow hover:shadow-md">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Conteneur de tableau défilant horizontalement sur petit écran. */
export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="relative overflow-x-auto">{children}</div>
    </div>
  );
}

/** Pagination par liens (?page=) en conservant les autres filtres. */
export function Pagination({ page, pages, total, base, params }: { page: number; pages: number; total: number; base: string; params: Record<string, string | undefined> }) {
  if (total === 0) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set("page", String(p));
    return `${base}?${q}`;
  };
  return (
    <nav aria-label="Pagination" className="no-print mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <span>
        {total} résultat{total > 1 ? "s" : ""} · page {page} / {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className="btn-outline btn-sm">Précédent</Link> : <span className="btn-outline btn-sm pointer-events-none opacity-40">Précédent</span>}
        {page < pages ? <Link href={href(page + 1)} className="btn-outline btn-sm">Suivant</Link> : <span className="btn-outline btn-sm pointer-events-none opacity-40">Suivant</span>}
      </div>
    </nav>
  );
}

export function paginate(pageRaw: string | undefined, total: number, perPage = 20) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(pages, Math.max(1, Number(pageRaw) || 1));
  return { page, pages, skip: (page - 1) * perPage, take: perPage };
}

/** Onglets par liens. */
export function Tabs({ items, current }: { items: { key: string; label: string; href: string; count?: number }[]; current: string }) {
  return (
    <div className="no-print mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.key === current ? "page" : undefined}
          className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold ${
            i.key === current ? "border-med-600 text-med-700" : "border-transparent text-muted hover:text-ink"
          }`}
        >
          {i.label}
          {i.count !== undefined && <span className="rounded-full bg-med-50 px-1.5 text-xs text-med-700">{i.count}</span>}
        </Link>
      ))}
    </div>
  );
}

/** Lien ou bouton d'un menu d'actions. */
export const menuItem = "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-ink hover:bg-med-50 disabled:opacity-40";
