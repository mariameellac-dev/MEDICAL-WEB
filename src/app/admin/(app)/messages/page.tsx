import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/time";
import { AdminHeader } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { markMessageHandledAction } from "../../actions/appointments";

export default async function MessagesPage() {
  await requireUser();
  const messages = await db.contactMessage.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 100 });
  return (
    <div className="max-w-4xl">
      <AdminHeader title="Messages reçus" intro="Messages envoyés depuis le formulaire de contact (également transmis par email)." />
      {messages.length === 0 ? (
        <p className="card p-8 text-center text-muted">Aucun message pour le moment.</p>
      ) : (
        <ul className="space-y-3">
          {messages.map((m) => (
            <li key={m.id} className={`card p-5 ${m.handled ? "opacity-60" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{m.name}</p>
                  <p className="text-sm text-muted">
                    {m.phone && <a href={`tel:${m.phone}`} className="mr-3 hover:text-royal-700">{m.phone}</a>}
                    {m.email && <a href={`mailto:${m.email}`} className="hover:text-royal-700">{m.email}</a>}
                  </p>
                </div>
                <span className="text-xs text-muted first-letter:uppercase">{formatDateTime(m.createdAt)}</span>
              </div>
              <p className="mt-3 text-sm whitespace-pre-line">{m.message}</p>
              {!m.handled && (
                <ActionForm action={markMessageHandledAction} className="mt-3">
                  <input type="hidden" name="id" value={m.id} />
                  <SubmitButton className="btn-outline btn-sm" pendingText="…">Marquer comme traité</SubmitButton>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
