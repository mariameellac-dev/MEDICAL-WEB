import { redirect } from "next/navigation";

/** Ancienne page « Horaires et avis » : horaires → Paramètres, avis → Avis patients. */
export default function ContentsPage() {
  redirect("/admin/parametres?section=horaires");
}
