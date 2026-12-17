import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { REVIEW_STATUS } from "@/lib/labels";
import { formatDayMonth } from "@/lib/time";
import { AdminHeader, EmptyState, Pagination, Pill, Tabs, paginate } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { IcCheck, IcEye, IcPlus, IcTrash, IcX } from "@/components/admin/icons";
import { addReviewAction, deleteReviewAction, moderateReviewAction } from "../../actions/editorial";

type SP = Promise<{ statut?: string; note?: string; page?: string }>;

function Stars({ n }: { n: number }) {
  return (
    <span className="text-amber-500" aria-label={`${n} sur 5`}>
      {"★".repeat(n)}<span className="text-line">{"★".repeat(5 - n)}</span>
    </span>
  );
}

function Op({ id, op, children, cls = "btn-outline btn-sm" }: { id: string; op: string; children: React.ReactNode; cls?: string }) {
  return (
    <ActionForm action={moderateReviewAction} inline>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="op" value={op} />
      <SubmitButton className={cls} pendingText="…">{children}</SubmitButton>
    </ActionForm>
  );
}

export default async function ReviewsPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("content");
  const sp = await searchParams;
  const statut = sp.statut ?? "PENDING";
  const where: Prisma.ReviewWhereInput = {};
  if (statut === "PUBLISHED") Object.assign(where, { status: "APPROVED", visible: true });
  else if (statut !== "ALL") where.status = statut;
  const note = Number(sp.note);
  if (note >= 1 && note <= 5) where.rating = note;

  const [total, grouped, published, avg] = await Promise.all([
    db.review.count({ where }),
    db.review.groupBy({ by: ["status"], _count: true }),
    db.review.count({ where: { status: "APPROVED", visible: true } }),
    db.review.aggregate({ _avg: { rating: true }, where: { status: "APPROVED" } }),
  ]);
  const pg = paginate(sp.page, total, 20);
  const list = await db.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });
  const c = (s: string) => grouped.find((g) => g.status === s)?._count ?? 0;
  const href = (s: string) => `/admin/avis?statut=${s}${sp.note ? `&note=${sp.note}` : ""}`;

  return (
    <div className="max-w-5xl">
      <AdminHeader
        title="Avis patients"
        intro={<>Aucun avis n&apos;est publié automatiquement : chaque avis doit être validé. {avg._avg.rating ? <>Note moyenne des avis validés : <strong>{avg._avg.rating.toFixed(1)} / 5</strong>.</> : null}</>}
        actions={
          <Modal trigger={<><IcPlus size={16} /> Saisir un avis</>} title="Saisir un avis reçu" description="Avis transmis à l'accueil, par écrit ou par message. Il sera placé en attente de validation." size="md">
            <ActionForm action={addReviewAction} resetOnSuccess className="grid gap-4">
              <div><label htmlFor="rv-a" className="label">Auteur *</label><input id="rv-a" name="author" required minLength={2} className="input" placeholder="Prénom et initiale, ex. Aya K." /></div>
              <div>
                <label htmlFor="rv-r" className="label">Note</label>
                <select id="rv-r" name="rating" defaultValue="5" className="input">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
              </div>
              <div><label htmlFor="rv-t" className="label">Avis *</label><textarea id="rv-t" name="text" required minLength={5} rows={4} className="input" /></div>
              <p className="hint">Avec l&apos;accord de l&apos;auteur uniquement.</p>
              <div className="flex justify-end"><SubmitButton className="btn-primary btn-sm">Enregistrer</SubmitButton></div>
            </ActionForm>
          </Modal>
        }
      />
      <Tabs
        current={statut}
        items={[
          { key: "PENDING", label: "À modérer", href: href("PENDING"), count: c("PENDING") },
          { key: "PUBLISHED", label: "Publiés", href: href("PUBLISHED"), count: published },
          { key: "APPROVED", label: "Validés", href: href("APPROVED"), count: c("APPROVED") },
          { key: "REJECTED", label: "Refusés", href: href("REJECTED"), count: c("REJECTED") },
          { key: "ALL", label: "Tous", href: href("ALL") },
        ]}
      />
      <form action="/admin/avis" className="no-print mb-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="statut" value={statut} />
        <label htmlFor="rn" className="text-sm text-muted">Note</label>
        <select id="rn" name="note" defaultValue={sp.note ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Toutes</option>
          {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}
        </select>
        <button type="submit" className="btn-outline btn-sm">Filtrer</button>
      </form>

      {list.length === 0 ? (
        <div className="card"><EmptyState title={statut === "PENDING" ? "Aucun avis à modérer" : "Aucun avis"} /></div>
      ) : (
        <ul className="space-y-3">
          {list.map((r) => {
            const st = REVIEW_STATUS[r.status] ?? { label: r.status, tone: "amber" as const };
            return (
              <li key={r.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-ink">{r.author}</span>
                  <Stars n={r.rating} />
                  <span className="text-sm text-muted">{formatDayMonth(r.createdAt)}</span>
                  <span className="ml-auto flex gap-1">
                    <Pill tone={st.tone}>{st.label}</Pill>
                    {r.status === "APPROVED" && (r.visible ? <Pill tone="blue">En ligne</Pill> : <Pill>Non publié</Pill>)}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{r.text}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  {r.status !== "APPROVED" && <Op id={r.id} op="approve" cls="btn-primary btn-sm"><IcCheck size={15} /> Valider et publier</Op>}
                  {r.status === "PENDING" && <Op id={r.id} op="approve_hidden">Valider sans publier</Op>}
                  {r.status === "APPROVED" && (r.visible ? <Op id={r.id} op="unpublish"><IcEye size={15} /> Dépublier</Op> : <Op id={r.id} op="publish"><IcEye size={15} /> Publier</Op>)}
                  {r.status !== "REJECTED" && <Op id={r.id} op="reject" cls="btn-ghost btn-sm"><IcX size={15} /> Refuser</Op>}
                  {r.status === "REJECTED" && <Op id={r.id} op="pending" cls="btn-ghost btn-sm">Remettre en attente</Op>}
                  <ActionForm action={deleteReviewAction} inline danger confirm={`Supprimer définitivement l'avis de ${r.author} ?`}>
                    <input type="hidden" name="id" value={r.id} />
                    <SubmitButton className="btn-ghost btn-sm ml-auto text-red-700" pendingText="…"><IcTrash size={15} /> Supprimer</SubmitButton>
                  </ActionForm>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/avis" params={{ statut, note: sp.note }} />
    </div>
  );
}
