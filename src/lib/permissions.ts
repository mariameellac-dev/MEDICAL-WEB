/** Rôles et permissions du back-office. Vérifiés côté serveur (requirePerm) ; l'interface ne fait que masquer. */

export const ROLES = {
  SUPERADMIN: "Super administrateur",
  ADMIN: "Administrateur",
  SECRETARY: "Secrétaire",
  DOCTOR: "Médecin",
} as const;
export type Role = keyof typeof ROLES;
export const ROLE_KEYS = Object.keys(ROLES) as Role[];

export const PERMISSIONS = {
  dashboard: "Tableau de bord",
  appointments: "Rendez-vous",
  patients: "Patients",
  planning: "Planning et blocages",
  doctors: "Médecins (gestion des fiches)",
  doctorsView: "Médecins (consultation et créneaux)",
  specialties: "Spécialités",
  services: "Services et consultations",
  messages: "Messages et demandes",
  content: "Actualités, avis et référencement",
  reports: "Rapports et statistiques",
  users: "Utilisateurs et rôles",
  settings: "Paramètres (complets)",
  clinicSettings: "Paramètres courants (coordonnées, horaires, durées, notifications)",
  logs: "Journal d'activité",
} as const;
export type Perm = keyof typeof PERMISSIONS;
export const PERM_KEYS = Object.keys(PERMISSIONS) as Perm[];

export const ROLE_PERMS: Record<Role, Perm[]> = {
  SUPERADMIN: PERM_KEYS,
  ADMIN: ["dashboard", "appointments", "patients", "planning", "doctors", "doctorsView", "specialties", "services", "messages", "content", "reports", "clinicSettings", "logs"],
  SECRETARY: ["dashboard", "appointments", "patients", "planning", "doctorsView", "messages", "clinicSettings"],
  DOCTOR: ["dashboard", "appointments", "planning"],
};

export const ROLE_HINTS: Record<Role, string> = {
  SUPERADMIN: "Accès complet, y compris utilisateurs et paramètres.",
  ADMIN: "Médecins, patients, rendez-vous et contenus.",
  SECRETARY: "Patients et rendez-vous, sans paramètres sensibles.",
  DOCTOR: "Son planning et ses rendez-vous uniquement.",
};

/** Modules jamais accessibles à un rôle, même avec des droits personnalisés (Site public interdit à la secrétaire). */
export const ROLE_FORBIDDEN: Record<Role, Perm[]> = {
  SUPERADMIN: [],
  ADMIN: [],
  SECRETARY: ["content"],
  DOCTOR: ["content"],
};

export function isRole(r: string): r is Role {
  return r in ROLES;
}

/** Permissions effectives : liste personnalisée si définie, sinon celles du rôle. */
export function effectivePerms(role: string, custom: string): Perm[] {
  const r: Role = isRole(role) ? role : "SECRETARY";
  if (r === "SUPERADMIN") return PERM_KEYS;
  const list = custom
    .split(",")
    .map((x) => x.trim())
    .filter((x): x is Perm => x in PERMISSIONS);
  return (list.length ? list : ROLE_PERMS[r]).filter((p) => !ROLE_FORBIDDEN[r].includes(p));
}
