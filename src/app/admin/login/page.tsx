import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Connexion – Administration", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/admin");
  return (
    <main className="admin-ui hero-blob flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/images/logo.png" alt="" width={80} height={80} priority />
          <h1 className="mt-3 text-xl">Connexion</h1>
          <p className="text-sm text-muted">Accès réservé au personnel de la clinique</p>
        </div>
        <LoginForm space="admin" />
      </div>
    </main>
  );
}
