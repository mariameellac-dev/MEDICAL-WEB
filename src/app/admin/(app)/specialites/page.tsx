import Link from "next/link";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { AdminHeader, EmptyState, Pill } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { SpecialtyForm } from "@/components/admin/SpecialtyForm";
import { SpecialtyCover } from "@/components/site/ui";
import { IcEye, IcPlus } from "@/components/admin/icons";
import { setSpecialtyPublishedAction } from "../../actions/catalog";

export default async function SpecialtiesAdminPage() {
  await requirePerm("specialties");
  const [list, doctors] = await Promise.all([
    db.specialty.findMany({ orderBy: { order: "asc" }, include: { doctors: { select: { id: true, name: true, title: true } }, _count: { select: { services: true, appointments: true } } } }),
    db.doctor.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true, title: true } }),
  ]);
  const docOpts = doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim() }));

  return (
    <div>
      <AdminHeader
        title="Spécialités"
        intro="Fiches affichées sur le site, médecins associés, image et visibilité. Une spécialité masquée n'est plus proposée à la réservation en ligne."
        actions={
          <Modal trigger={<><IcPlus size={16} /> Ajouter une spécialité</>} title="Ajouter une spécialité" size="lg">
            <SpecialtyForm doctors={docOpts} />
          </Modal>
        }
      />
      {list.length === 0 ? (
        <div className="card"><EmptyState title="Aucune spécialité" /></div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <li key={s.id} className={`card flex flex-col overflow-hidden ${s.published ? "" : "opacity-75"}`}>
              <Link href={`/admin/specialites/${s.id}`} className="block">
                <SpecialtyCover image={s.image} icon={s.icon} className="aspect-[16/7]" />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/admin/specialites/${s.id}`} className="font-semibold text-ink hover:text-med-700 hover:underline">{s.name}</Link>
                  <span className="flex shrink-0 gap-1">
                    {s.published ? <Pill tone="green">Visible</Pill> : <Pill>Masquée</Pill>}
                    {s.featured && s.published && <Pill tone="blue">Accueil</Pill>}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{s.summary || "—"}</p>
                <p className="mt-3 text-sm"><span className="font-semibold">Médecins :</span> {s.doctors.map((d) => `${d.title} ${d.name}`.trim()).join(", ") || <span className="text-amber-700">aucun</span>}</p>
                <p className="text-sm text-muted">{s._count.services} prestation(s) · {s._count.appointments} rendez-vous</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                  <ActionForm action={setSpecialtyPublishedAction} inline>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="published" value={s.published ? "0" : "1"} />
                    <SubmitButton className="btn-ghost btn-sm" pendingText="…"><IcEye size={16} /> {s.published ? "Masquer" : "Afficher"}</SubmitButton>
                  </ActionForm>
                  <Link href={`/admin/specialites/${s.id}`} className="btn-outline btn-sm">Modifier</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
