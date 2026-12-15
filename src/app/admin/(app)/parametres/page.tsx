import { requireAdmin } from "@/lib/auth";
import { getSettings, type SettingKey } from "@/lib/settings";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { saveSettingsAction } from "../../actions/content";

const GROUPS: { title: string; fields: { k: SettingKey; label: string; hint?: string; type?: "text" | "number" | "textarea" | "bool" }[] }[] = [
  {
    title: "Identité et contacts",
    fields: [
      { k: "clinicName", label: "Nom de la clinique" },
      { k: "shortName", label: "Nom court" },
      { k: "tagline", label: "Accroche" },
      { k: "intro", label: "Présentation (accueil)", type: "textarea" },
      { k: "openingSummary", label: "Résumé des horaires (bandeau)" },
      { k: "phone", label: "Téléphone principal" },
      { k: "emergencyPhone", label: "Numéro d'urgence" },
      { k: "whatsapp", label: "Numéro WhatsApp", hint: "Format international sans + ni espace, ex. 2250758308781" },
      { k: "email", label: "Email principal" },
      { k: "email2", label: "Email secondaire" },
      { k: "address", label: "Adresse" },
    ],
  },
  {
    title: "Carte et réseaux sociaux",
    fields: [
      { k: "mapsUrl", label: "Lien fiche Google Maps" },
      { k: "mapsEmbedQuery", label: "Recherche pour la carte intégrée", hint: "Nom et lieu tels que trouvés dans Google Maps" },
      { k: "facebookUrl", label: "Page Facebook", hint: "Lien complet https://… – laisser vide pour masquer" },
      { k: "tiktokUrl", label: "Compte TikTok", hint: "Lien complet https://… – laisser vide pour masquer" },
    ],
  },
  {
    title: "Rendez-vous",
    fields: [
      { k: "cancelDelayHours", label: "Annulation / report en ligne jusqu'à (heures avant)", type: "number" },
      { k: "bookingWindowDays", label: "Réservation ouverte sur (jours)", type: "number" },
      { k: "reminderHour", label: "Heure d'envoi du rappel la veille", type: "number", hint: "Doit correspondre à l'heure de la tâche planifiée (18 h par défaut)" },
      { k: "purgeMonths", label: "Anonymisation des rendez-vous passés après (mois)", type: "number" },
    ],
  },
  {
    title: "Notifications",
    fields: [
      { k: "emailEnabled", label: "Envoyer les emails aux patients", type: "bool" },
      { k: "whatsappEnabled", label: "Envoyer les messages WhatsApp", type: "bool" },
      { k: "smsFallback", label: "SMS de secours si WhatsApp échoue", type: "bool" },
    ],
  },
];

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <div className="max-w-3xl">
      <AdminHeader title="Paramètres" />
      <ActionForm action={saveSettingsAction} className="space-y-5">
        {GROUPS.map((g) => (
          <Panel key={g.title} title={g.title}>
            <div className="grid gap-4 sm:grid-cols-2">
              {g.fields.map((f) =>
                f.type === "bool" ? (
                  <label key={f.k} className="flex items-center gap-2 text-sm sm:col-span-2">
                    <input type="checkbox" name={f.k} defaultChecked={s[f.k] === "true"} className="size-4 accent-brand-600" /> {f.label}
                  </label>
                ) : (
                  <div key={f.k} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                    <label htmlFor={f.k} className="label">{f.label}</label>
                    {f.type === "textarea" ? (
                      <textarea id={f.k} name={f.k} rows={3} defaultValue={s[f.k]} className="input" />
                    ) : (
                      <input id={f.k} name={f.k} type={f.type === "number" ? "number" : "text"} defaultValue={s[f.k]} className="input" />
                    )}
                    {f.hint && <p className="hint">{f.hint}</p>}
                  </div>
                )
              )}
            </div>
          </Panel>
        ))}
        <SubmitButton>Enregistrer les paramètres</SubmitButton>
      </ActionForm>
    </div>
  );
}
