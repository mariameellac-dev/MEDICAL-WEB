import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePerm } from "@/lib/auth";
import { formatCiPhone } from "@/lib/phone";
import { formatDayMonth } from "@/lib/time";
import { AdminHeader, EmptyState, Pagination, Pill, TableWrap, paginate } from "@/components/admin/ui";
import { Modal } from "@/components/admin/ActionForm";
import { PatientForm } from "@/components/admin/PatientForm";
import { IcArrowRight, IcPlus } from "@/components/admin/icons";

type SP = Promise<{ q?: string; statut?: string; page?: string; demo?: string }>;

export default async function PatientsPage({ searchParams }: { searchParams: SP }) {
  await requirePerm("patients");
  const sp = await searchParams;
  const where: Prisma.PatientWhereInput = { isDemo: sp.demo === "1" };
  if (sp.statut === "ACTIVE" || sp.statut === "INACTIVE") where.status = sp.statut;
  const term = (sp.q ?? "").trim().slice(0, 60);
  if (term.length >= 2) {
    const digits = term.replace(/\D/g, "");
    const ci = { contains: term, mode: "insensitive" as const };
    where.OR = [{ lastName: ci }, { firstName: ci }, { code: ci }, { email: ci }, ...(digits.length >= 4 ? [{ phone: { contains: digits.slice(-8) } }] : [])];
  }
  const total = await db.patient.count({ where });
  const pg = paginate(sp.page, total, 25);
  const list = await db.patient.findMany({ where, include: { _count: { select: { appointments: true } } }, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });

  return (
    <div>
      <AdminHeader
        title="Patients"
        intro="Fiches administratives. Une fiche est créée automatiquement à chaque nouvelle réservation (même nom et même téléphone = même patient)."
        actions={
          <Modal trigger={<><IcPlus size={16} /> Ajouter un patient</>} title="Ajouter un patient" size="lg">
            <PatientForm />
          </Modal>
        }
      />
      <form action="/admin/patients" className="no-print card mb-4 flex flex-wrap items-center gap-2 p-3">
        <label htmlFor="pq" className="sr-only">Rechercher</label>
        <input id="pq" name="q" type="search" defaultValue={sp.q} placeholder="Nom, téléphone, identifiant, email…" className="input min-h-10 max-w-sm flex-1 py-2 text-sm" />
        <label htmlFor="pst" className="sr-only">Statut</label>
        <select id="pst" name="statut" defaultValue={sp.statut ?? ""} className="input min-h-10 w-auto py-2 text-sm">
          <option value="">Tous les statuts</option>
          <option value="ACTIVE">Actifs</option>
          <option value="INACTIVE">Désactivés</option>
        </select>
        <label className="flex items-center gap-2 text-sm text-muted"><input type="checkbox" name="demo" value="1" defaultChecked={sp.demo === "1"} className="size-4 accent-med-600" /> Données de démonstration</label>
        <button type="submit" className="btn-primary btn-sm">Filtrer</button>
      </form>

      <TableWrap>
        {list.length === 0 ? (
          <EmptyState title="Aucun patient" text={term ? "Aucune fiche ne correspond à cette recherche." : "Les fiches apparaîtront dès la première réservation."} />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Identifiant</th><th>Nom complet</th><th>Téléphone</th><th>Email</th><th>Inscription</th><th className="text-right">RDV</th><th>Statut</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="font-mono text-xs text-muted">{p.code}</td>
                  <td><Link href={`/admin/patients/${p.id}`} className="font-semibold text-ink hover:text-med-700 hover:underline">{p.lastName} {p.firstName}</Link></td>
                  <td className="whitespace-nowrap tabular-nums"><a href={`tel:${p.phone}`} className="hover:text-med-700">{formatCiPhone(p.phone)}</a></td>
                  <td className="text-muted">{p.email ?? "—"}</td>
                  <td className="whitespace-nowrap text-muted">{formatDayMonth(p.createdAt)}</td>
                  <td className="text-right font-semibold tabular-nums">{p._count.appointments}</td>
                  <td>{p.status === "ACTIVE" ? <Pill tone="green">Actif</Pill> : <Pill>Désactivé</Pill>}{p.isDemo && <span className="ml-1"><Pill tone="amber">Démo</Pill></span>}</td>
                  <td className="text-right"><Link href={`/admin/patients/${p.id}`} aria-label={`Fiche de ${p.lastName} ${p.firstName}`} className="inline-flex size-9 items-center justify-center rounded-lg text-med-700 hover:bg-med-50"><IcArrowRight size={16} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
      <Pagination page={pg.page} pages={pg.pages} total={total} base="/admin/patients" params={{ q: sp.q, statut: sp.statut, demo: sp.demo }} />
    </div>
  );
}
