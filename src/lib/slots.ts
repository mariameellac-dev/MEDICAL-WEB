import "server-only";
import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { getSettings } from "./settings";
import { addDays, addMinutes, hmToMinutes, startOfDay, ymd } from "./time";

/** Statuts qui occupent le créneau (tout sauf annulé ou refusé). */
export const ACTIVE_STATUSES = ["PENDING", "CONFIRMED", "ARRIVED", "IN_CONSULTATION", "HONORED", "NO_SHOW"];
export const CLOSED_STATUSES = ["CANCELLED", "REFUSED"];
export const ALL_STATUSES = [...ACTIVE_STATUSES, ...CLOSED_STATUSES];

type Interval = { startAt: Date; endAt: Date };
const overlaps = (a: Interval, b: Interval) => a.startAt < b.endAt && b.startAt < a.endAt;

export function slotKey(doctorId: string, startAt: Date) {
  return `${doctorId}|${startAt.toISOString()}`;
}

export function newCancelToken() {
  return randomBytes(24).toString("base64url");
}

/** Créneaux libres d'un médecin, par jour (AAAA-MM-JJ → ["08:00", …]) sur [from, from+days[. */
export async function getDoctorAvailability(doctorId: string, from: Date, days: number, opts: { minLeadMinutes?: number } = {}) {
  const doctor = await db.doctor.findUnique({
    where: { id: doctorId },
    include: { schedules: true },
  });
  if (!doctor || !doctor.active) return null;

  const rangeStart = startOfDay(from);
  const rangeEnd = addDays(rangeStart, days);
  const [unavail, appts] = await Promise.all([
    db.unavailability.findMany({
      where: {
        OR: [{ doctorId }, { doctorId: null }],
        startAt: { lt: rangeEnd },
        endAt: { gt: rangeStart },
      },
      select: { startAt: true, endAt: true },
    }),
    db.appointment.findMany({
      where: { doctorId, status: { in: ACTIVE_STATUSES }, startAt: { lt: rangeEnd }, endAt: { gt: rangeStart } },
      select: { startAt: true, endAt: true },
    }),
  ]);

  const busy: Interval[] = [...unavail, ...appts];
  const s = await getSettings();
  const earliest = addMinutes(new Date(), Math.max(0, opts.minLeadMinutes ?? (Number(s.minLeadMinutes) || 0)));
  const result: Record<string, string[]> = {};

  for (let i = 0; i < days; i++) {
    const day = addDays(rangeStart, i);
    const wd = day.getUTCDay();
    const slots: string[] = [];
    for (const s of doctor.schedules.filter((x) => x.weekday === wd).sort((a, b) => a.startTime.localeCompare(b.startTime))) {
      const startMin = hmToMinutes(s.startTime);
      const endMin = s.endTime === "00:00" ? 24 * 60 : hmToMinutes(s.endTime);
      for (let m = startMin; m + doctor.consultDuration <= endMin; m += doctor.consultDuration) {
        const startAt = addMinutes(day, m);
        const endAt = addMinutes(startAt, doctor.consultDuration);
        if (startAt < earliest) continue;
        if (busy.some((b) => overlaps(b, { startAt, endAt }))) continue;
        slots.push(startAt.toISOString().slice(11, 16));
      }
    }
    result[ymd(day)] = slots;
  }
  return { doctor, days: result };
}


const TRANSIENT = ["P1008", "P2034", "P2028"];
/** Relance courte en cas de conflit de transaction (verrou SQLite, sérialisation PostgreSQL). */
async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const code = e instanceof Prisma.PrismaClientKnownRequestError ? e.code : "";
      if (!TRANSIENT.includes(code) || i >= tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 40 + Math.random() * 120 * (i + 1)));
    }
  }
}

export class SlotTakenError extends Error {
  constructor() {
    super("Ce créneau vient d'être réservé. Merci d'en choisir un autre.");
  }
}

