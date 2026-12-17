import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

/** GET /api/v1 : index de l'API REST de la clinique. Heures au format Africa/Abidjan (UTC+0). */
export function GET() {
  return json({
    name: "API Clinique Société Médicale de Songon",
    version: "1",
    errors: "{ error: { code, message, fields? } } avec le code HTTP adapté (400, 401, 403, 404, 409, 422, 429, 500)",
    public: {
      "GET /api/v1/specialites": "Spécialités publiées",
      "GET /api/v1/medecins?specialite=": "Médecins actifs",
      "GET /api/v1/services?specialite=": "Prestations publiées",
      "GET /api/v1/disponibilites?medecin=&du=&jours=": "Créneaux libres réservables",
      "GET /api/v1/jeton": "Jeton anti-robot pour la réservation",
      "POST /api/v1/rendez-vous": "Réserver (201, 409 si le créneau est pris)",
      "GET /api/v1/rendez-vous/{token}": "Consulter son rendez-vous",
      "PATCH /api/v1/rendez-vous/{token}": "Annuler ou reporter { action: annuler | reporter, startAt }",
      "DELETE /api/v1/rendez-vous/{token}": "Annuler",
    },
    admin: {
      auth: "Session du back-office (cookie) et permissions du rôle",
      "GET /api/v1/admin/rendez-vous": "Liste filtrée et paginée",
      "GET /api/v1/admin/rendez-vous/{id}": "Détail",
      "PATCH /api/v1/admin/rendez-vous/{id}": "Confirmer, refuser/annuler, statut, report",
    },
  });
}
