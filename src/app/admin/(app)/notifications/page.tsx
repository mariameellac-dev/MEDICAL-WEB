import Link from "next/link";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { formatDateShort, formatTime } from "@/lib/time";
import { AdminHeader, EmptyState, Panel, StatusBadge, Tabs } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { IcCalendarCheck, IcCheck, IcClock, IcPlus, IcX } from "@/components/admin/icons";
import { markAllSeenAction } from "../../actions/shell";

const daysBefore = (n: number) => new Date(Date.now() - n * 86_400_000);

type Kind = "nouvelle" | "confirme" | "annule" | "creneau";

const KINDS: Record<Kind, { label: string; plural: string; icon: React.ReactNode; cls: string }> = {
  nouvelle: { label: "Nouvelle demande", plural: "Nouvelles demandes", icon: <IcPlus size={16} />, cls: "bg-amber-100 text-amber-800" },
  confirme: { label: "Rendez-vous confirmé", plural: "Confirmés", icon: <IcCheck size={16} />, cls: "bg-mint-100 text-mint-700" },
  annule: { label: "Annulation ou refus", plural: "Annulés / refusés", icon: <IcX size={16} />, cls: "bg-red-100 text-red-700" },
  creneau: { label: "Changement de créneau", plural: "Changements de créneau", icon: <IcClock size={16} />, cls: "bg-med-100 text-med-700" },
};

/** Classe une entrée du journal (rendez-vous) en type de notification ; null = non affichée. */
function classify(action: string, details: string): Kind | null {
  if (action === "CREATE") return "nouvelle";
  if (action === "CANCEL") return "annule";
  if (action === "STATUS") return /→ Confirmé/.test(details) ? "confirme" : null;
  if (action === "UPDATE") {
    if (/modifié et confirmé/.test(details)) return "confirme";
    if (/Report|Autre date proposée/.test(details)) return "creneau";
  }
  return null;
}

type SP = Promise<{ type?: string; periode?: string }>;

export default async function NotificationsPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm("appointments");
  const sp = await searchParams;
  const days = sp.periode === "30" ? 30 : sp.periode === "1" ? 1 : 7;
  const since = daysBefore(days);
  const seen = user.notifSeenAt ?? new Date(0);

  const logs = await db.auditLog.findMany({
    where: { entity: "Appointment", action: { in: ["CREATE", "STATUS", "CANCEL", "UPDATE"] }, entityId: { not: null }, createdAt: { gte: since } },
    include: { user: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 600,
  });
  const events = logs.flatMap((l) => {
    const kind = classify(l.action, l.details);
    return kind ? [{ ...l, kind }] : [];
  });
  const appts = await db.appointment.findMany({
    where: { id: { in: [...new Set(events.map((e) => e.entityId!))] }, ...(user.role === "DOCTOR" ? { doctorId: user.doctorId ?? "—" } : {}) },
    include: { doctor: { select: { title: true, name: true } } },
  });
  const byId = new Map(appts.map((a) => [a.id, a]));
  const visible = events.filter((e) => byId.has(e.entityId!));
  const type = (sp.type && sp.type in KINDS ? sp.type : "tous") as Kind | "tous";
  const list = (type === "tous" ? visible : visible.filter((e) => e.kind === type)).slice(0, 150);
  const unread = visible.filter((e) => e.createdAt > seen).length;
  const qs = (t: string) => `/admin/notifications?${new URLSearchParams({ ...(t !== "tous" ? { type: t } : {}), ...(days !== 7 ? { periode: String(days) } : {}) })}`;

  return (
    <div className="max-w-4xl">
      <AdminHeader
        title="Notifications"
        intro={unread ? `${unread} nouvelle${unread > 1 ? "s" : ""} depuis votre dernière lecture.` : "Toutes les notifications sont lues."}
        actions={
          unread > 0 && (
            <ActionForm action={markAllSeenAction} inline>
              <SubmitButton className="btn-outline btn-sm" pendingText="…"><IcCalendarCheck size={16} /> Tout marquer comme lu</SubmitButton>
            </ActionForm>
          )
        }
      />

      <Tabs
        current={type}
        items={[
          { key: "tous", label: "Toutes", href: qs("tous"), count: visible.length },
          ...(Object.keys(KINDS) as Kind[]).map((k) => ({ key: k, label: KINDS[k].plural, href: qs(k), count: visible.filter((e) => e.kind === k).length })),
        ]}
      />

      <nav aria-label="Période" className="no-print -mt-2 mb-4 flex flex-wrap gap-1">
        {[["1", "24 h"], ["7", "7 jours"], ["30", "30 jours"]].map(([v, l]) => (
          <Link
            key={v}
            href={`/admin/notifications?${new URLSearchParams({ ...(type !== "tous" ? { type } : {}), ...(v !== "7" ? { periode: v } : {}) })}`}
            aria-current={String(days) === v ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${String(days) === v ? "bg-med-600 text-white" : "bg-white text-ink/75 ring-1 ring-line hover:bg-med-50"}`}
          >
            {l}
          </Link>
        ))}
      </nav>

      <Panel title={type === "tous" ? "Activité des rendez-vous" : KINDS[type].plural}>
        {list.length === 0 ? (
          <EmptyState title="Aucune notification" text="Rien sur cette période." />
        ) : (
          <ul className="-my-2 divide-y divide-line">
            {list.map((e) => {
              const a = byId.get(e.entityId!)!;
              const k = KINDS[e.kind];
              const isNew = e.createdAt > seen;
              return (
                <li key={e.id}>
                  <Link href={`/admin/rendez-vous/${a.id}`} className={`-mx-2 flex items-start gap-3 rounded-lg px-2 py-3 hover:bg-gray-50 ${isNew ? "bg-med-50/40" : ""}`}>
                    <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full ${k.cls}`}>{k.icon}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <span className="font-semibold text-ink">{k.label}</span>
                        {isNew && <span className="rounded-full bg-med-600 px-1.5 py-0.5 text-[0.65rem] font-bold text-white">Nouveau</span>}
                      </span>
                      <span className="block truncate text-ink/80">
                        {a.anonymizedAt ? "Patient anonymisé" : `${a.lastName} ${a.firstName}`} · {`${a.doctor.title} ${a.doctor.name}`.trim()} · <span className="capitalize">{formatDateShort(a.startAt)}</span> {formatTime(a.startAt)}
                      </span>
                      <span className="block truncate text-xs text-muted">{e.details}{e.user ? ` · par ${e.user.name}` : e.action === "CREATE" ? " · site internet" : " · patient"}</span>
                    </span>
                    <span className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-xs text-muted tabular-nums">{formatDateShort(e.createdAt)} {formatTime(e.createdAt)}</span>
                      <StatusBadge status={a.status} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
