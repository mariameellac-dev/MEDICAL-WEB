import "server-only";
import { createHmac, timingSafeEqual } from "crypto";

/**
 * Anti-robot (CDC §3.1, §5) :
 *  1. champ pot de miel « website » qui doit rester vide ;
 *  2. jeton horodaté signé : le formulaire doit avoir été affiché depuis au moins 3 s et moins de 2 h ;
 *  3. Cloudflare Turnstile si TURNSTILE_SECRET_KEY est défini.
 */
const MIN_MS = 3000;
const MAX_MS = 2 * 3600_000;

function sign(ts: string) {
  return createHmac("sha256", process.env.SESSION_SECRET || "dev").update(`form:${ts}`).digest("hex").slice(0, 32);
}

export function issueFormToken() {
  const ts = Date.now().toString();
  return `${ts}.${sign(ts)}`;
}

export async function checkAntiBot(form: FormData): Promise<string | null> {
  if (String(form.get("website") ?? "").trim() !== "") return "Envoi refusé.";
  const tok = String(form.get("formToken") ?? "");
  const [ts, sig] = tok.split(".");
  if (!ts || !sig) return "Formulaire expiré, rechargez la page.";
  const expected = sign(ts);
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected)))
    return "Formulaire invalide, rechargez la page.";
  const age = Date.now() - Number(ts);
  if (age < MIN_MS) return "Envoi trop rapide, merci de réessayer.";
  if (age > MAX_MS) return "Formulaire expiré, rechargez la page.";

  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (secretKey) {
    const response = String(form.get("cf-turnstile-response") ?? "");
    if (!response) return "Merci de valider la vérification anti-robot.";
    try {
      const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body: new URLSearchParams({ secret: secretKey, response }),
      });
      const j = (await r.json()) as { success?: boolean };
      if (!j.success) return "Vérification anti-robot échouée.";
    } catch {
      return "Vérification anti-robot indisponible, réessayez.";
    }
  }
  return null;
}
