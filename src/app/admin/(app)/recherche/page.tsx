import { requireUser } from "@/lib/auth";
import { AdminHeader } from "@/components/admin/ui";
import { SearchBox } from "./SearchBox";

export default async function SearchPage() {
  await requireUser();
  return (
    <div className="max-w-4xl">
      <AdminHeader title="Rechercher un rendez-vous" intro="Par nom, prénom ou numéro de téléphone." />
      <SearchBox />
    </div>
  );
}
