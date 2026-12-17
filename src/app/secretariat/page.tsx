import { redirect } from "next/navigation";

/** Adresse courte à donner au secrétariat : /secretariat */
export default function SecretariatShortcut() {
  redirect("/admin/login/secretariat");
}
