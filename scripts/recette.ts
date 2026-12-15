/**
 * Recette automatisée des scénarios du CDC §9 sur une base de test isolée.
 * Lancer : npm run recette
 */
import assert from "node:assert/strict";
import { db } from "@/lib/db";
import { bookAppointment, getDoctorAvailability, rescheduleAppointment, setAppointmentStatus, SlotTakenError } from "@/lib/slots";
import { purgeOldData, sendReminders } from "@/lib/cron";
import { normalizeCiPhone } from "@/lib/phone";
import { addDays, startOfDay, ymd } from "@/lib/time";

const results: [string, boolean, string?][] = [];
async function scenario(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push([name, true]);
  } catch (e) {
    results.push([name, false, (e as Error).message]);
  }
}

const patient = { lastName: "TEST", firstName: "Recette", phone: "+2250758308781", email: null, reason: null, consent: true } as const;

async function firstFreeSlot(doctorId: string) {
  const a = await getDoctorAvailability(doctorId, startOfDay(new Date()), 30);
  const day = Object.keys(a!.days).find((k) => a!.days[k].length >= 3)!;
  return { day, slots: a!.days[day] };
}

async function main() {
  await db.appointment.deleteMany({ where: { lastName: "TEST" } });
  const doctor = await db.doctor.findFirstOrThrow({ where: { slug: "pediatre" } });

  await scenario("Téléphone : format +225 normalisé", async () => {
    assert.equal(normalizeCiPhone("07 58 30 87 81"), "+2250758308781");
    assert.equal(normalizeCiPhone("+225 0758308781"), "+2250758308781");
    assert.equal(normalizeCiPhone("12345"), null);
  });

  await scenario("Réservation en ligne sur un créneau libre", async () => {
    const { day, slots } = await firstFreeSlot(doctor.id);
    const a = await bookAppointment({ ...patient, doctorId: doctor.id, startAt: new Date(`${day}T${slots[0]}:00Z`), channel: "ONLINE" });
    assert.equal(a.status, "CONFIRMED");
    assert.ok(a.cancelToken.length >= 30, "jeton d'annulation unique");
    const after = await getDoctorAvailability(doctor.id, new Date(`${day}T00:00:00Z`), 1);
    assert.ok(!after!.days[day].includes(slots[0]), "le créneau n'est plus proposé");
  });

  await scenario("Double réservation bloquée (10 demandes simultanées)", async () => {
    const { day, slots } = await firstFreeSlot(doctor.id);
    const startAt = new Date(`${day}T${slots[1]}:00Z`);
    const tries = await Promise.allSettled(
      Array.from({ length: 10 }, () => bookAppointment({ ...patient, doctorId: doctor.id, startAt, channel: "ONLINE" }))
    );
    const ok = tries.filter((t) => t.status === "fulfilled").length;
    const taken = tries.filter((t) => t.status === "rejected" && t.reason instanceof SlotTakenError).length;
    assert.equal(ok, 1, `une seule réservation acceptée (obtenu ${ok})`);
    assert.equal(taken, 9, "les 9 autres refusées avec un message clair");
  });

  await scenario("Annulation : libère le créneau", async () => {
    const { day, slots } = await firstFreeSlot(doctor.id);
    const startAt = new Date(`${day}T${slots[0]}:00Z`);
    const a = await bookAppointment({ ...patient, doctorId: doctor.id, startAt, channel: "ONLINE" });
    await setAppointmentStatus(a.id, "CANCELLED");
    const again = await bookAppointment({ ...patient, doctorId: doctor.id, startAt, channel: "ONLINE" });
    assert.equal(again.status, "CONFIRMED");
  });

  await scenario("Report vers un créneau libre / refus vers un créneau pris", async () => {
    const { day, slots } = await firstFreeSlot(doctor.id);
    const a = await bookAppointment({ ...patient, doctorId: doctor.id, startAt: new Date(`${day}T${slots[0]}:00Z`), channel: "ONLINE" });
    const b = await bookAppointment({ ...patient, doctorId: doctor.id, startAt: new Date(`${day}T${slots[1]}:00Z`), channel: "ONLINE" });
    await assert.rejects(rescheduleAppointment(a.id, b.startAt), SlotTakenError);
    const moved = await rescheduleAppointment(a.id, new Date(`${day}T${slots[2]}:00Z`));
    assert.equal(moved.startAt.toISOString().slice(11, 16), slots[2]);
  });

  await scenario("Création manuelle par le secrétariat (canal MANUAL)", async () => {
    const { day, slots } = await firstFreeSlot(doctor.id);
    const a = await bookAppointment({ ...patient, doctorId: doctor.id, startAt: new Date(`${day}T${slots[0]}:00Z`), channel: "MANUAL" });
    assert.equal(a.channel, "MANUAL");
  });

  await scenario("Blocage de créneau : jour retiré des disponibilités", async () => {
    const { day } = await firstFreeSlot(doctor.id);
    const u = await db.unavailability.create({
      data: { doctorId: doctor.id, startAt: new Date(`${day}T00:00:00Z`), endAt: new Date(`${day}T23:59:59Z`), reason: "Recette" },
    });
    const a = await getDoctorAvailability(doctor.id, new Date(`${day}T00:00:00Z`), 1);
    await db.unavailability.delete({ where: { id: u.id } });
    assert.equal(a!.days[day].length, 0);
  });

  await scenario("Rappel de la veille : envoyé une seule fois", async () => {
    const tomorrow = addDays(startOfDay(new Date()), 1);
    const gen = await db.doctor.findFirstOrThrow({ where: { slug: "medecin-generaliste" } });
    const a = await bookAppointment({ ...patient, doctorId: gen.id, startAt: new Date(`${ymd(tomorrow)}T15:00:00Z`), channel: "ONLINE", ignoreSchedule: true });
    const r1 = await sendReminders();
    const r2 = await sendReminders();
    const fresh = await db.appointment.findUniqueOrThrow({ where: { id: a.id } });
    assert.ok(fresh.reminderSentAt, "rappel marqué");
    assert.ok(r1.sent >= 1 && r2.sent === 0, "pas de doublon");
    const n = await db.notification.count({ where: { appointmentId: a.id, type: "REMINDER" } });
    assert.ok(n >= 1, "envoi journalisé");
  });

  await scenario("Purge : anonymisation après le délai paramétré", async () => {
    const old = await db.appointment.create({
      data: {
        ...patient,
        doctorId: doctor.id,
        startAt: new Date("2024-01-10T09:00:00Z"),
        endAt: new Date("2024-01-10T09:20:00Z"),
        status: "HONORED",
        cancelToken: `recette_${Date.now()}`,
      },
    });
    await purgeOldData();
    const a = await db.appointment.findUniqueOrThrow({ where: { id: old.id } });
    assert.equal(a.lastName, "ANONYME");
    assert.equal(a.phone, "");
    assert.ok(a.anonymizedAt);
    await db.appointment.delete({ where: { id: old.id } });
  });

  await db.notification.deleteMany({ where: { appointment: { lastName: "TEST" } } });
  await db.appointment.deleteMany({ where: { lastName: "TEST" } });

  console.log("\nRecette – Société Médicale de Songon\n");
  for (const [name, ok, err] of results) console.log(`${ok ? "✔" : "✘"} ${name}${err ? `\n    → ${err}` : ""}`);
  const failed = results.filter((r) => !r[1]).length;
  console.log(`\n${results.length - failed}/${results.length} scénarios validés`);
  await db.$disconnect();
  process.exit(failed ? 1 : 0);
}

main();
