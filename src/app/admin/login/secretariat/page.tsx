import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { IcCalendarCheck, IcClock, IcUsers } from "@/components/admin/icons";
import { LoginForm } from "../LoginForm";

export const metadata: Metadata = { title: "Connexion – Secrétariat", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Connexion dédiée au secrétariat (comptes au rôle Secrétaire uniquement). */
export default async function SecretaryLoginPage() {
  if (await getCurrentUser()) redirect("/admin");
  return (
    <main className="admin-ui flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 via-white to-royal-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/images/logo.png" alt="" width={72} height={72} priority />
          <span className="mt-3 rounded-full bg-med-600 px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">Espace secrétariat</span>
          <h1 className="mt-2 text-xl">Accueil des patients</h1>
          <p className="text-sm text-muted">Validez les demandes, gérez les rendez-vous et le planning.</p>
        </div>
        <LoginForm space="secretariat" />
        <ul className="mt-5 grid grid-cols-3 gap-2 text-center text-xs text-muted">
          <li className="flex flex-col items-center gap-1"><IcClock size={18} /> Demandes</li>
          <li className="flex flex-col items-center gap-1"><IcCalendarCheck size={18} /> Rendez-vous</li>
          <li className="flex flex-col items-center gap-1"><IcUsers size={18} /> Patients</li>
        </ul>
        <p className="mt-5 text-center text-sm text-muted">
          <Link href="/admin/login" className="font-semibold text-med-700 hover:underline">Connexion administration</Link>
        </p>
      </div>
    </main>
  );
}
