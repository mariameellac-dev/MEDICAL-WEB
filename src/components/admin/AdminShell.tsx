"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import type { Perm } from "@/lib/permissions";
import { globalSearchAction, markNotificationsSeenAction, type SearchResults } from "@/app/admin/actions/shell";
import { LiveRefresh } from "./LiveRefresh";
import {
  IcArrowRight, IcBell, IcBriefcase, IcCalendarCheck, IcChart, IcDashboard, IcDoctor, IcExternal, IcLayers, IcLog, IcLogout, IcMail,
  IcMenu, IcNews, IcPlanning, IcSearch, IcSeo, IcSettings, IcShield, IcStar, IcUser, IcUsers, IcX,
} from "./icons";

type NavItem = { href: string; label: string; perm: Perm | Perm[]; icon: React.ReactNode; badge?: number };
type NavGroup = { title: string; items: NavItem[]; boxed?: boolean };

export type ShellNotification = { id: string; title: string; text: string; href: string; at: string; unread: boolean; tone: "blue" | "green" | "amber" | "red" };

export function AdminShell({
  user,
  role,
  perms,
  counts,
  notifications,
  clinicName,
  logout,
  children,
}: {
  user: { name: string; email: string; roleLabel: string };
  role: string;
  perms: Perm[];
  counts: { messages: number; reviews: number; pending: number; unread: number };
  notifications: ShellNotification[];
  clinicName: string;
  logout: React.ReactNode;
  children: React.ReactNode;
}) {
  const path = usePathname();
  // Le tiroir mobile se referme de lui-même au changement de page.
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawer = drawerPath === path;
  const setDrawer = (v: boolean) => setDrawerPath(v ? path : null);

  // Secrétariat : menu simple, sans module superflu.
  const secretaryGroups: NavGroup[] = [
    {
      title: "Secrétariat",
      items: [
        { href: "/admin/secretariat", label: "Tableau de bord", perm: "appointments", icon: <IcDashboard />, badge: counts.pending },
        { href: "/admin/rendez-vous", label: "Rendez-vous", perm: "appointments", icon: <IcCalendarCheck /> },
        { href: "/admin/patients", label: "Patients", perm: "patients", icon: <IcUsers /> },
        { href: "/admin/medecins", label: "Médecins", perm: ["doctors", "doctorsView"], icon: <IcDoctor /> },
        { href: "/admin/planning", label: "Planning", perm: "planning", icon: <IcPlanning /> },
        { href: "/admin/notifications", label: "Notifications", perm: "appointments", icon: <IcBell />, badge: counts.unread },
        { href: "/admin/parametres", label: "Paramètres", perm: ["settings", "clinicSettings"], icon: <IcSettings /> },
      ],
    },
  ];

  // Super administrateur / administrateur : ses menus d'abord, puis l'espace secrétariat dans un bloc séparé.
  const groups: NavGroup[] = role === "SECRETARY" ? secretaryGroups : [
    {
      title: "Administration",
      items: [
        { href: "/admin", label: "Tableau de bord", perm: "dashboard", icon: <IcDashboard /> },
        { href: "/admin/rapports", label: "Rapports et statistiques", perm: "reports", icon: <IcChart /> },
        { href: "/admin/utilisateurs", label: "Utilisateurs et rôles", perm: "users", icon: <IcShield /> },
        { href: "/admin/parametres", label: "Paramètres", perm: ["settings", "clinicSettings"], icon: <IcSettings /> },
        { href: "/admin/journal", label: "Journal d'activité", perm: "logs", icon: <IcLog /> },
      ],
    },
    {
      title: "Clinique",
      items: [
        { href: "/admin/medecins", label: "Médecins", perm: ["doctors", "doctorsView"], icon: <IcDoctor /> },
        { href: "/admin/specialites", label: "Spécialités", perm: "specialties", icon: <IcLayers /> },
        { href: "/admin/services", label: "Services et consultations", perm: "services", icon: <IcBriefcase /> },
      ],
    },
    {
      title: "Site public",
      items: [
        { href: "/admin/articles", label: "Actualités", perm: "content", icon: <IcNews /> },
        { href: "/admin/avis", label: "Avis patients", perm: "content", icon: <IcStar />, badge: counts.reviews },
        { href: "/admin/referencement", label: "Référencement", perm: "content", icon: <IcSeo /> },
      ],
    },
    {
      title: "Rendez-vous et patients",
      items: [
        { href: "/admin/rendez-vous", label: "Rendez-vous", perm: "appointments", icon: <IcCalendarCheck />, badge: counts.pending },
        { href: "/admin/patients", label: "Patients", perm: "patients", icon: <IcUsers /> },
        { href: "/admin/planning", label: "Planning", perm: "planning", icon: <IcPlanning /> },
        { href: "/admin/notifications", label: "Notifications", perm: "appointments", icon: <IcBell />, badge: counts.unread },
        { href: "/admin/messages", label: "Messages et demandes", perm: "messages", icon: <IcMail />, badge: counts.messages },
        { href: "/admin/satisfaction", label: "Satisfaction patients", perm: "messages", icon: <IcStar /> },
      ],
    },
  ];
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`));
  // Menu cliqué mis en évidence immédiatement, avant même que la page soit chargée.
  const [picked, setPicked] = useState<{ href: string; from: string } | null>(null);
  const pending = picked && picked.from === path ? picked.href : null;
  const shown = (href: string) => (pending ? pending === href : isActive(href));

  const nav = (
    <nav aria-label="Menu du back-office" className="space-y-5">
      {groups.map((g) => {
        const items = g.items.filter((i) => (Array.isArray(i.perm) ? i.perm : [i.perm]).some((p) => perms.includes(p)));
        if (!items.length) return null;
        return (
          <div key={g.title} className={g.boxed ? "-mx-1 rounded-xl border border-med-100 bg-med-50/40 px-1 py-2" : ""}>
            <p className={`mb-1.5 px-3 text-[0.68rem] font-bold tracking-wider uppercase ${g.boxed ? "text-med-700" : "text-muted/80"}`}>{g.title}</p>
            <ul className="space-y-0.5">
              {items.map((i) => {
                const on = shown(i.href);
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={() => { setPicked({ href: i.href, from: path }); setDrawer(false); }}
                      aria-current={isActive(i.href) ? "page" : undefined}
                      className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-[0.93rem] font-medium transition-colors duration-100 select-none active:scale-[0.98] ${
                        on ? "bg-med-600 text-white shadow-sm" : "text-ink/80 hover:bg-med-50 hover:text-med-700"
                      }`}
                    >
                      <span className={on ? "text-white" : "text-muted"}>{i.icon}</span>
                      <span className="min-w-0 flex-1 truncate">{i.label}</span>
                      <NavPending />
                      {!!i.badge && <span className={`rounded-full px-1.5 py-0.5 text-[0.68rem] font-bold tabular-nums ${on ? "bg-white text-med-700" : "bg-mint-500 text-white"}`}>{i.badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  // Bouton « Déconnexion » en bas du menu (formulaire serveur fourni par la mise en page).
  const sideLogout = (
    <div className="[&_button]:flex [&_button]:w-full [&_button]:items-center [&_button]:gap-3 [&_button]:rounded-lg [&_button]:px-3 [&_button]:py-2 [&_button]:text-sm [&_button]:font-medium [&_button]:text-red-700 [&_button:hover]:bg-red-50">
      {logout}
    </div>
  );

  const brand = (
    <Link href="/admin" className="flex items-center gap-2.5 px-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/images/logo.png" alt="" width={38} height={38} className="size-[38px] rounded-full ring-1 ring-line" />
      <span className="min-w-0 text-sm leading-tight font-bold text-ink">
        {clinicName}
        <span className="block text-xs font-medium text-muted">Back-office</span>
      </span>
    </Link>
  );

  return (
    <div className="admin-ui min-h-dvh bg-[#faf6fa] text-ink lg:flex">
      {/* Barre latérale fixe (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-white lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-line px-3">{brand}</div>
        <div className="flex-1 overflow-y-auto px-3 py-5">{nav}</div>
        <div className="border-t border-line p-3">
          {role === "SECRETARY" ? sideLogout : (
            <Link href="/" target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-gray-50 hover:text-ink">
              <IcExternal /> Voir le site public
            </Link>
          )}
        </div>
      </aside>

      {/* Tiroir (mobile / tablette) */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Fermer le menu" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-3">
              {brand}
              <button type="button" onClick={() => setDrawer(false)} aria-label="Fermer" className="flex size-9 items-center justify-center rounded-lg hover:bg-gray-50"><IcX /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-5">{nav}</div>
            {role === "SECRETARY" && <div className="border-t border-line p-3">{sideLogout}</div>}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* En-tête */}
        <header className="no-print sticky top-0 z-40 flex h-16 items-center gap-2 border-b border-line bg-white/95 px-3 backdrop-blur sm:gap-3 sm:px-5">
          <button type="button" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu" className="flex size-10 items-center justify-center rounded-lg hover:bg-gray-50 lg:hidden">
            <IcMenu />
          </button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <span className="hidden items-center gap-1.5 rounded-full bg-mint-50 px-2.5 py-1 text-xs font-semibold text-mint-700 md:flex" title="Les nouvelles demandes et modifications s'affichent automatiquement">
              <span className="size-2 rounded-full bg-mint-500 motion-safe:animate-pulse" aria-hidden="true" /> En direct
            </span>
            <Bell items={notifications} />
            <UserMenu user={user} logout={logout} />
          </div>
        </header>
        <main id="contenu" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        <LiveRefresh />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Recherche globale
function GlobalSearch() {
  const [q, setQ] = useState("");
  const [hit, setHit] = useState<{ q: string; r: SearchResults } | null>(null);
  const res = q.trim().length >= 2 && hit?.q === q ? hit.r : null;
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => start(async () => setHit({ q, r: await globalSearchAction(q) })), 250);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const first = res && [...res.patients, ...res.appointments, ...res.doctors][0];
  const total = res ? res.patients.length + res.appointments.length + res.doctors.length : 0;

  return (
    <div ref={box} className="relative min-w-0 flex-1 sm:max-w-md">
      <label htmlFor="global-search" className="sr-only">Recherche globale</label>
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"><IcSearch size={17} /></span>
      <input
        id="global-search"
        type="search"
        autoComplete="off"
        placeholder="Rechercher un patient, un téléphone, un médecin…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Enter" && first) {
            router.push(first.href);
            setOpen(false);
          }
        }}
        className="input min-h-10 rounded-lg bg-gray-50 py-2 pr-3 pl-9 text-sm"
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 max-h-[70vh] overflow-y-auto rounded-xl border border-line bg-white p-2 shadow-xl">
          {pending && !res && <p className="px-3 py-2 text-sm text-muted">Recherche…</p>}
          {res && total === 0 && <p className="px-3 py-2 text-sm text-muted">Aucun résultat pour « {q} ».</p>}
          {res && (
            <>
              <Group title="Patients" items={res.patients} onPick={() => setOpen(false)} />
              <Group title="Rendez-vous" items={res.appointments} onPick={() => setOpen(false)} />
              <Group title="Médecins" items={res.doctors} onPick={() => setOpen(false)} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Group({ title, items, onPick }: { title: string; items: SearchResults["patients"]; onPick: () => void }) {
  if (!items.length) return null;
  return (
    <div className="mb-1">
      <p className="px-3 pt-1.5 pb-1 text-[0.68rem] font-bold tracking-wider text-muted uppercase">{title}</p>
      {items.map((i) => (
        <Link key={i.href} href={i.href} onClick={onPick} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm hover:bg-med-50">
          <span className="min-w-0">
            <span className="block truncate font-semibold text-ink">{i.title}</span>
            <span className="block truncate text-xs text-muted">{i.sub}</span>
          </span>
          <IcArrowRight size={15} className="shrink-0 text-muted" />
        </Link>
      ))}
    </div>
  );
}

/** Petit indicateur de chargement sur le menu cliqué. */
function NavPending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="size-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent" /> : null;
}

// ------------------------------------------------------------------ Notifications
function Bell({ items }: { items: ShellNotification[] }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const unread = seen ? 0 : items.filter((i) => i.unread).length;
  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const tone = { blue: "bg-med-500", green: "bg-mint-500", amber: "bg-amber-500", red: "bg-red-500" };
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Notifications${unread ? ` (${unread} non lues)` : ""}`}
        className="relative flex size-10 items-center justify-center rounded-lg text-ink/80 hover:bg-gray-50"
      >
        <IcBell />
        {unread > 0 && <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[0.62rem] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-16 z-50 rounded-xl border border-line bg-white shadow-xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-1.5 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-bold text-ink">Notifications</p>
            {unread > 0 && (
              <button
                type="button"
                className="text-xs font-semibold text-med-600 hover:underline"
                onClick={async () => {
                  setSeen(true);
                  await markNotificationsSeenAction();
                }}
              >
                Tout marquer comme lu
              </button>
            )}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto p-1.5">
            {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted">Rien de nouveau.</li>}
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.href} onClick={() => setOpen(false)} className="flex gap-3 rounded-lg px-3 py-2.5 hover:bg-gray-50">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.unread && !seen ? tone[n.tone] : "bg-gray-200"}`} aria-hidden="true" />
                  <span className="min-w-0 text-sm">
                    <span className="block font-semibold text-ink">{n.title}</span>
                    <span className="block text-muted">{n.text}</span>
                    <span className="block text-xs text-muted/80">{n.at}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Profil
function UserMenu({ user, logout }: { user: { name: string; email: string; roleLabel: string }; logout: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const initials = user.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-2.5 rounded-lg py-1 pr-2 pl-1 hover:bg-gray-50">
        <span className="flex size-8 items-center justify-center rounded-full bg-med-600 text-xs font-bold text-white">{initials}</span>
        <span className="hidden text-left text-sm leading-tight md:block">
          <span className="block max-w-40 truncate font-semibold text-ink">{user.name}</span>
          <span className="block text-xs text-muted">{user.roleLabel}</span>
        </span>
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-1.5 w-64 rounded-xl border border-line bg-white p-1.5 text-sm shadow-xl">
          <div className="border-b border-line px-3 pt-2 pb-3">
            <p className="font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="mt-1 text-xs font-semibold text-med-700">{user.roleLabel}</p>
          </div>
          <Link href="/admin/compte" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-gray-50">
            <IcUser size={16} /> Mon compte et mot de passe
          </Link>
          <Link href="/" target="_blank" className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-gray-50">
            <IcExternal size={16} /> Voir le site public
          </Link>
          <div className="flex items-center gap-2.5 rounded-lg text-red-700 hover:bg-red-50 [&_button]:flex [&_button]:w-full [&_button]:items-center [&_button]:gap-2.5 [&_button]:px-3 [&_button]:py-2">
            {logout}
          </div>
        </div>
      )}
    </div>
  );
}

export { IcLogout };
