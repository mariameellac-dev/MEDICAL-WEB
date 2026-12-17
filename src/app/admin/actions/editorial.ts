"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { checkPerm } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { saveImage } from "@/lib/upload";
import type { ActionState } from "./types";

const g = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function done(msg: string): ActionState {
  revalidatePath("/", "layout");
  return { ok: msg };
}

// ================================================================ Actualités
export async function saveArticleAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const id = g(f, "id");
  const title = g(f, "title");
  if (title.length < 3) return { error: "Le titre est obligatoire (3 caractères minimum)." };
  let image: string | null = null;
  try {
    image = await saveImage(f.get("image") as File | null, 1400);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const date = g(f, "publishedAt");
  const published = g(f, "status") === "PUBLISHED";
  const data = {
    title,
    slug: slugify(g(f, "slug") || title) || `article-${Date.now()}`,
    excerpt: g(f, "excerpt"),
    content: g(f, "content"),
    category: g(f, "category") || "Conseils santé",
    author: g(f, "author"),
    published,
    publishedAt: /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T08:00:00.000Z`) : new Date(),
    metaTitle: g(f, "metaTitle") || null,
    metaDescription: g(f, "metaDescription") || null,
    ...(image ? { image } : {}),
    ...(f.get("removeImage") === "on" && !image ? { image: null } : {}),
  };
  let savedId = id;
  try {
    const a = id ? await db.article.update({ where: { id }, data }) : await db.article.create({ data });
    savedId = a.id;
    await audit(user.id, id ? "UPDATE" : "CREATE", "Article", a.id, `${title}${published ? "" : " (brouillon)"}`);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { error: "Cette adresse (URL) est déjà utilisée par un autre article." };
    return { error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/articles/${savedId}`);
  return { ok: published ? "Article enregistré et publié." : "Brouillon enregistré." };
}

export async function setArticlePublishedAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const id = g(f, "id");
  const published = f.get("published") === "1";
  const a = await db.article.update({ where: { id }, data: { published } });
  await audit(user.id, "STATUS", "Article", id, `${a.title} : ${published ? "publié" : "dépublié"}`);
  return done(published ? "Article publié." : "Article retiré du site (brouillon).");
}

export async function deleteArticleAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const id = g(f, "id");
  const a = await db.article.delete({ where: { id } });
  await audit(user.id, "DELETE", "Article", id, a.title);
  revalidatePath("/", "layout");
  if (f.get("back") === "1") redirect("/admin/articles");
  return { ok: "Article supprimé." };
}

// ================================================================ Avis patients (modération, jamais de publication automatique)
export async function addReviewAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const author = g(f, "author");
  const text = g(f, "text");
  const rating = Math.min(5, Math.max(1, Number(g(f, "rating")) || 5));
  if (author.length < 2 || text.length < 5) return { error: "Auteur et texte de l'avis obligatoires." };
  const r = await db.review.create({ data: { author, text, rating, status: "PENDING", visible: false } });
  await audit(user.id, "CREATE", "Review", r.id, "Saisi par le secrétariat");
  return done("Avis enregistré : il est en attente de validation.");
}

/** valider (publie) · refuser (retire) · publier / dépublier un avis validé. */
export async function moderateReviewAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const id = g(f, "id");
  const op = g(f, "op");
  const r = await db.review.findUnique({ where: { id } });
  if (!r) return { error: "Avis introuvable." };
  let data: { status?: string; visible?: boolean };
  let msg: string;
  switch (op) {
    case "approve": data = { status: "APPROVED", visible: true }; msg = "Avis validé et publié."; break;
    case "approve_hidden": data = { status: "APPROVED", visible: false }; msg = "Avis validé (non publié)."; break;
    case "reject": data = { status: "REJECTED", visible: false }; msg = "Avis refusé."; break;
    case "publish":
      if (r.status !== "APPROVED") return { error: "Validez l'avis avant de le publier." };
      data = { visible: true }; msg = "Avis publié."; break;
    case "unpublish": data = { visible: false }; msg = "Avis retiré du site."; break;
    case "pending": data = { status: "PENDING", visible: false }; msg = "Avis remis en attente."; break;
    default: return { error: "Action inconnue." };
  }
  await db.review.update({ where: { id }, data });
  await audit(user.id, "STATUS", "Review", id, msg);
  return done(msg);
}

export async function deleteReviewAction(_prev: ActionState, f: FormData): Promise<ActionState> {
  const { ok, user, error } = await checkPerm("content");
  if (!ok) return { error };
  const id = g(f, "id");
  await db.review.delete({ where: { id } });
  await audit(user.id, "DELETE", "Review", id);
  return done("Avis supprimé.");
}
