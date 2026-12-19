import "server-only";
import { db } from "./db";
import type { SessionUser } from "./auth";
import { formatCiPhone } from "./phone";
import { readInsurance } from "./insurance";
import { formatDate, formatDateShort, formatTime, ymd } from "./time";

/** Listes nécessaires à l'assistant de rendez-vous (un compte Médecin ne voit que lui-même). */
export async function getBookingOptions(user: SessionUser) {
  const [specialties, doctors, services] = await Promise.all([
    db.specialty.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    db.doctor.findMany({
      where: { active: true, ...(user.role === "DOCTOR" && user.doctorId ? { id: user.doctorId } : {}) },
      orderBy: { order: "asc" },
      include: { specialties: { select: { id: true } } },
    }),
    db.service.findMany({ where: { published: true }, orderBy: { order: "asc" }, include: { doctors: { select: { id: true } } } }),
  ]);
  return {
    specialties,
    doctors: doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim(), specialtyIds: d.specialties.map((s) => s.id), duration: d.consultDuration })),
    services: services.map((s) => ({ id: s.id, name: s.name, specialtyId: s.specialtyId, doctorIds: s.doctors.map((d) => d.id) })),
  };
}

/** Données sérialisables d'une demande pour la modale de validation. */
export function toRequestInfo(a: {
  id: string; doctorId: string; startAt: Date; createdAt: Date; reason: string | null; lastName: string; firstName: string; phone: string; email: string | null; channel: string;
  doctor: { title: string; name: string }; specialty?: { name: string } | null; service?: { name: string } | null;
}) {
  const mins = Math.round((Date.now() - a.createdAt.getTime()) / 60000);
  // Date et heure exactes de la demande, avec le délai écoulé quand elle est récente.
  const at = formatTime(a.createdAt);
  const received = mins < 60 ? `il y a ${Math.max(1, mins)} min (à ${at})` : mins < 1440 ? `il y a ${Math.round(mins / 60)} h (à ${at})` : `le ${formatDateShort(a.createdAt)} à ${at}`;
  return {
    id: a.id,
    doctorId: a.doctorId,
    doctor: `${a.doctor.title} ${a.doctor.name}`.trim(),
    specialty: a.specialty?.name ?? null,
    service: a.service?.name ?? null,
    date: ymd(a.startAt),
    time: formatTime(a.startAt),
    dateLabel: formatDate(a.startAt),
    reason: readInsurance(a.reason).reason,
    insurance: readInsurance(a.reason).insurance,
    patient: `${a.lastName} ${a.firstName}`,
    phone: a.phone,
    phoneLabel: formatCiPhone(a.phone),
    email: a.email,
    channel: a.channel,
    received,
  };
}
