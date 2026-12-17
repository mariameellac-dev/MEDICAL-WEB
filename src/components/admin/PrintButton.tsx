"use client";

import { IcPrinter } from "./icons";

/** Impression / « Enregistrer au format PDF » du navigateur (la barre latérale et les filtres sont masqués à l'impression). */
export function PrintButton({ label = "PDF / Imprimer" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-outline btn-sm">
      <IcPrinter size={16} /> {label}
    </button>
  );
}
