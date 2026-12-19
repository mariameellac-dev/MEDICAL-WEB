import type { Metadata } from "next";
import { db } from "@/lib/db";
import { can, requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { ROLES } from "@/lib/permissions";
import { formatDateShort, formatTime } from "@/lib/time";
import { AdminShell, type ShellNotification } from "@/components/admin/AdminShell";
import { Toaster } from "@/components/admin/ActionForm";
import { IcLogout } from "@/components/admin/icons";
import { logoutAction } from "../actions/auth";

export const metadata: Metadata = { title: "Back-office", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
const ago = (d: Date) => `${formatDateShort(d)} à ${formatTime(d)}`;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [user, s] = await Promise.all([requireUser(), getSettings()]);
  const since = user.notifSeenAt ?? daysAgo(7);
  const mine = user.role === "DOCTOR" && user.doctorId ? { doctorId: user.doctorId } : {};

  const [pending, newMessages, pendingReviews, recentBookings, failedNotifs] = await Promise.all([
    can(user, "appointments") ? db.appointment.count({ where: { ...mine, status: "PENDING", startAt: { gte: new Date() } } }) : 0,
    can(user, "messages") ? db.contactMessage.count({ where: { status: "NEW" } }) : 0,
    can(user, "content") ? db.review.count({ where: { status: "PENDING" } }) : 0,
    can(user, "appointments")
      ? db.appointment.findMany({
          where: { ...mine, channel: "ONLINE", createdAt: { gte: daysAgo(7) } },
          include: { doctor: true },
          orderBy: { createdAt: "desc" },
          take: 8,
        })
      : [],
    can(user, "logs") ? db.notification.count({ where: { status: "FAILED", createdAt: { gte: since } } }) : 0,
  ]);

  const notifications: ShellNotification[] = [
    ...recentBookings.map((a) => ({
      id: a.id,
      title: a.status === "PENDING" ? "Demande à confirmer" : a.status === "CANCELLED" ? "Réservation annulée" : a.status === "REFUSED" ? "Demande refusée" : "Nouvelle réservation en ligne",
      text: `${a.lastName} ${a.firstName} · ${`${a.doctor.title} ${a.doctor.name}`.trim()} · ${formatDateShort(a.startAt)} ${formatTime(a.startAt)}`,
      href: `/admin/rendez-vous/${a.id}`,
      at: ago(a.createdAt),
      unread: a.createdAt > since,
      tone: (a.status === "PENDING" ? "amber" : a.status === "CANCELLED" || a.status === "REFUSED" ? "red" : "blue") as ShellNotification["tone"],
    })),
    ...(newMessages ? [{ id: "msg", title: "Messages non lus", text: `${newMessages} nouveau${newMessages > 1 ? "x" : ""} message${newMessages > 1 ? "s" : ""} du site`, href: "/admin/messages?statut=NEW", at: "À traiter", unread: true, tone: "blue" as const }] : []),
    ...(pendingReviews ? [{ id: "rev", title: "Avis à modérer", text: `${pendingReviews} avis en attente de validation`, href: "/admin/avis?statut=PENDING", at: "À traiter", unread: true, tone: "amber" as const }] : []),
    ...(failedNotifs ? [{ id: "fail", title: "Envois en échec", text: `${failedNotifs} notification(s) patient non envoyée(s)`, href: "/admin/journal?vue=envois", at: "À vérifier", unread: true, tone: "red" as const }] : []),
  ];

  return (
    <>
      <AdminShell
        user={{ name: user.name, email: user.email, roleLabel: ROLES[user.role] }}
        role={user.role}
        perms={user.perms}
        counts={{ messages: newMessages, reviews: pendingReviews, pending, unread: notifications.filter((n) => n.unread && n.id !== "msg" && n.id !== "rev" && n.id !== "fail").length }}
        notifications={notifications}
        clinicName={s.shortName}
        logout={
          <form action={logoutAction} className="w-full">
            <button type="submit">
              <IcLogout size={16} /> Se déconnecter
            </button>
          </form>
        }
      >
        {children}
      </AdminShell>
      <Toaster />
    </>
  );
}
