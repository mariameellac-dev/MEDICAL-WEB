/** Libellés partagés (serveur et client). */
export const STATUS_LABELS: Record<string, string> = {
  PENDING: "En attente",
  CONFIRMED: "Confirmé",
  ARRIVED: "Patient arrivé",
  IN_CONSULTATION: "En consultation",
  HONORED: "Terminé",
  REFUSED: "Refusé",
  CANCELLED: "Annulé",
  NO_SHOW: "Patient absent",
};

/** Statuts qui libèrent le créneau. */
export const CLOSED_STATUSES = ["CANCELLED", "REFUSED"];

export const MESSAGE_STATUS: Record<string, { label: string; tone: "blue" | "amber" | "green" | "gray" }> = {
  NEW: { label: "Nouveau", tone: "blue" },
  IN_PROGRESS: { label: "En cours", tone: "amber" },
  DONE: { label: "Traité", tone: "green" },
  ARCHIVED: { label: "Archivé", tone: "gray" },
};

export const REVIEW_STATUS: Record<string, { label: string; tone: "amber" | "green" | "red" }> = {
  PENDING: { label: "À modérer", tone: "amber" },
  APPROVED: { label: "Validé", tone: "green" },
  REJECTED: { label: "Refusé", tone: "red" },
};

export const BLOCK_KINDS: Record<string, string> = {
  BLOCK: "Créneau bloqué",
  BREAK: "Pause",
  LEAVE: "Congé / absence",
  HOLIDAY: "Jour férié",
  CLOSURE: "Fermeture exceptionnelle",
};

export const AUDIT_ACTIONS: Record<string, string> = {
  CREATE: "Création",
  UPDATE: "Modification",
  DELETE: "Suppression",
  CANCEL: "Annulation",
  STATUS: "Changement de statut",
  LOGIN: "Connexion",
  LOGIN_FAIL: "Échec de connexion",
  LOGOUT: "Déconnexion",
  PERMISSIONS: "Droits modifiés",
  CRON: "Tâche automatique",
  EXPORT: "Export",
};

export const AUDIT_ENTITIES: Record<string, string> = {
  Appointment: "Rendez-vous",
  Patient: "Patient",
  Doctor: "Médecin",
  Specialty: "Spécialité",
  Service: "Service",
  Unavailability: "Blocage",
  ContactMessage: "Message",
  Article: "Article",
  Review: "Avis",
  User: "Utilisateur",
  Settings: "Paramètres",
  PageSeo: "Référencement",
  ServiceHours: "Horaires",
  Reminder: "Rappels",
  Purge: "Purge",
  Session: "Session",
};
