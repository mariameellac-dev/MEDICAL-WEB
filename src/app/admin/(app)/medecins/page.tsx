import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { daysLabel } from "@/lib/time";
import { AdminHeader } from "@/components/admin/ui";
import { DoctorAvatar } from "@/components/site/ui";

export default async function DoctorsPage() {
  await requireAdmin();
  const doctors = await db.doctor.findMany({ orderBy: { order: "asc" }, include: { specialties: true, schedules: true } });
  return (
    <div className="max-w-5xl">
      <AdminHeader title="Médecins" intro="Fiches, photos, spécialités, horaires hebdomadaires et durée de consultation." actions={<Link href="/admin/medecins/nouveau" className="btn-primary btn-sm">+ Ajouter un médecin</Link>} />
      <ul className="grid gap-3 md:grid-cols-2">
        {doctors.map((d) => (
          <li key={d.id}>
            <Link href={`/admin/medecins/${d.id}`} className="card flex items-center gap-4 p-4 hover:shadow-lift">
              <DoctorAvatar name={d.name} photo={d.photo} size={56} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{`${d.title} ${d.name}`.trim()} {!d.active && <span className="badge ml-1 bg-gray-100 text-gray-600">Inactif</span>}</p>
                <p className="text-sm text-muted">{d.specialties.map((s) => s.name).join(", ")}</p>
                <p className="text-xs text-muted">{daysLabel(d.schedules)} · {d.consultDuration} min</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
