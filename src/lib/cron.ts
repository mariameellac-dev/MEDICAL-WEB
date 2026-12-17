import "server-only";
import { randomBytes, timingSafeEqual } from "crypto";
import { db } from "./db";
import { notifyPatient } from "./notify";
import { getSettings } from "./settings";
import { addDays, startOfDay } from "./time";

export function checkCronAuth(req: Request) {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Rappel de la veille (CDC §4.4) : tous les RDV confirmés du lendemain, une seule fois chacun. */
export async function sendReminders() {
  const tomorrow = addDays(startOfDay(new Date()), 1);
  if ((await getSettings()).notifyReminder === "false") return { date: tomorrow.toISOString().slice(0, 10), total: 0, sent: 0, disabled: true };
  const appts = await db.appointment.findMany({
    where: { status: "CONFIRMED", reminderSentAt: null, startAt: { gte: tomorrow, lt: addDays(tomorrow, 1) } },
    include: { doctor: true, specialty: true },
  });
  let sent = 0;
  for (const a of appts) {
    // Marquage avant envoi : pas de double rappel si la tâche est relancée
    const claimed = await db.appointment.updateMany({ where: { id: a.id, reminderSentAt: null }, data: { reminderSentAt: new Date() } });
    if (claimed.count === 0) continue;
    await notifyPatient("REMINDER", a);
    sent++;
  }
  return { date: tomorrow.toISOString().slice(0, 10), total: appts.length, sent };
}

/** Anonymisation des rendez-vous passés et purge des données anciennes (CDC §6). */
export async function purgeOldData() {
  const s = await getSettings();
  const months = Math.max(1, Number(s.purgeMonths) || 12);
  const limit = new Date();
  limit.setUTCMonth(limit.getUTCMonth() - months);

  const old = await db.appointment.findMany({ where: { startAt: { lt: limit }, anonymizedAt: null }, select: { id: true } });
  for (const { id } of old) {
    await db.appointment.update({
      where: { id },
      data: {
        lastName: "ANONYME",
        firstName: "-",
        phone: "",
        email: null,
        reason: null,
        cancelToken: `anon_${randomBytes(18).toString("base64url")}`,
        slotKey: null,
        anonymizedAt: new Date(),
      },
    });
  }
  const messages = await db.contactMessage.deleteMany({ where: { createdAt: { lt: limit } } });
  const attempts = await db.loginAttempt.deleteMany({ where: { createdAt: { lt: addDays(new Date(), -30) } } });
  return { anonymized: old.length, messagesDeleted: messages.count, loginAttemptsDeleted: attempts.count, before: limit.toISOString() };
}
