/** Couleurs des statuts utilisables côté client (bordures du planning). */
export const STATUS_META: Record<string, { label: string; hex: string }> = {
  PENDING: { label: "En attente", hex: "#f59e0b" },
  CONFIRMED: { label: "Confirmé", hex: "#1f7cc4" },
  ARRIVED: { label: "Patient arrivé", hex: "#8b5cf6" },
  IN_CONSULTATION: { label: "En consultation", hex: "#0ea5e9" },
  HONORED: { label: "Terminé", hex: "#36a873" },
  REFUSED: { label: "Refusé", hex: "#6b7280" },
  CANCELLED: { label: "Annulé", hex: "#ef4444" },
  NO_SHOW: { label: "Patient absent", hex: "#f97316" },
};
