import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { apiError, json, requireApiPerm } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/labels";
import { addDays, parseYmd } from "@/lib/time";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/admin/rendez-vous?du=&au=&statut=&medecin=&canal=&page=&parPage=
 * Session du back-office requise (permission « rendez-vous ») ; un compte Médecin ne voit que les siens.
 */
export async function GET(req: Request) {
  const { user, res } = await requireApiPerm("appointments");
  if (res) return res;
  const sp = new URL(req.url).searchParams;
  const where: Prisma.AppointmentWhereInput = { anonymizedAt: null };
  if (user.role === "DOCTOR") where.doctorId = user.doctorId ?? "—";
  else if (sp.get("medecin")) where.doctorId = sp.get("medecin")!;
  const statut = sp.get("statut");
  if (statut) {
    if (!(statut in STATUS_LABELS)) return apiError(422, "VALIDATION", "Statut inconnu.", { statut: Object.keys(STATUS_LABELS).join(", ") });
    where.status = statut;
  }
  const canal = sp.get("canal");
  if (canal === "ONLINE" || canal === "MANUAL") where.channel = canal;
  const du = parseYmd(sp.get("du") ?? "");
  const au = parseYmd(sp.get("au") ?? "");
  if (du || au) where.startAt = { ...(du ? { gte: du } : {}), ...(au ? { lt: addDays(au, 1) } : {}) };
  const per = Math.min(Math.max(Number(sp.get("parPage")) || 50, 1), 200);
  const page = Math.max(Number(sp.get("page")) || 1, 1);
  const [total, list] = await Promise.all([
    db.appointment.count({ where }),
    db.appointment.findMany({
      where,
      orderBy: { startAt: "asc" },
      skip: (page - 1) * per,
      take: per,
      select: {
        id: true, startAt: true, endAt: true, status: true, channel: true, reason: true, cancelReason: true,
        lastName: true, firstName: true, phone: true, email: true, patientId: true, doctorId: true, specialtyId: true, serviceId: true, createdAt: true,
      },
    }),
  ]);
  return json({ data: list, meta: { total, page, perPage: per, pages: Math.max(1, Math.ceil(total / per)) } });
}
