import { redirect } from "next/navigation";

/** Ancien « Export CSV mensuel » : remplacé par Rapports (CSV, Excel, PDF). */
export default function ExportPage() {
  redirect("/admin/rapports");
}
