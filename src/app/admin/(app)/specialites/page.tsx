import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { AdminHeader } from "@/components/admin/ui";
import { SpecialtyIcon } from "@/components/icons";

export default async function SpecialtiesAdminPage() {
  await requireAdmin();
  const list = await db.specialty.findMany({ orderBy: { order: "asc" }, include: { _count: { select: { doctors: true } } } });
  return (
    <div className="max-w-4xl">
      <AdminHeader title="Spécialités" intro="Fiches affichées sur le site, ordre d'affichage et mise en avant sur l'accueil." actions={<Link href="/admin/specialites/nouveau" className="btn-primary btn-sm">+ Ajouter</Link>} />
      <ul className="card divide-y divide-line">
        {list.map((s) => (
          <li key={s.id}>
            <Link href={`/admin/specialites/${s.id}`} className="flex items-center gap-4 p-4 hover:bg-royal-50/50">
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><SpecialtyIcon name={s.icon} /></span>
              <div className="flex-1">
                <p className="font-semibold">{s.name} {s.featured && <span className="badge ml-1 bg-sun-100 text-[#7a5d00]">Accueil</span>}</p>
                <p className="text-sm text-muted">/specialites/{s.slug} · {s._count.doctors} médecin(s)</p>
              </div>
              <span className="text-sm text-muted">#{s.order}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
