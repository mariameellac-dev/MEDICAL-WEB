import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { formatDateShort, formatTime, startOfDay, ymd } from "@/lib/time";
import { BLOCK_KINDS } from "@/lib/labels";
import { AdminHeader, EmptyState, Pill, TableWrap, Tabs } from "@/components/admin/ui";
import { ActionForm, Modal } from "@/components/admin/ActionForm";
import { BlockForm } from "@/components/admin/BlockForm";
import { IcPlus, IcTrash } from "@/components/admin/icons";
import { deleteUnavailabilityAction } from "../../../actions/appointments";

type SP = Promise<{ type?: string; passes?: string }>;

export default async function BlocksPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm("planning");
  const sp = await searchParams;
  const doctors = await db.doctor.findMany({ where: { active: true }, orderBy: { order: "asc" } });
  const list = await db.unavailability.findMany({
    where: {
      ...(sp.passes ? {} : { endAt: { gte: startOfDay(new Date()) } }),
      ...(sp.type && sp.type in BLOCK_KINDS ? { kind: sp.type } : {}),
      ...(user.role === "DOCTOR" ? { doctorId: user.doctorId } : {}),
    },
    include: { doctor: true },
    orderBy: { startAt: sp.passes ? "desc" : "asc" },
    take: 200,
  });
  const docs = doctors.map((d) => ({ id: d.id, name: `${d.title} ${d.name}`.trim() }));
  const tone = (k: string) => (k === "LEAVE" ? "blue" : k === "HOLIDAY" || k === "CLOSURE" ? "red" : k === "BREAK" ? "green" : "amber") as "blue" | "red" | "green" | "amber";

  return (
    <div>
      <AdminHeader
        title="Planning"
        intro="Créneaux bloqués, pauses, congés, jours fériés et fermetures exceptionnelles. Ces périodes ne sont jamais proposées aux patients."
        actions={
          <Modal trigger={<><IcPlus size={16} /> Ajouter</>} title="Bloquer une période" size="md">
            <BlockForm doctors={docs} defaultDate={ymd(new Date())} lockDoctor={user.role === "DOCTOR"} />
          </Modal>
        }
      />
      <Tabs
        current="blocages"
        items={[
          { key: "planning", label: "Calendrier", href: "/admin/planning" },
          { key: "blocages", label: "Blocages, pauses et congés", href: "/admin/planning/blocages" },
          ...(can(user, ["doctors", "doctorsView"]) ? [{ key: "horaires", label: "Horaires de travail", href: "/admin/medecins" }] : []),
        ]}
      />
      <form action="/admin/planning/blocages" className="no-print mb-4 flex flex-wrap items-center gap-2">
        <label htmlFor="bt" className="sr-only">Type</label>
        <select id="bt" name="type" defaultValue={sp.type ?? ""} className="input min-h-10 w-auto py-1.5 text-sm">
          <option value="">Tous les types</option>
          {Object.entries(BLOCK_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="passes" value="1" defaultChecked={!!sp.passes} className="size-4 accent-med-600" /> Inclure les périodes passées</label>
        <button type="submit" className="btn-outline btn-sm">Filtrer</button>
      </form>

      <TableWrap>
        {list.length === 0 ? (
          <EmptyState title="Aucune période bloquée" text="Ajoutez un congé, une pause ou une fermeture pour retirer ces créneaux du site." />
        ) : (
          <table className="admin-table">
            <thead><tr><th>Type</th><th>Concerne</th><th>Début</th><th>Fin</th><th>Motif interne</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td><Pill tone={tone(b.kind)}>{BLOCK_KINDS[b.kind] ?? b.kind}</Pill></td>
                  <td>{b.doctor ? `${b.doctor.title} ${b.doctor.name}`.trim() : <strong>Toute la clinique</strong>}</td>
                  <td className="whitespace-nowrap capitalize">{formatDateShort(b.startAt)} {formatTime(b.startAt)}</td>
                  <td className="whitespace-nowrap capitalize">{formatDateShort(b.endAt)} {formatTime(b.endAt)}</td>
                  <td className="text-muted">{b.reason || "—"}</td>
                  <td className="text-right">
                    <ActionForm action={deleteUnavailabilityAction} confirm="Supprimer cette période ? Les créneaux seront de nouveau proposés aux patients." danger>
                      <input type="hidden" name="id" value={b.id} />
                      <button type="submit" className="inline-flex size-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50" aria-label="Supprimer"><IcTrash size={16} /></button>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TableWrap>
    </div>
  );
}
