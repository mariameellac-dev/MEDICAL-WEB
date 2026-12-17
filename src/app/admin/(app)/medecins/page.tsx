import Link from "next/link";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDoctorAvailability } from "@/lib/slots";
import { formatCiPhone } from "@/lib/phone";
import { daysLabel, formatDateShort, parseYmd, startOfDay } from "@/lib/time";
import { AdminHeader, EmptyState, Pill, TableWrap } from "@/components/admin/ui";
import { Modal } from "@/components/admin/ActionForm";
import { DoctorForm } from "@/components/admin/DoctorForm";
import { DoctorAvatar } from "@/components/site/ui";
import { IcArrowRight, IcPlus } from "@/components/admin/icons";

type SP = Promise<{ q?: string; specialite?: string; statut?: string }>;

async function nextFree(doctorId: string) {
  const av = await getDoctorAvailability(doctorId, startOfDay(new Date()), 21);
  if (!av) return null;
  for (const [day, slots] of Object.entries(av.days).sort(([a], [b]) => a.localeCompare(b))) {
    if (slots.length) return { day, time: slots[0], count: slots.length };
  }
  return null;
}

export default async function DoctorsPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm(["doctors", "doctorsView"]);
  const edit = can(user, "doctors");
  const sp = await searchParams;
  const [doctors, specialties, settings] = await Promise.all([
    db.doctor.findMany({
      where: {
        ...(sp.specialite ? { specialties: { some: { id: sp.specialite } } } : {}),
        ...(sp.statut === "actif" ? { active: true } : sp.statut === "inactif" ? { active: false } : {}),
        ...(sp.q ? { name: { contains: sp.q.trim(), mode: "insensitive" as const } } : {}),
      },
      orderBy: [{ active: "desc" }, { order: "asc" }],
      include: { specialties: true, schedules: true },
    }),
    db.specialty.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } }),
    getSettings(),
  ]);
  const free = await Promise.all(doctors.map((d) => (d.active ? nextFree(d.id) : null)));

  return (
    <div>
      <AdminHeader
        title="Médecins"
        intro={edit ? "Fiches, contacts, horaires et disponibilités. Un médecin désactivé n'est plus proposé à la réservation." : "Spécialités, horaires de consultation et prochains créneaux libres de chaque médecin."}
        actions={
          edit && <Modal trigger={<><IcPlus size={16} /> Ajouter un médecin</>} title="Ajouter un médecin" size="xl">
            <DoctorForm specialties={specialties} defaultDuration={Number(settings.defaultDuration) || 30} />
          </Modal>
        }
      />
      <form action="/admin/medecins" className="no-print card mb-4 flex flex-wrap items-center gap-2 p-3">
        <label htmlFor="mq" className="sr-only">Rechercher</label>
        <input id="mq" name="q" type="search" defaultValue={sp.q} placeholder="Nom du médecin…" className="input min-h-10 max-w-xs flex-1 py-2 text-sm" />
        <label htmlFor="msp" className="sr-only">Spécialité</label>
        <select id="msp" name="specialite" defaultValue={sp.specialite ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Toutes les spécialités</option>
          {specialties.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <label htmlFor="mst" className="sr-only">Statut</label>
        <select id="mst" name="statut" defaultValue={sp.statut ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Tous</option>
          <option value="actif">Actifs</option>
          <option value="inactif">Inactifs</option>
        </select>
        <button type="submit" className="btn-primary btn-sm">Filtrer</button>
      </form>

      <TableWrap>
        {doctors.length === 0 ? (
          <EmptyState title="Aucun médecin" text="Ajoutez un premier médecin pour ouvrir la prise de rendez-vous." />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Médecin</th><th>Spécialité</th><th>Téléphone</th><th>Email</th><th>Disponibilité</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {doctors.map((d, i) => {
                const f = free[i];
                const fd = f ? parseYmd(f.day) : null;
                return (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/admin/medecins/${d.id}`} className="flex items-center gap-3 font-semibold text-ink hover:text-med-700">
                        <DoctorAvatar name={d.name} photo={d.photo} size={40} />
                        <span>{`${d.title} ${d.name}`.trim()}<span className="block text-xs font-normal text-muted">{daysLabel(d.schedules)} · {d.consultDuration} min</span></span>
                      </Link>
                    </td>
                    <td className="text-muted">{d.specialties.map((s) => s.name).join(", ") || "—"}</td>
                    <td className="whitespace-nowrap tabular-nums">{d.phone ? <a href={`tel:${d.phone}`} className="hover:text-med-700">{formatCiPhone(d.phone)}</a> : "—"}</td>
                    <td className="text-muted">{d.email ?? "—"}</td>
                    <td className="whitespace-nowrap text-sm">
                      {!d.active ? "—" : f && fd ? (
                        <span>Prochain créneau<span className="block font-semibold capitalize text-ink">{formatDateShort(fd)} · {f.time}</span></span>
                      ) : (
                        <span className="text-amber-700">Aucun créneau sur 3 semaines</span>
                      )}
                    </td>
                    <td>{d.active ? <Pill tone="green">Actif</Pill> : <Pill>Inactif</Pill>}</td>
                    <td className="text-right"><Link href={`/admin/medecins/${d.id}`} aria-label={`Fiche de ${d.name}`} className="inline-flex size-9 items-center justify-center rounded-lg text-med-700 hover:bg-med-50"><IcArrowRight size={16} /></Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}
