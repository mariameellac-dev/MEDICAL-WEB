import { NextResponse } from "next/server";
import { checkCronAuth, purgeOldData } from "@/lib/cron";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** À appeler chaque nuit : anonymisation des rendez-vous passés depuis plus de N mois (12 par défaut). */
async function handle(req: Request) {
  if (!checkCronAuth(req)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const result = await purgeOldData();
  await audit(null, "CRON", "Purge", null, `Anonymisés : ${result.anonymized}, messages supprimés : ${result.messagesDeleted}`);
  return NextResponse.json(result);
}

export const GET = handle;
export const POST = handle;