export type BookingInput = {
  doctorId: string;
  specialtyId?: string | null;
  startAt: Date;
  lastName: string;
  firstName: string;
  phone: string;
  email?: string | null;
  reason?: string | null;
  channel: "ONLINE" | "MANUAL";
  consent: boolean;
  patientId?: string | null;
  serviceId?: string | null;
  /** PENDING si la clinique confirme manuellement les demandes en ligne */
  status?: "PENDING" | "CONFIRMED";
  createdById?: string | null;
  /** Création manuelle hors des plages horaires (secrétariat) */
  ignoreSchedule?: boolean;
};

/**
 * Réservation avec verrouillage à la validation (CDC §4.1) :
 *  - revérification du créneau dans une transaction sérialisée ;
 *  - contrainte d'unicité slotKey en base : la seconde réservation concurrente échoue.
 */
export async function bookAppointment(input: BookingInput) {
  const doctor = await db.doctor.findUnique({ where: { id: input.doctorId } });
  if (!doctor || !doctor.active) throw new Error("Médecin introuvable.");
  const startAt = input.startAt;
  const endAt = addMinutes(startAt, doctor.consultDuration);

  if (!input.ignoreSchedule) {
    const avail = await getDoctorAvailability(doctor.id, startOfDay(startAt), 1);
    const hm = startAt.toISOString().slice(11, 16);
    if (!avail || !avail.days[ymd(startAt)]?.includes(hm)) throw new SlotTakenError();
  }

  const patientId = input.patientId ?? (await findOrCreatePatient(input)).id;

  try {
    return await withRetry(() => db.$transaction(
      async (tx) => {
        const conflict = await tx.appointment.findFirst({
          where: { doctorId: doctor.id, status: { in: ACTIVE_STATUSES }, startAt: { lt: endAt }, endAt: { gt: startAt } },
          select: { id: true },
        });
        if (conflict) throw new SlotTakenError();
        return tx.appointment.create({
          data: {
            doctorId: doctor.id,
            specialtyId: input.specialtyId || null,
            startAt,
            endAt,
            lastName: input.lastName,
            firstName: input.firstName,
            phone: input.phone,
            email: input.email || null,
            reason: input.reason || null,
            channel: input.channel,
            consent: input.consent,
            createdById: input.createdById ?? null,
            patientId,
            serviceId: input.serviceId || null,
            status: input.status ?? "CONFIRMED",
            cancelToken: newCancelToken(),
            slotKey: slotKey(doctor.id, startAt),
          },
          include: { doctor: true, specialty: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000 }
    ));
  } catch (e) {
    if (e instanceof SlotTakenError) throw e;
    if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || TRANSIENT.includes(e.code))) throw new SlotTakenError();
    throw e;
  }
}

/** Patient existant (même téléphone et même nom) ou nouvelle fiche. */
export async function findOrCreatePatient(p: { lastName: string; firstName: string; phone: string; email?: string | null }) {
  const found = await db.patient.findFirst({
    where: { phone: p.phone, lastName: { equals: p.lastName, mode: "insensitive" }, firstName: { equals: p.firstName, mode: "insensitive" } },
  });
  if (found) {
    if (p.email && !found.email) await db.patient.update({ where: { id: found.id }, data: { email: p.email } });
    return found;
  }
  return createPatient({ lastName: p.lastName, firstName: p.firstName, phone: p.phone, email: p.email ?? null });
}

/** Crée une fiche patient avec un identifiant lisible P-000001 (relance si collision). */
export async function createPatient(data: Omit<Prisma.PatientCreateInput, "code">) {
  for (let i = 0; i < 5; i++) {
    const last = await db.patient.findFirst({ orderBy: { code: "desc" }, select: { code: true } });
    const n = (Number(last?.code.slice(2)) || 0) + 1 + i;
    try {
      return await db.patient.create({ data: { ...data, code: `P-${String(n).padStart(6, "0")}` } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  throw new Error("Impossible de créer la fiche patient, réessayez.");
}

/** Report : déplace un RDV existant vers un nouveau créneau (et éventuellement un autre médecin), avec les mêmes garanties. */
export async function rescheduleAppointment(id: string, newStart: Date, opts: { ignoreSchedule?: boolean; doctorId?: string } = {}) {
  const appt = await db.appointment.findUnique({ where: { id }, include: { doctor: true } });
  if (!appt) throw new Error("Rendez-vous introuvable.");
  const doctor = opts.doctorId && opts.doctorId !== appt.doctorId ? await db.doctor.findUnique({ where: { id: opts.doctorId } }) : appt.doctor;
  if (!doctor || !doctor.active) throw new Error("Médecin introuvable.");
  const endAt = addMinutes(newStart, doctor.consultDuration);
  if (!opts.ignoreSchedule) {
    const avail = await getDoctorAvailability(doctor.id, startOfDay(newStart), 1);
    const hm = newStart.toISOString().slice(11, 16);
    if (!avail || !avail.days[ymd(newStart)]?.includes(hm)) throw new SlotTakenError();
  }
  try {
    return await withRetry(() => db.$transaction(
      async (tx) => {
        const conflict = await tx.appointment.findFirst({
          where: {
            id: { not: id },
            doctorId: doctor.id,
            status: { in: ACTIVE_STATUSES },
            startAt: { lt: endAt },
            endAt: { gt: newStart },
          },
          select: { id: true },
        });
        if (conflict) throw new SlotTakenError();
        return tx.appointment.update({
          where: { id },
          data: {
            doctorId: doctor.id,
            startAt: newStart,
            endAt,
            slotKey: slotKey(doctor.id, newStart),
            status: appt.status === "PENDING" ? "PENDING" : "CONFIRMED",
            reminderSentAt: null,
          },
          include: { doctor: true, specialty: true },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10_000 }
    ));
  } catch (e) {
    if (e instanceof SlotTakenError) throw e;
    if (e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2002" || TRANSIENT.includes(e.code))) throw new SlotTakenError();
    throw e;
  }
}

export async function setAppointmentStatus(id: string, status: string, extra: { cancelReason?: string | null } = {}) {
  const appt = await db.appointment.findUnique({ where: { id } });
  if (!appt) throw new Error("Rendez-vous introuvable.");
  try {
    return await db.appointment.update({
      where: { id },
      data: {
        status,
        slotKey: CLOSED_STATUSES.includes(status) ? null : slotKey(appt.doctorId, appt.startAt),
        ...(status === "ARRIVED" ? { arrivedAt: new Date() } : {}),
        ...(CLOSED_STATUSES.includes(status) ? { cancelReason: extra.cancelReason || null } : {}),
      },
      include: { doctor: true, specialty: true },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new SlotTakenError();
    throw e;
  }
}

/** Annulation / report patient possible jusqu'à N heures avant (paramétrable, défaut 2 h). */
export async function canModify(startAt: Date) {
  const s = await getSettings();
  return startAt.getTime() - Date.now() >= Number(s.cancelDelayHours) * 3600_000;
}

/**
 * Re-vérification côté serveur avant de confirmer une demande : le créneau ne doit pas avoir été
 * bloqué (pause, congé, fermeture) ni chevauché par un autre rendez-vous depuis la demande.
 */
export async function isSlotStillFree(appt: { id: string; doctorId: string; startAt: Date; endAt: Date }) {
  const [block, clash] = await Promise.all([
    db.unavailability.findFirst({ where: { OR: [{ doctorId: appt.doctorId }, { doctorId: null }], startAt: { lt: appt.endAt }, endAt: { gt: appt.startAt } } }),
    db.appointment.findFirst({ where: { id: { not: appt.id }, doctorId: appt.doctorId, status: { in: ACTIVE_STATUSES }, startAt: { lt: appt.endAt }, endAt: { gt: appt.startAt } } }),
  ]);
  if (block) return { free: false as const, reason: "Ce créneau a été bloqué depuis la demande (pause, congé ou fermeture)." };
  if (clash) return { free: false as const, reason: "Un autre rendez-vous occupe déjà ce créneau." };
  return { free: true as const };
}
