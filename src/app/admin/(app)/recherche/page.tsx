import { redirect } from "next/navigation";

/** Ancienne page de recherche : remplacée par la recherche globale de l'en-tête et les filtres des rendez-vous. */
export default function SearchPage() {
  redirect("/admin/rendez-vous?quand=tous");
}
