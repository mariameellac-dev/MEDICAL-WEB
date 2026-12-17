import { redirect } from "next/navigation";

/** Ancienne adresse : les blocages sont désormais dans Planning. */
export default function OldBlocksPage() {
  redirect("/admin/planning/blocages");
}
