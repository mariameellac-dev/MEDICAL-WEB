export function AdminHeader({ title, intro, actions }: { title: string; intro?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl">{title}</h1>
        {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export const STATUS_META: Record<string, { label: string; cls: string; dot: string }> = {
  CONFIRMED: { label: "Confirmé", cls: "bg-green-100 text-green-800", dot: "bg-green-500" },
  HONORED: { label: "Honoré", cls: "bg-royal-100 text-royal-700", dot: "bg-royal-500" },
  NO_SHOW: { label: "Absent", cls: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  CANCELLED: { label: "Annulé", cls: "bg-red-100 text-red-800", dot: "bg-red-500" },
};

export function StatusBadge({ status }: { status: string }) {
  const m = STATUS_META[status] ?? STATUS_META.CONFIRMED;
  return <span className={`badge ${m.cls}`}>{m.label}</span>;
}

export function ChannelBadge({ channel }: { channel: string }) {
  return (
    <span className={`badge ${channel === "ONLINE" ? "bg-brand-50 text-brand-700" : "bg-gray-100 text-gray-700"}`}>
      {channel === "ONLINE" ? "En ligne" : "Manuel"}
    </span>
  );
}

export function Panel({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      {title && <h2 className="mb-4 text-lg">{title}</h2>}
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
