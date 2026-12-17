import Link from "next/link";
import { db } from "@/lib/db";
import { can, requirePerm } from "@/lib/auth";
import { getSettings, type SettingKey, type Settings } from "@/lib/settings";
import { BLOCK_KINDS } from "@/lib/labels";
import { formatDateTime, startOfDay, ymd } from "@/lib/time";
import { AdminHeader, EmptyState, Panel, Pill, Tabs } from "@/components/admin/ui";
import { ActionForm, Modal, SubmitButton } from "@/components/admin/ActionForm";
import { BlockForm } from "@/components/admin/BlockForm";
import { IcPlus, IcTrash } from "@/components/admin/icons";
import { saveConsultDurationsAction, saveSettingsAction } from "../../actions/settings";
import { saveServiceHoursAction } from "../../actions/content";
import { deleteUnavailabilityAction } from "../../actions/appointments";

type F = { k: SettingKey; label: string; hint?: string; type?: "text" | "number" | "textarea" | "bool" | "email" | "url"; wide?: boolean; suffix?: string };

function SettingsForm({ section, s, groups, children, extra }: { section: string; s: Settings; groups: { title: string; intro?: string; fields: F[] }[]; children?: React.ReactNode; extra?: React.ReactNode }) {
  const bools = groups.flatMap((g) => g.fields.filter((f) => f.type === "bool").map((f) => f.k));
  return (
    <ActionForm action={saveSettingsAction} className="space-y-5">
      <input type="hidden" name="_section" value={section} />
      <input type="hidden" name="_bools" value={bools.join(",")} />
      {extra}
      {children}
      {groups.map((g) => (
        <Panel key={g.title} title={g.title}>
          {g.intro && <p className="hint -mt-2 mb-4">{g.intro}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {g.fields.map((f) =>
              f.type === "bool" ? (
                <label key={f.k} className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm sm:col-span-2 has-[:checked]:border-med-300 has-[:checked]:bg-med-50/50">
                  <input type="checkbox" name={f.k} defaultChecked={s[f.k] === "true"} className="mt-0.5 size-4 accent-med-600" />
                  <span><span className="font-semibold text-ink">{f.label}</span>{f.hint && <span className="block text-muted">{f.hint}</span>}</span>
                </label>
              ) : (
                <div key={f.k} className={f.type === "textarea" || f.wide ? "sm:col-span-2" : ""}>
                  <label htmlFor={`st-${f.k}`} className="label">{f.label}</label>
                  {f.type === "textarea" ? (
                    <textarea id={`st-${f.k}`} name={f.k} rows={3} defaultValue={s[f.k]} className="input" />
                  ) : (
                    <div className="flex items-center gap-2">
                      <input id={`st-${f.k}`} name={f.k} type={f.type ?? "text"} inputMode={f.type === "number" ? "numeric" : undefined} defaultValue={s[f.k]} className="input" />
                      {f.suffix && <span className="shrink-0 text-sm text-muted">{f.suffix}</span>}
                    </div>
                  )}
                  {f.hint && <p className="hint">{f.hint}</p>}
                </div>
              )
            )}
          </div>
        </Panel>
      ))}
      <div className="flex justify-end"><SubmitButton>Enregistrer</SubmitButton></div>
    </ActionForm>
  );
}

type SP = Promise<{ section?: string }>;

export default async function SettingsPage({ searchParams }: { searchParams: SP }) {
  const user = await requirePerm(["settings", "clinicSettings"]);
  const full = can(user, "settings");
  const asked = (await searchParams).section ?? "clinique";
  const section = !full && asked === "rendez-vous" ? "clinique" : asked;
  const s = await getSettings();
  const base = "/admin/parametres";

  return (
    <div className="max-w-4xl">
      <AdminHeader title="Paramètres" intro={full ? "Informations de la clinique, horaires, règles de prise de rendez-vous et notifications." : "Coordonnées de la clinique, horaires d'ouverture, durée des consultations et notifications."} />
      <Tabs
        current={section}
        items={[
          { key: "clinique", label: "Clinique", href: base },
          { key: "horaires", label: "Horaires et fermetures", href: `${base}?section=horaires` },
          { key: "consultations", label: "Consultations", href: `${base}?section=consultations` },
          ...(full ? [{ key: "rendez-vous", label: "Rendez-vous en ligne", href: `${base}?section=rendez-vous` }] : []),
          { key: "notifications", label: "Notifications", href: `${base}?section=notifications` },
          ...(can(user, "logs") ? [{ key: "journal", label: "Journal d'activité", href: "/admin/journal" }] : []),
        ]}
      />

      {section === "clinique" && !full && (
        <SettingsForm
          section="Clinique"
          s={s}
          groups={[
            {
              title: "Coordonnées de la clinique",
              intro: `${s.clinicName}. Ces informations sont affichées sur le site et dans les messages envoyés aux patients.`,
              fields: [
                { k: "phone", label: "Téléphone principal" },
                { k: "phone2", label: "Second téléphone", hint: "Vide = masqué sur le site" },
                { k: "emergencyPhone", label: "Numéro d'urgence" },
                { k: "whatsapp", label: "Numéro WhatsApp", hint: "Format international sans + ni espace, ex. 2250758308781" },
                { k: "email", label: "Email principal", type: "email" },
                { k: "email2", label: "Email secondaire", type: "email" },
                { k: "address", label: "Adresse", wide: true },
              ],
            },
          ]}
        />
      )}

      {section === "consultations" && <ConsultationsSection s={s} />}

      {section === "clinique" && full && (
        <SettingsForm
          section="Clinique"
          s={s}
          groups={[
            {
              title: "Identité",
              fields: [
                { k: "clinicName", label: "Nom de la clinique" },
                { k: "shortName", label: "Nom court" },
                { k: "tagline", label: "Accroche", wide: true },
                { k: "intro", label: "Description (page d'accueil)", type: "textarea" },
              ],
            },
            {
              title: "Coordonnées",
              fields: [
                { k: "phone", label: "Téléphone principal" },
                { k: "phone2", label: "Second téléphone", hint: "Vide = masqué sur le site" },
                { k: "emergencyPhone", label: "Numéro d'urgence" },
                { k: "whatsapp", label: "Numéro WhatsApp", hint: "Format international sans + ni espace, ex. 2250758308781" },
                { k: "email", label: "Email principal", type: "email" },
                { k: "email2", label: "Email secondaire", type: "email" },
                { k: "address", label: "Adresse", wide: true },
              ],
            },
            {
              title: "Carte et réseaux sociaux",
              fields: [
                { k: "mapsUrl", label: "Lien Google Maps", type: "url", wide: true },
                { k: "mapsEmbedQuery", label: "Recherche pour la carte intégrée", hint: "Nom et lieu tels qu'ils apparaissent dans Google Maps", wide: true },
                { k: "facebookUrl", label: "Page Facebook", type: "url", hint: "Vide = masqué" },
                { k: "tiktokUrl", label: "Compte TikTok", type: "url", hint: "Vide = masqué" },
              ],
            },
          ]}
        >
          <Panel title="Logo">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.logoUrl || "/images/logo.png"} alt="Logo actuel" className="size-20 rounded-full border border-line object-cover" />
              <div className="flex-1">
                <label htmlFor="st-logo" className="label">Remplacer le logo</label>
                <input id="st-logo" name="logo" type="file" accept="image/*" className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-med-50 file:px-4 file:py-2 file:font-semibold file:text-med-700" />
                <p className="hint">Image carrée, fond clair ; converti en WebP.</p>
                {s.logoUrl && <label className="mt-1 flex items-center gap-2 text-sm"><input type="checkbox" name="removeLogo" className="size-4" /> Revenir au logo d&apos;origine</label>}
              </div>
            </div>
          </Panel>
        </SettingsForm>
      )}

      {section === "horaires" && <HoursSection s={s} />}

      {section === "rendez-vous" && (
        <SettingsForm
          section="Rendez-vous"
          s={s}
          groups={[
            {
              title: "Créneaux",
              fields: [
                { k: "defaultDuration", label: "Durée par défaut d'une consultation", type: "number", suffix: "min", hint: "Proposée à la création d'un médecin" },
                { k: "minLeadMinutes", label: "Délai minimum avant un rendez-vous en ligne", type: "number", suffix: "min", hint: "Ex. 60 : pas de réservation en ligne moins d'une heure avant" },
                { k: "bookingWindowDays", label: "Délai maximum de réservation", type: "number", suffix: "jours", hint: "Jusqu'à combien de jours à l'avance on peut réserver" },
              ],
            },
            {
              title: "Confirmation",
              fields: [
                { k: "autoConfirm", label: "Confirmer automatiquement les réservations en ligne", type: "bool", hint: "Décoché : chaque demande arrive « En attente » et le secrétariat la confirme (le patient est alors prévenu)." },
              ],
            },
            {
              title: "Annulation",
              fields: [
                { k: "cancelDelayHours", label: "Annulation / report en ligne possible jusqu'à", type: "number", suffix: "h avant" },
                { k: "purgeMonths", label: "Anonymisation des rendez-vous passés après", type: "number", suffix: "mois" },
                { k: "cancelPolicy", label: "Politique d'annulation (affichée au patient)", type: "textarea" },
              ],
            },
          ]}
        />
      )}

      {section === "notifications" && (
        <SettingsForm
          section="Notifications"
          s={s}
          extra={<SendingStatus />}
          groups={[
            {
              title: "Canaux",
              intro: "Les identifiants d'envoi (SMTP, WhatsApp Business, SMS) se configurent dans les variables d'environnement de l'hébergement. Sans eux, les envois sont simulés et visibles dans le journal.",
              fields: [
                { k: "emailEnabled", label: "Email", type: "bool", hint: "Envoyer les emails aux patients qui ont donné une adresse" },
                { k: "whatsappEnabled", label: "WhatsApp", type: "bool", hint: "Messages WhatsApp (modèles validés par Meta)" },
                { k: "smsFallback", label: "SMS de secours", type: "bool", hint: "Si le message WhatsApp échoue" },
              ],
            },
            {
              title: "Messages envoyés aux patients",
              fields: [
                { k: "notifyConfirmation", label: "Confirmation de rendez-vous", type: "bool" },
                { k: "notifyReminder", label: "Rappel la veille", type: "bool" },
                ...(full ? [{ k: "reminderHour", label: "Heure du rappel", type: "number", suffix: "h", hint: "Doit correspondre à la tâche planifiée (18 h)" } as F] : []),
                { k: "notifyCancellation", label: "Annulation", type: "bool" },
              ],
            },
          ]}
        />
      )}
    </div>
  );
}

