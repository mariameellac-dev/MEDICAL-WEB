import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { AdminHeader, EmptyState, Pill, TableWrap } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { ServiceForm } from "@/components/admin/ServiceForm";
import { IcEdit, IcEye, IcPlus, IcTrash } from "@/components/admin/icons";
import { deleteServiceAction, setServicePublishedAction } from "../../actions/catalog";

type SP = Promise<{ specialite?: string; statut?: string }>;

export default async function ServicesPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("services");
  const sp = await searchParams;
  const [list, specialties, doctors] = await Promise.all([
    db.service.findMany({
      where: {
        ...(sp.specialite ? { specialtyId: sp.specialite } : {}),
        ...(sp.statut === "publie" ? { published: true } : sp.statut === "masque" ? { published: false } : {}),
      },
      include: { specialty: true, doctors: { select: { id: true, name: true, title: true } }, _count: { select: { appointments: true } } },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    }),
    db.specialty.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    db.doctor.findMany({ where: { active: true }, orderBy: { order: "asc" }, select: { id: true, name: true, title: true } }),
  ]);
  const docOpts = doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim() }));
  const icon = "inline-flex size-9 items-center justify-center rounded-lg hover:bg-med-50";

  return (
    <div>
      <AdminHeader
        title="Services et consultations"
        intro="Prestations proposées : durée, tarif indicatif, spécialité et médecins. La facturation n'est pas gérée ici."
        actions={
          <Modal trigger={<><IcPlus size={16} /> Ajouter une prestation</>} title="Ajouter une prestation" size="lg">
            <ServiceForm specialties={specialties} doctors={docOpts} defaultSpecialty={sp.specialite} />
          </Modal>
        }
      />
      <form action="/admin/services" className="no-print card mb-4 flex flex-wrap items-center gap-2 p-3">
        <label htmlFor="ssp" className="sr-only">Spécialité</label>
        <select id="ssp" name="specialite" defaultValue={sp.specialite ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Toutes les spécialités</option>
          {specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label htmlFor="sst" className="sr-only">Statut</label>
        <select id="sst" name="statut" defaultValue={sp.statut ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Publiées et masquées</option>
          <option value="publie">Publiées</option>
          <option value="masque">Masquées</option>
        </select>
        <button type="submit" className="btn-primary btn-sm">Filtrer</button>
      </form>

      <TableWrap>
        {list.length === 0 ? (
          <EmptyState title="Aucune prestation" text="Ajoutez les consultations proposées (durée, tarif indicatif) pour les afficher sur le site et dans l'assistant de rendez-vous." />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Prestation</th><th>Spécialité</th><th className="text-right">Durée</th><th className="text-right">Tarif</th><th>Médecins</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <td><span className="font-semibold text-ink">{s.name}</span>{s.description && <span className="block max-w-xs truncate text-xs text-muted">{s.description}</span>}</td>
                  <td className="text-muted">{s.specialty?.name ?? "Général"}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{s.duration} min</td>
                  <td className="whitespace-nowrap text-right tabular-nums">{s.price != null ? `${s.price.toLocaleString("fr-FR")} F` : "—"}</td>
                  <td className="text-sm text-muted">{s.doctors.map((d) => `${d.title} ${d.name}`.trim()).join(", ") || "Tous"}</td>
                  <td>{s.published ? <Pill tone="green">Publiée</Pill> : <Pill>Masquée</Pill>}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Modal trigger={<><IcEdit size={16} /><span className="sr-only">Modifier {s.name}</span></>} triggerClassName={`${icon} text-med-700`} title={`Modifier « ${s.name} »`} size="lg">
                        <ServiceForm s={s} specialties={specialties} doctors={docOpts} />
                      </Modal>
                      <ActionForm action={setServicePublishedAction} inline>
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="published" value={s.published ? "0" : "1"} />
                        <SubmitButton className={`${icon} text-muted`} pendingText="…"><IcEye size={16} /><span className="sr-only">{s.published ? "Masquer" : "Publier"}</span></SubmitButton>
                      </ActionForm>
                      <ActionForm action={deleteServiceAction} inline danger confirm={`Supprimer « ${s.name} » ?${s._count.appointments ? ` Les ${s._count.appointments} rendez-vous liés sont conservés, sans prestation.` : ""}`}>
                        <input type="hidden" name="id" value={s.id} />
                        <SubmitButton className={`${icon} text-red-700 hover:bg-red-50`} pendingText="…"><IcTrash size={16} /><span className="sr-only">Supprimer</span></SubmitButton>
                      </ActionForm>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}
