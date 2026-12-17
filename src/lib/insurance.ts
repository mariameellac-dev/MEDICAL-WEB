/** Assurances acceptées par la clinique (formulaire de rendez-vous). */
export const INSURERS = [
  "ANKARA", "AXA", "CHORUS GESTION CI", "CNAPS", "FPEF", "GGA", "HEBRON", "IIPS", "MAECI", "MEEMCI", "MUGEFCI",
  "MUPPEMENET-CI", "MUTNET-CI", "NISSI ASSURANCE", "NOVELIA", "ODYSSEY", "OLÉA CI", "SÉRÉNITY SA", "SIPROMED",
  "SOGEMAD", "SUSU ASSURANCE", "TRANSVIE VITALIS", "WTW",
] as const;

export const OTHER_INSURER = "Autre assurance";

/**
 * L'assurance déclarée est enregistrée en tête du motif du rendez-vous, sous une forme lisible
 * par le secrétariat et relisible par le programme : « [Assuré : AXA] motif » / « [Non assuré] motif ».
 */
export function withInsurance(reason: string | null | undefined, insured: "oui" | "non" | "", insurer: string) {
  const tag = insured === "oui" ? `[Assuré : ${insurer || "non précisé"}]` : insured === "non" ? "[Non assuré]" : "";
  return [tag, (reason ?? "").trim()].filter(Boolean).join(" ") || null;
}

/** Sépare l'assurance du motif pour l'affichage. */
export function readInsurance(reason: string | null | undefined): { insurance: string | null; insured: boolean | null; reason: string } {
  const m = /^\[(Assuré : ([^\]]*)|Non assuré)\]\s*/.exec(reason ?? "");
  if (!m) return { insurance: null, insured: null, reason: reason ?? "" };
  return { insurance: m[2] ? m[2] : "Non assuré", insured: !!m[2], reason: (reason ?? "").slice(m[0].length) };
}
