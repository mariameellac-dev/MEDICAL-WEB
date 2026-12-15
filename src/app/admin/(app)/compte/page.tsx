import { requireUser } from "@/lib/auth";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/ActionForm";
import { changeOwnPasswordAction } from "../../actions/auth";

export default async function AccountPage() {
  const me = await requireUser();
  return (
    <div className="max-w-md">
      <AdminHeader title="Mon compte" intro={`${me.name} · ${me.email}`} />
      <Panel title="Changer mon mot de passe">
        <ActionForm action={changeOwnPasswordAction} className="space-y-4" resetOnSuccess>
          <div><label htmlFor="cur" className="label">Mot de passe actuel</label><input id="cur" name="current" type="password" autoComplete="current-password" required className="input" /></div>
          <div><label htmlFor="new" className="label">Nouveau mot de passe</label><input id="new" name="next" type="password" autoComplete="new-password" minLength={10} required className="input" /><p className="hint">10 caractères minimum.</p></div>
          <div><label htmlFor="conf" className="label">Confirmer</label><input id="conf" name="confirm" type="password" autoComplete="new-password" required className="input" /></div>
          <SubmitButton>Modifier</SubmitButton>
        </ActionForm>
      </Panel>
    </div>
  );
}
