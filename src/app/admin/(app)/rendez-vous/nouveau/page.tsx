import Link from "next/link";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { getBookingOptions } from "@/lib/admin-data";
import { formatCiPhone } from "@/lib/phone";
import { AdminHeader } from "@/components/admin/ui";
import { AppointmentWizard } from "@/components/admin/appointments-client";

type SP = Promise<{ medecin?: string; date?: string; heure?: string; patient?: string }>;

/** Assistant de réservation en pleine page (depuis le planning « + ajouter » ou une fiche patient). */
export default async function NewAppointmentPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm("appointments");
  const sp = await searchParams;
  const opts = await getBookingOptions(user);
  const p = sp.patient ? await db.patient.findUnique({ where: { id: sp.patient } }) : null;
  return (
    <div className="max-w-3xl">
      <Link href="/admin/rendez-vous" className="text-sm font-semibold text-med-600 hover:underline">← Rendez-vous</Link>
      <AdminHeader title="Nouveau rendez-vous" intro="Seuls les créneaux réellement libres sont proposés." />
      <div className="card p-5 sm:p-6">
        <AppointmentWizard
          {...opts}
          preset={{
            doctorId: sp.medecin,
            date: sp.date,
            time: sp.heure,
            patient: p ? { id: p.id, code: p.code, name: `${p.lastName} ${p.firstName}`, phone: formatCiPhone(p.phone), email: p.email ?? "" } : undefined,
          }}
        />
      </div>
    </div>
  );
}
