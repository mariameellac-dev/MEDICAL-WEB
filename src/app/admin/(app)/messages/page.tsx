import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { formatCiPhone } from "@/lib/phone";
import { formatDateTime, formatDateShort } from "@/lib/time";
import { getSettings, waHref } from "@/lib/settings";
import { MESSAGE_STATUS } from "@/lib/labels";
import { AdminHeader, EmptyState, Pagination, Pill, TableWrap, paginate } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { IcArchive, IcCheck, IcEye, IcMail, IcPhone, IcTrash } from "@/components/admin/icons";
import { deleteMessageAction, replyMessageAction, saveMessageNoteAction, setMessageStatusAction } from "../../actions/messages";

type SP = Promise<{ statut?: string; q?: string; page?: string }>;

export default async function MessagesPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("messages");
  const sp = await searchParams;
  const s = await getSettings();
  const where: Prisma.ContactMessageWhereInput = {};
  if (sp.statut && sp.statut in MESSAGE_STATUS) where.status = sp.statut;
  else where.status = { not: "ARCHIVED" };
  const term = (sp.q ?? "").trim().slice(0, 60);
  if (term.length >= 2) {
    const ci = { contains: term, mode: "insensitive" as const };
    where.OR = [{ name: ci }, { email: ci }, { subject: ci }, { message: ci }, { phone: { contains: term.replace(/\D/g, "") || term } }];
  }
  const [total, counts] = await Promise.all([db.contactMessage.count({ where }), db.contactMessage.groupBy({ by: ["status"], _count: { _all: true } })]);
  const pg = paginate(sp.page, total, 20);
  const list = await db.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });
  const count = (k: string) => counts.find((c) => c.status === k)?._count._all ?? 0;

  const status = (id: string, st: string, label: string, icon: React.ReactNode) => (
    <ActionForm action={setMessageStatusAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={st} />
      <SubmitButton className="btn-outline btn-sm" pendingText="…">{icon}{label}</SubmitButton>
    </ActionForm>
  );

  return (
    <div>
      <AdminHeader title="Messages et demandes" intro="Messages envoyés depuis le formulaire de contact du site." />
      <div className="no-print mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1">
          {[["", "En cours de suivi"], ...Object.entries(MESSAGE_STATUS).map(([k, v]) => [k, v.label])].map(([k, label]) => (
            <a key={k} href={`/admin/messages${k ? `?statut=${k}` : ""}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${(sp.statut ?? "") === k ? "bg-med-600 text-white" : "bg-white text-ink/75 ring-1 ring-line hover:bg-med-50"}`}>
              {label}{k && <span className="ml-1.5 opacity-70">{count(k)}</span>}
            </a>
          ))}
        </div>
        <form action="/admin/messages" className="flex gap-2">
          {sp.statut && <input type="hidden" name="statut" value={sp.statut} />}
          <label htmlFor="mq" className="sr-only">Rechercher</label>
          <input id="mq" name="q" type="search" defaultValue={sp.q} placeholder="Nom, email, objet…" className="input min-h-10 py-2 text-sm" />
          <button className="btn-outline btn-sm">Chercher</button>
        </form>
      </div>

      <TableWrap>
        {list.length === 0 ? (
          <EmptyState title="Aucun message" text="Les messages du formulaire de contact apparaîtront ici." />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Nom</th><th>Email</th><th>Téléphone</th><th>Objet</th><th>Date</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((m) => {
                const st = MESSAGE_STATUS[m.status] ?? MESSAGE_STATUS.NEW;
                return (
                  <tr key={m.id} className={m.status === "NEW" ? "font-semibold" : ""}>
                    <td>{m.name}</td>
                    <td className="text-muted">{m.email ?? "—"}</td>
                    <td className="whitespace-nowrap tabular-nums">{m.phone ? formatCiPhone(m.phone) : "—"}</td>
                    <td className="max-w-56 truncate" title={m.message}>{m.subject || "Renseignement"}</td>
                    <td className="whitespace-nowrap capitalize text-muted">{formatDateShort(m.createdAt)}</td>
                    <td><Pill tone={st.tone}>{st.label}</Pill></td>
                    <td className="text-right">
                      <Modal trigger={<IcEye size={16} />} triggerLabel={`Ouvrir le message de ${m.name}`} triggerClassName="inline-flex size-9 items-center justify-center rounded-lg text-med-700 hover:bg-med-50" title={m.subject || "Message"} description={`${m.name} · ${formatDateTime(m.createdAt)}`} size="lg">
                        <div className="space-y-5 text-left font-normal">
                          <div className="flex flex-wrap gap-2 text-sm">
                            {m.phone && <a href={`tel:${m.phone}`} className="btn-outline btn-sm"><IcPhone size={15} /> {formatCiPhone(m.phone)}</a>}
                            {m.phone && <a href={waHref(m.phone.startsWith("+") ? m.phone : `225${m.phone}`, `Bonjour ${m.name}, ${s.shortName} vous répond :`)} target="_blank" rel="noreferrer" className="btn-outline btn-sm">WhatsApp</a>}
                            {m.email && <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re : ${m.subject || "Votre message"}`)}`} className="btn-outline btn-sm"><IcMail size={15} /> Ouvrir dans ma messagerie</a>}
                          </div>
                          <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-sm text-ink">{m.message}</p>
                          {m.repliedAt && <p className="text-xs text-mint-700">Réponse envoyée le {formatDateTime(m.repliedAt)}.</p>}

                          {m.email && (
                            <ActionForm action={replyMessageAction}>
                              <input type="hidden" name="id" value={m.id} />
                              <label htmlFor={`rp-${m.id}`} className="label">Répondre par email</label>
                              <textarea id={`rp-${m.id}`} name="reply" rows={4} className="input" placeholder={`Bonjour ${m.name},`} />
                              <div className="mt-2 flex justify-end"><SubmitButton className="btn-primary btn-sm" pendingText="Envoi…">Envoyer la réponse</SubmitButton></div>
                            </ActionForm>
                          )}

                          <ActionForm action={saveMessageNoteAction}>
                            <input type="hidden" name="id" value={m.id} />
                            <label htmlFor={`nt-${m.id}`} className="label">Note interne (non visible par l&apos;expéditeur)</label>
                            <textarea id={`nt-${m.id}`} name="note" rows={3} defaultValue={m.note} className="input" />
                            <div className="mt-2 flex justify-end"><SubmitButton className="btn-outline btn-sm">Enregistrer la note</SubmitButton></div>
                          </ActionForm>

                          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                            {m.status !== "IN_PROGRESS" && status(m.id, "IN_PROGRESS", "En cours", null)}
                            {m.status !== "DONE" && status(m.id, "DONE", "Marquer traité", <IcCheck size={15} />)}
                            {m.status !== "ARCHIVED" && status(m.id, "ARCHIVED", "Archiver", <IcArchive size={15} />)}
                            <ActionForm action={deleteMessageAction} confirm="Supprimer définitivement ce message ?" danger>
                              <input type="hidden" name="id" value={m.id} />
                              <SubmitButton className="btn btn-sm border border-red-200 bg-white text-red-700 hover:bg-red-50" pendingText="…"><IcTrash size={15} /> Supprimer</SubmitButton>
                            </ActionForm>
                          </div>
                        </div>
                      </Modal>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableWrap>
      <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/messages" params={{ statut: sp.statut, q: sp.q }} />
    </div>
  );
}
