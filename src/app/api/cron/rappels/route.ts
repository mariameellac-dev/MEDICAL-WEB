import { NextResponse } from "next/server";
import { checkCronAuth, sendReminders } from "@/lib/cron";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** À appeler chaque jour à 18 h (Africa/Abidjan = UTC) : rappel des rendez-vous du lendemain. */
async function handle(req: Request) {
  if (!checkCronAuth(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const result = await sendReminders();
  await audit(null, "CRON", "Reminder", null, `Rappels ${result.date} : ${result.sent}/${result.total}`);
  return NextResponse.json(result);
}

export const GET = handle;
export const POST = handle;
