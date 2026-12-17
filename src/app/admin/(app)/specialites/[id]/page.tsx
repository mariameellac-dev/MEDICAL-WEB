import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { AdminHeader, Panel, Pill } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { SpecialtyForm } from "@/components/admin/SpecialtyForm";
import { deleteSpecialtyAction } from "../../../actions/catalog";

export default async function SpecialtyEditPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePerm("specialties");
  const { id } = await params;
  if (id === "nouveau") redirect("/admin/specialites");
  const [s, doctors] = await Promise.all([
    db.specialty.findUnique({ where: { id }, include: { doctors: { select: { id: true } }, services: { orderBy: { order: "asc" } }, _count: { select: { appointments: true } } } }),
    db.doctor.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true, title: true } }),
  ]);
  if (!s) notFound();

  return (
    <div className="max-w-5xl">
      <Link href="/admin/specialites" className="text-sm font-semibold text-med-600 hover:underline">← Spécialités</Link>
      <AdminHeader
        title={s.name}
        intro={<>{s.published ? <Pill tone="green">Visible sur le site</Pill> : <Pill>Masquée</Pill>} <a href={`/specialites/${s.slug}`} target="_blank" rel="noreferrer" className="ml-2 text-med-700 underline">Voir la page publique</a></>}
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Panel title="Fiche" className="lg:col-span-2">
          <SpecialtyForm s={s} doctors={doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim() }))} />
        </Panel>
        <div className="space-y-5">
          <Panel title="Prestations" actions={can(user, "services") ? <Link href={`/admin/services?specialite=${s.id}`} className="btn-ghost btn-sm">Gérer</Link> : undefined}>
            {s.services.length === 0 ? (
              <p className="text-sm text-muted">Aucune prestation rattachée.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {s.services.map((sv) => (
                  <li key={sv.id} className="flex justify-between gap-3">
                    <span className={sv.published ? "" : "text-muted line-through"}>{sv.name}</span>
                    <span className="shrink-0 tabular-nums text-muted">{sv.duration} min{sv.price != null ? ` · ${sv.price.toLocaleString("fr-FR")} F` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Supprimer">
            <p className="mb-3 text-sm text-muted">
              {s._count.appointments > 0
                ? `${s._count.appointments} rendez-vous font référence à cette spécialité : elle sera masquée plutôt que supprimée, pour conserver l'historique.`
                : "Aucun rendez-vous lié : la spécialité peut être supprimée définitivement. Les médecins ne sont pas supprimés."}
            </p>
            <ActionForm action={deleteSpecialtyAction} danger confirm={s._count.appointments > 0 ? `Masquer « ${s.name} » du site ?` : `Supprimer définitivement « ${s.name} » ?`}>
              <input type="hidden" name="id" value={s.id} />
              <SubmitButton className="btn-ghost btn-sm text-red-700" pendingText="…">{s._count.appointments > 0 ? "Désactiver la spécialité" : "Supprimer la spécialité"}</SubmitButton>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </div>
  );
}
