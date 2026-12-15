import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { PageHero } from "@/components/site/ui";

export const metadata: Metadata = { title: "Mentions légales", alternates: { canonical: "/mentions-legales" } };

export default async function LegalPage() {
  const s = await getSettings();
  return (
    <>
      <PageHero title="Mentions légales" crumbs={[{ href: "/mentions-legales", label: "Mentions légales" }]} />
      <div className="prose-article container-page max-w-3xl py-10">
        <h2>Éditeur du site</h2>
        <p>
          {s.clinicName}
          <br />
          {s.address}
          <br />
          Téléphone : {s.phone} – Email : {s.email}
          <br />
          Forme juridique, capital, RCCM et numéro de compte contribuable : <em>[à compléter par la clinique]</em>
          <br />
          Directeur de la publication : <em>[à compléter]</em>
        </p>
        <h2>Conception et réalisation</h2>
        <p>Digi-Pro.</p>
        <h2>Hébergement</h2>
        <p><em>[Nom, adresse et téléphone de l&apos;hébergeur – à compléter à la mise en ligne]</em></p>
        <h2>Propriété intellectuelle</h2>
        <p>
          Les textes, logos et photographies de ce site sont la propriété de la {s.shortName} ou de leurs auteurs. Toute reproduction
          sans autorisation est interdite.
        </p>
        <h2>Informations médicales</h2>
        <p>
          Les conseils publiés sur ce site sont fournis à titre d&apos;information générale et ne remplacent pas une consultation médicale.
          En cas d&apos;urgence, appelez le {s.emergencyPhone} ou présentez-vous à la clinique.
        </p>
        <h2>Données personnelles</h2>
        <p>Voir notre politique de confidentialité.</p>
      </div>
    </>
  );
}
