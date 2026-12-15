"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MenuIcon, XIcon } from "@/components/icons";

type Item = { href: string; label: string; adminOnly?: boolean; section?: string };

export const ADMIN_NAV: Item[] = [
  { href: "/admin", label: "Agenda", section: "Secrétariat" },
  { href: "/admin/rendez-vous/nouveau", label: "Nouveau rendez-vous" },
  { href: "/admin/recherche", label: "Rechercher" },
  { href: "/admin/indisponibilites", label: "Blocages de créneaux" },
  { href: "/admin/messages", label: "Messages reçus" },
  { href: "/admin/export", label: "Export CSV" },
  { href: "/admin/medecins", label: "Médecins", adminOnly: true, section: "Contenus" },
  { href: "/admin/specialites", label: "Spécialités", adminOnly: true },
  { href: "/admin/articles", label: "Conseils santé", adminOnly: true },
  { href: "/admin/contenus", label: "Horaires et avis", adminOnly: true },
  { href: "/admin/referencement", label: "Référencement", adminOnly: true },
  { href: "/admin/utilisateurs", label: "Utilisateurs", adminOnly: true, section: "Administration" },
  { href: "/admin/parametres", label: "Paramètres", adminOnly: true },
  { href: "/admin/journal", label: "Journal et envois", adminOnly: true },
];

export function AdminNav({ isAdmin, userName, logout }: { isAdmin: boolean; userName: string; logout: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const items = ADMIN_NAV.filter((i) => isAdmin || !i.adminOnly);
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));

  const list = (
    <nav aria-label="Navigation back-office" className="space-y-0.5">
      {items.map((i) => (
        <div key={i.href}>
          {i.section && <p className="mt-5 mb-1.5 px-3 text-[0.7rem] font-bold tracking-wider text-white/45 uppercase first:mt-0">{i.section}</p>}
          <Link
            href={i.href}
            onClick={() => setOpen(false)}
            aria-current={isActive(i.href) ? "page" : undefined}
            className={`block rounded-lg px-3 py-2 text-sm font-medium ${isActive(i.href) ? "bg-white/12 text-white" : "text-white/75 hover:bg-white/8 hover:text-white"}`}
          >
            {i.label}
          </Link>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="mt-6 border-t border-white/10 pt-4 text-sm">
      <p className="px-3 text-white/60">{userName}</p>
      <div className="mt-2 flex flex-col gap-0.5">
        <Link href="/admin/compte" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-white/75 hover:bg-white/8 hover:text-white">Mon compte</Link>
        <Link href="/" target="_blank" className="rounded-lg px-3 py-2 text-white/75 hover:bg-white/8 hover:text-white">Voir le site</Link>
        {logout}
      </div>
    </div>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between bg-royal-900 px-4 text-white lg:hidden">
        <span className="font-bold">Espace clinique</span>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex size-10 items-center justify-center rounded-lg hover:bg-white/10">
          {open ? <XIcon /> : <MenuIcon />}
          <span className="sr-only">Menu</span>
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 top-14 bottom-0 z-30 overflow-y-auto bg-royal-900 p-4 lg:hidden">
          {list}
          {footer}
        </div>
      )}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto bg-royal-900 p-4 lg:flex">
        <Link href="/admin" className="mb-6 flex items-center gap-2 px-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo.png" alt="" width={36} height={36} className="rounded-full bg-white" />
          <span className="text-sm leading-tight font-bold text-white">Société Médicale<br />de Songon</span>
        </Link>
        <div className="flex-1">{list}</div>
        {footer}
      </aside>
    </>
  );
}
