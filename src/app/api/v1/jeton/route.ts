import { json } from "@/lib/api";
import { issueFormToken } from "@/lib/antibot";

export const dynamic = "force-dynamic";

/** GET /api/v1/jeton : jeton anti-robot à renvoyer dans « formToken » (valable de 3 s à 2 h). */
export async function GET() {
  return json({ data: { formToken: issueFormToken() } });
}
