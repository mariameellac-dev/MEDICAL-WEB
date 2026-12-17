import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings, telHref } from "@/lib/settings";
import { canModify } from "@/lib/slots";
import { formatDateTime } from "@/lib/time";
import { PageHero } from "@/components/site/ui";
import { ManageActions } from "./ManageActions";

export const metadata: Metadata = { title: "Gérer mon rendez-vous", robots: { index: false, follow: false } };

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "En attente de confirmation", cls: "bg-amber-100 text-amber-800" },
  ARRIVED: { label: "Arrivé", cls: "bg-green-100 text-green-800" },
  IN_CONSULTATION: { label: "En consultation", cls: "bg-green-100 text-green-800" },
  REFUSED: { label: "Demande non retenue", cls: "bg-red-100 text-red-800" },
  CONFIRMED: { label: "Confirmé", cls: "bg-green-100 text-green-800" },
  HONORED: { label: "Terminé", cls: "bg-royal-100 text-royal-700" },
  NO_SHOW: { label: "Absent", cls: "bg-gray-100 text-gray-700" },
  CANCELLED: { label: "Annulé", cls: "bg-red-100 text-red-800" },
};

export default async function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) notFound();
  const appt = await db.appointment.findUnique({ where: { cancelToken: token }, include: { doctor: true, specialty: true } });
  if (!appt || appt.anonymizedAt) notFound();
  const s = await getSettings();
  const modifiable = ["PENDING", "CONFIRMED"].includes(appt.status) && (await canModify(appt.startAt));
  const st = STATUS[appt.status] ?? STATUS.CONFIRMED;

  return (
    <>
      <PageHero eyebrow="Mon rendez-vous" title={`Bonjour ${appt.firstName}`} />
      <div className="container-page max-w-2xl py-10">
        <div className="card p-6 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted">Rendez-vous</p>
              <p className="mt-1 text-xl font-bold text-royal-900 first-letter:uppercase">{formatDateTime(appt.startAt)}</p>
              <p className="mt-1 text-muted">
                {`${appt.doctor.title} ${appt.doctor.name}`.trim()}
                {appt.specialty ? ` · ${appt.specialty.name}` : ""}
              </p>
            </div>
            <span className={`badge ${st.cls}`}>{st.label}</span>
          </div>

          {modifiable ? (
            <ManageActions token={token} doctorId={appt.doctorId} current={appt.startAt.toISOString().slice(0, 16)} />
          ) : ["PENDING", "CONFIRMED"].includes(appt.status) ? (
            <p className="mt-6 rounded-xl bg-sun-100 px-4 py-3 text-sm">
              Votre rendez-vous a lieu dans moins de {s.cancelDelayHours} h : pour l&apos;annuler ou le déplacer, appelez le{" "}
              <a href={telHref(s.phone)} className="font-semibold text-brand-700 underline">{s.phone}</a>.
            </p>
          ) : appt.status === "CANCELLED" || appt.status === "REFUSED" ? (
            <Link href="/rendez-vous" className="btn-primary mt-6">Prendre un nouveau rendez-vous</Link>
          ) : null}
        </div>
      </div>
    </>
  );
}
