import Link from "next/link";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { MOODS, SURVEY_PREFIX, moodOf } from "@/lib/feedback";
import { formatDateShort, formatTime } from "@/lib/time";
import { AdminHeader, EmptyState, Panel, Pill } from "@/components/admin/ui";

const daysBefore = (n: number) => new Date(Date.now() - n * 86_400_000);

type SP = Promise<{ periode?: string }>;

/** Résultats de l'enquête de satisfaction (émoticônes) déposée sur le site. */
export default async function SatisfactionPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("messages");
  const sp = await searchParams;
  const days = sp.periode === "7" ? 7 : sp.periode === "tout" ? 0 : 30;
  const rows = await db.contactMessage.findMany({
    where: { subject: { startsWith: SURVEY_PREFIX }, ...(days ? { createdAt: { gte: daysBefore(days) } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const answers = rows.map((r) => ({ ...r, mood: moodOf(r.subject) })).filter((r) => r.mood);
  const total = answers.length;
  const count = (k: string) => answers.filter((a) => a.mood!.key === k).length;
  const satisfied = count("LOVE") + count("GOOD");
  const rate = total ? Math.round((satisfied / total) * 100) : null;
  const complaints = answers.filter((a) => a.mood!.key === "ANGRY");

  return (
    <div className="max-w-5xl">
      <AdminHeader title="Satisfaction des patients" intro="Réponses à l'enquête par émoticônes du site (page « Votre avis »). Les plaintes arrivent aussi dans Messages." />

      <nav aria-label="Période" className="no-print mb-5 flex flex-wrap gap-1">
        {[["7", "7 jours"], ["30", "30 jours"], ["tout", "Tout"]].map(([v, l]) => (
          <Link
            key={v}
            href={v === "30" ? "/admin/satisfaction" : `/admin/satisfaction?periode=${v}`}
            aria-current={(sp.periode ?? "30") === v ? "page" : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${(sp.periode ?? "30") === v ? "bg-med-600 text-white" : "bg-white text-ink/75 ring-1 ring-line hover:bg-med-50"}`}
          >
            {l}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="card p-4">
          <p className="text-sm text-muted">Patients satisfaits</p>
          <p className="mt-1 text-3xl font-bold text-ink tabular-nums">{rate === null ? "—" : `${rate} %`}</p>
          <p className="text-xs text-muted">{total} réponse{total > 1 ? "s" : ""}</p>
        </div>
        {MOODS.map((m) => {
          const n = count(m.key);
          return (
            <div key={m.key} className="card p-4">
              <p className="flex items-center gap-2 text-sm text-muted"><span className="text-2xl" aria-hidden>{m.emoji}</span> {m.label}</p>
              <p className="mt-1 text-3xl font-bold text-ink tabular-nums">{n}</p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100">
                <div className={`h-full rounded-full ${m.key === "ANGRY" ? "bg-red-500" : m.key === "NEUTRAL" ? "bg-amber-400" : "bg-mint-500"}`} style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      {complaints.length > 0 && (
        <p className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {complaints.length} plainte{complaints.length > 1 ? "s" : ""} sur la période : ouvrez-les pour y donner suite.
        </p>
      )}

      <Panel title="Dernières réponses" className="mt-6">
        {answers.length === 0 ? (
          <EmptyState title="Aucune réponse sur la période" text="Le formulaire se trouve sur la page « Votre avis » du site." />
        ) : (
          <ul className="-my-2 divide-y divide-line">
            {answers.slice(0, 100).map((a) => {
              const [serviceLine, ...rest] = a.message.split("\n");
              const comment = rest.join("\n").trim();
              return (
                <li key={a.id}>
                  <Link href={`/admin/messages?q=${encodeURIComponent(a.subject)}`} className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-3 hover:bg-gray-50">
                    <span className="text-3xl leading-none" aria-hidden>{a.mood!.emoji}</span>
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-ink">{a.mood!.label}</span>
                        <span className="text-muted">{serviceLine.replace("Service : ", "")}</span>
                        {a.status === "NEW" && a.mood!.key === "ANGRY" && <Pill tone="red">À traiter</Pill>}
                      </span>
                      <span className="mt-0.5 block whitespace-pre-line text-ink/80">{comment === "(Pas de commentaire)" ? <span className="text-muted">Sans commentaire</span> : comment}</span>
                      <span className="mt-0.5 block text-xs text-muted">{a.name}{a.phone ? " · rappel demandé" : ""}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">{formatDateShort(a.createdAt)} {formatTime(a.createdAt)}</span>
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
