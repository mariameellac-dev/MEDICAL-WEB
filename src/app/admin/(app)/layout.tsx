import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { logoutAction } from "../actions/auth";

export const metadata: Metadata = { title: "Espace clinique", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-dvh bg-[#f7f6fb] lg:flex">
      <AdminNav
        isAdmin={user.role === "ADMIN"}
        userName={`${user.name} · ${user.role === "ADMIN" ? "Administrateur" : "Secrétariat"}`}
        logout={
          <form action={logoutAction}>
            <button type="submit" className="w-full rounded-lg px-3 py-2 text-left text-white/75 hover:bg-white/8 hover:text-white">
              Se déconnecter
            </button>
          </form>
        }
      />
      <div className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
    </div>
  );
}
