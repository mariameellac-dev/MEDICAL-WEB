"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { checkPerm } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { sendPlainEmail } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { MESSAGE_STATUS } from "@/lib/labels";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/admin", "layout");

export async function setMessageStatusAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("messages");
  if (!ok) return { error };
  const status = g(f, "status");
  if (!(status in MESSAGE_STATUS)) return { error: "Statut invalide." };
  await db.contactMessage.update({ where: { id: g(f, "id") }, data: { status, handled: status === "DONE" || status === "ARCHIVED" } });
  await audit(user.id, "STATUS", "ContactMessage", g(f, "id"), MESSAGE_STATUS[status].label);
  refresh();
  return { ok: `Message : ${MESSAGE_STATUS[status].label.toLowerCase()}.` };
}

export async function saveMessageNoteAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("messages");
  if (!ok) return { error };
  const id = g(f, "id");
  const m = await db.contactMessage.findUnique({ where: { id } });
  if (!m) return { error: "Message introuvable." };
  await db.contactMessage.update({ where: { id }, data: { note: g(f, "note").slice(0, 2000), status: m.status === "NEW" ? "IN_PROGRESS" : m.status } });
  await audit(user.id, "UPDATE", "ContactMessage", id, "Note interne");
  refresh();
  return { ok: "Note interne enregistrée." };
}

/** Réponse par email (si l'expéditeur a laissé une adresse et que l'envoi d'emails est configuré). */
export async function replyMessageAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("messages");
  if (!ok) return { error };
  const m = await db.contactMessage.findUnique({ where: { id: g(f, "id") } });
  if (!m) return { error: "Message introuvable." };
  if (!m.email) return { error: "Pas d'email : répondez par téléphone ou WhatsApp." };
  const body = g(f, "reply");
  if (body.length < 5) return { error: "Écrivez votre réponse." };
  const s = await getSettings();
  const r = await sendPlainEmail(m.email, `Re : ${m.subject || "Votre message"} – ${s.shortName}`, `${body}\n\n—\n${s.clinicName}\n${s.address}\nTél. : ${s.phone}\n\nVotre message :\n> ${m.message.replace(/\n/g, "\n> ")}`);
  if (r.status === "FAILED") return { error: `Échec de l'envoi : ${r.error ?? "erreur inconnue"}` };
  if (r.status === "SIMULATED") return { error: "L'envoi d'emails n'est pas encore configuré (SMTP). Utilisez « Ouvrir dans ma messagerie »." };
  await db.contactMessage.update({ where: { id: m.id }, data: { repliedAt: new Date(), status: "DONE", handled: true } });
  await audit(user.id, "UPDATE", "ContactMessage", m.id, "Réponse envoyée par email");
  refresh();
  return { ok: "Réponse envoyée et message marqué traité." };
}

export async function deleteMessageAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("messages");
  if (!ok) return { error };
  await db.contactMessage.delete({ where: { id: g(f, "id") } }).catch(() => null);
  await audit(user.id, "DELETE", "ContactMessage", g(f, "id"));
  refresh();
  return { ok: "Message supprimé." };
}
