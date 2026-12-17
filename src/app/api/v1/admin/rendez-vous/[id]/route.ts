import { db } from "@/lib/db";
import { apiError, json, readJson, requireApiPerm } from "@/lib/api";
import { editAppointmentAction, setStatusAction } from "@/app/admin/actions/appointments";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

async function load(id: string, user: { role: string; doctorId: string | null }) {
  const a = await db.appointment.findUnique({ where: { id }, include: { doctor: { select: { id: true, name: true, title: true } }, specialty: { select: { id: true, name: true } }, service: { select: { id: true, name: true } } } });
  if (!a || (user.role === "DOCTOR" && a.doctorId !== user.doctorId)) return null;
  return a;
}

/** GET /api/v1/admin/rendez-vous/{id} */
export async function GET(_req: Request, { params }: Ctx) {
  const { user, res } = await requireApiPerm("appointments");
  if (res) return res;
  const a = await load((await params).id, user);
  if (!a) return apiError(404, "NOT_FOUND", "Rendez-vous introuvable.");
  const safe: Partial<typeof a> = { ...a };
  delete safe.cancelToken;
  delete safe.slotKey;
  return json({ data: safe });
}

/**
 * PATCH /api/v1/admin/rendez-vous/{id}
 *  { "status": "CONFIRMED" | "ARRIVED" | "HONORED" | "NO_SHOW" | "CANCELLED" | "PENDING", "cancelReason"?, "notify"?: boolean }
 *  { "date": "AAAA-MM-JJ", "time": "HH:MM", "doctorId"?, "reason"?, "notify"?: boolean }  (report, refusé si le créneau est pris)
 * Mêmes règles, notifications et journal que le back-office.
 */
export async function PATCH(req: Request, { params }: Ctx) {
  const { user, res } = await requireApiPerm("appointments");
  if (res) return res;
  const id = (await params).id;
  if (!(await load(id, user))) return apiError(404, "NOT_FOUND", "Rendez-vous introuvable.");
  const body = await readJson(req);
  if (!body) return apiError(400, "BAD_JSON", "Corps JSON attendu.");
  const f = new FormData();
  f.set("id", id);
  if (body.notify !== undefined) {
    f.set("notifyAsked", "1");
    if (body.notify) f.set("notify", "on");
  }
  let r;
  if (typeof body.status === "string") {
    f.set("status", body.status);
    if (body.cancelReason) f.set("cancelReason", String(body.cancelReason));
    r = await setStatusAction({}, f);
  } else if (body.date || body.time || body.reason !== undefined || body.doctorId) {
    for (const k of ["date", "time", "doctorId", "reason"]) if (body[k] !== undefined) f.set(k, String(body[k]));
    if (body.notify) f.set("notify", "on");
    r = await editAppointmentAction({}, f);
  } else {
    return apiError(422, "VALIDATION", "Indiquez « status » ou « date » + « time ».");
  }
  if (r.error) return apiError(/créneau|pris|indisponible/i.test(r.error) ? 409 : 422, "REJECTED", r.error);
  const a = await load(id, user);
  return json({ data: { id, status: a?.status, startAt: a?.startAt, message: r.ok } });
}