async function HoursSection({ s }: { s: Settings }) {
  const today = startOfDay(new Date());
  const [hours, closures] = await Promise.all([
    db.serviceHours.findMany({ orderBy: { order: "asc" } }),
    db.unavailability.findMany({ where: { doctorId: null, endAt: { gte: today } }, orderBy: { startAt: "asc" } }),
  ]);
  return (
    <div className="space-y-5">
      <SettingsForm section="Horaires" s={s} groups={[{ title: "Résumé affiché en haut du site", fields: [{ k: "openingSummary", label: "Résumé des horaires", wide: true }] }]} />

      <Panel title="Horaires par service">
        <p className="hint -mt-2 mb-4">Affichés sur le site. Les créneaux réservables dépendent des horaires de chaque médecin (fiche Médecins) et des pauses du planning.</p>
        <div className="space-y-3">
          {[...hours, null].map((h, i) => (
            <ActionForm key={h?.id ?? "new"} action={saveServiceHoursAction} resetOnSuccess={!h} className={`grid gap-3 rounded-xl border p-4 sm:grid-cols-[1fr_1.3fr_4.5rem] ${h ? "border-line" : "border-dashed border-med-300"}`}>
              <input type="hidden" name="id" value={h?.id ?? ""} />
              <div>
                <label htmlFor={`hs${i}`} className="label">Service</label>
                <input id={`hs${i}`} name="service" defaultValue={h?.service ?? ""} className="input" placeholder={h ? "" : "Nouveau service"} />
                <label htmlFor={`hn${i}`} className="label mt-3">Note</label>
                <input id={`hn${i}`} name="note" defaultValue={h?.note ?? ""} className="input" />
              </div>
              <div>
                <label htmlFor={`hh${i}`} className="label">Jours et heures</label>
                <textarea id={`hh${i}`} name="hours" rows={4} defaultValue={h?.hours ?? ""} className="input" placeholder="Lundi – samedi : 08 h – 15 h" />
              </div>
              <div>
                <label htmlFor={`ho${i}`} className="label">Ordre</label>
                <input id={`ho${i}`} name="order" type="number" defaultValue={h?.order ?? hours.length} className="input px-2" />
              </div>
              <div className="flex gap-2 sm:col-span-3">
                <SubmitButton className="btn-outline btn-sm">{h ? "Enregistrer" : "Ajouter"}</SubmitButton>
                {h && <SubmitButton name="delete" value="1" className="btn-ghost btn-sm text-red-700" pendingText="…">Supprimer</SubmitButton>}
              </div>
            </ActionForm>
          ))}
        </div>
      </Panel>

      <Panel
        title="Jours fériés et fermetures exceptionnelles"
        actions={
          <Modal trigger={<><IcPlus size={16} /> Ajouter</>} title="Jour férié ou fermeture" size="md">
            <BlockForm doctors={[]} defaultDate={ymd(today)} defaultKind="HOLIDAY" />
          </Modal>
        }
      >
        <p className="hint -mt-2 mb-3">Aucun rendez-vous ne peut être pris sur ces périodes. Les pauses et congés par médecin se gèrent dans <Link href="/admin/planning/blocages" className="text-med-700 underline">Planning › Blocages</Link>.</p>
        {closures.length === 0 ? (
          <EmptyState title="Aucune fermeture prévue" />
        ) : (
          <ul className="divide-y divide-line">
            {closures.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">{BLOCK_KINDS[c.kind] ?? c.kind}</span>{c.reason && ` · ${c.reason}`}
                  <span className="block text-muted">{formatDateTime(c.startAt)} → {formatDateTime(c.endAt)}</span>
                </span>
                <ActionForm action={deleteUnavailabilityAction} inline danger confirm="Supprimer cette fermeture ? Les créneaux redeviendront réservables.">
                  <input type="hidden" name="id" value={c.id} />
                  <SubmitButton className="inline-flex size-9 items-center justify-center rounded-lg text-red-700 hover:bg-red-50" pendingText="…"><IcTrash size={16} /><span className="sr-only">Supprimer</span></SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/** État de configuration des canaux d'envoi (lu depuis l'environnement, aucune valeur affichée). */
function SendingStatus() {
  const rows = [
    { label: "Email (serveur SMTP)", ok: !!process.env.SMTP_HOST },
    { label: "API WhatsApp Business", ok: !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) },
  ];
  return (
    <Panel title="État des envois">
      <ul className="grid gap-2 sm:grid-cols-2">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5 text-sm">
            <span className="font-semibold text-ink">{r.label}</span>
            {r.ok ? <Pill tone="green">Configuré</Pill> : <Pill tone="amber">Non configuré : envois simulés</Pill>}
          </li>
        ))}
      </ul>
      <p className="hint mt-3">Tant qu&apos;un canal n&apos;est pas configuré par l&apos;hébergeur, les messages sont enregistrés dans le journal sans être envoyés. Les liens WhatsApp manuels du tableau de bord restent utilisables.</p>
    </Panel>
  );
}

async function ConsultationsSection({ s }: { s: Settings }) {
  const doctors = await db.doctor.findMany({ orderBy: [{ active: "desc" }, { order: "asc" }], select: { id: true, title: true, name: true, consultDuration: true, active: true } });
  return (
    <div className="space-y-5">
      <SettingsForm
        section="Consultations"
        s={s}
        groups={[{ title: "Durée par défaut", intro: "Utilisée pour un nouveau médecin.", fields: [{ k: "defaultDuration", label: "Durée d'une consultation", type: "number", suffix: "min" }] }]}
      />
      <ActionForm action={saveConsultDurationsAction} className="space-y-5">
        <Panel title="Durée par médecin">
          <p className="hint -mt-2 mb-4">Définit la longueur des créneaux proposés à la réservation. Les rendez-vous déjà pris ne changent pas.</p>
          {doctors.length === 0 ? (
            <EmptyState title="Aucun médecin" />
          ) : (
            <ul className="divide-y divide-line">
              {doctors.map((d) => (
                <li key={d.id} className="flex items-center gap-3 py-2.5">
                  <label htmlFor={`dur-${d.id}`} className="min-w-0 flex-1 text-sm font-semibold text-ink">
                    {`${d.title} ${d.name}`.trim()} {!d.active && <span className="font-normal text-muted">(inactif)</span>}
                  </label>
                  <input id={`dur-${d.id}`} name={`dur_${d.id}`} type="number" min={5} max={240} step={5} inputMode="numeric" defaultValue={d.consultDuration} className="input w-24 py-2 text-right tabular-nums" />
                  <span className="text-sm text-muted">min</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        {doctors.length > 0 && <div className="flex justify-end"><SubmitButton>Enregistrer les durées</SubmitButton></div>}
      </ActionForm>
    </div>
  );
}
