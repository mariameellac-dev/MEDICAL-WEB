import "server-only";
import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { getSettings } from "./settings";
import { addDays, addMinutes, hmToMinutes, startOfDay, ymd } from "./time";

export const ACTIVE_STATUSES = ["CONFIRMED", "HONORED", "NO_SHOW"];
/** Délai minimal entre maintenant et un créneau réservable en ligne. */
const MIN_LEAD_MIN = 60;

type Interval = { startAt: Date; endAt: Date };
const overlaps = (a: Interval, b: Interval) => a.startAt < b.endAt && b.startAt < a.endAt;

export function slotKey(doctorId: string, startAt: Date) {
  return `${doctorId}|${startAt.toISOString()}`;
}

export function newCancelToken() {
  return randomBytes(24).toString("base64url");
}

/** Créneaux libres d'un médecin, par jour (AAAA-MM-JJ → ["08:00", …]) sur [from, from+days[. */
export async function getDoctorAvailability(doctorId: string, from: Date, days: number) {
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
  const earliest = addMinutes(new Date(), MIN_LEAD_MIN);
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
            status: "CONFIRMED",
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

/** Report : déplace un RDV existant vers un nouveau créneau, avec les mêmes garanties. */
export async function rescheduleAppointment(id: string, newStart: Date, opts: { ignoreSchedule?: boolean } = {}) {
  const appt = await db.appointment.findUnique({ where: { id }, include: { doctor: true } });
  if (!appt) throw new Error("Rendez-vous introuvable.");
  const endAt = addMinutes(newStart, appt.doctor.consultDuration);
  if (!opts.ignoreSchedule) {
    const avail = await getDoctorAvailability(appt.doctorId, startOfDay(newStart), 1);
    const hm = newStart.toISOString().slice(11, 16);
    if (!avail || !avail.days[ymd(newStart)]?.includes(hm)) throw new SlotTakenError();
  }
  try {
    return await withRetry(() => db.$transaction(
      async (tx) => {
        const conflict = await tx.appointment.findFirst({
          where: {
            id: { not: id },
            doctorId: appt.doctorId,
            status: { in: ACTIVE_STATUSES },
            startAt: { lt: endAt },
            endAt: { gt: newStart },
          },
          select: { id: true },
        });
        if (conflict) throw new SlotTakenError();
        return tx.appointment.update({
          where: { id },
          data: { startAt: newStart, endAt, slotKey: slotKey(appt.doctorId, newStart), status: "CONFIRMED", reminderSentAt: null },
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

export async function setAppointmentStatus(id: string, status: string) {
  const appt = await db.appointment.findUnique({ where: { id } });
  if (!appt) throw new Error("Rendez-vous introuvable.");
  try {
    return await db.appointment.update({
      where: { id },
      data: { status, slotKey: status === "CANCELLED" ? null : slotKey(appt.doctorId, appt.startAt) },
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
