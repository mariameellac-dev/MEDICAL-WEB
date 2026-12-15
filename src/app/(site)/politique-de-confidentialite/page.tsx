import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { PageHero } from "@/components/site/ui";

export const metadata: Metadata = { title: "Politique de confidentialité", alternates: { canonical: "/politique-de-confidentialite" } };

export default async function PrivacyPage() {
  const s = await getSettings();
  return (
    <>
      <PageHero title="Politique de confidentialité" crumbs={[{ href: "/politique-de-confidentialite", label: "Politique de confidentialité" }]} />
      <div className="prose-article container-page max-w-3xl py-10">
        <p>
          La {s.clinicName} attache une grande importance à la protection de vos données personnelles, conformément à la loi ivoirienne
          n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel.
        </p>
        <h2>Responsable du traitement</h2>
        <p>{s.clinicName}, {s.address}. Contact : {s.email}.</p>
        <h2>Données collectées</h2>
        <p>Lors d&apos;une prise de rendez-vous, nous collectons uniquement :</p>
        <ul>
          <li>vos nom et prénom ;</li>
          <li>votre numéro de téléphone ;</li>
          <li>votre adresse email (facultative) ;</li>
          <li>le motif de consultation, en texte libre (facultatif).</li>
        </ul>
        <p>Aucun dossier médical ni aucune donnée de santé détaillée n&apos;est enregistré sur ce site.</p>
        <h2>Finalités</h2>
        <ul>
          <li>gérer votre rendez-vous (confirmation, rappel la veille, annulation ou report) ;</li>
          <li>répondre à vos messages envoyés par le formulaire de contact ;</li>
          <li>établir des statistiques anonymes de fréquentation.</li>
        </ul>
        <h2>Base légale</h2>
        <p>Votre consentement, recueilli par la case à cocher du formulaire de rendez-vous.</p>
        <h2>Destinataires</h2>
        <p>
          Vos données sont accessibles uniquement au personnel habilité de la clinique (secrétariat et administration), au moyen de comptes
          individuels sécurisés. Les messages sont acheminés par nos prestataires techniques (email, WhatsApp Business de Meta, SMS) qui
          n&apos;en font aucun autre usage. Aucune donnée n&apos;est vendue ni transmise à des fins publicitaires.
        </p>
        <h2>Durée de conservation</h2>
        <p>
          Les rendez-vous passés sont automatiquement anonymisés après {s.purgeMonths} mois. Les messages de contact sont supprimés après
          le même délai.
        </p>
        <h2>Mesure d&apos;audience</h2>
        <p>
          Le site utilise Google Analytics 4 pour mesurer la fréquentation de manière agrégée. Aucune donnée vous identifiant (nom,
          téléphone, email, motif) n&apos;est transmise à cet outil.
        </p>
        <h2>Sécurité</h2>
        <p>
          Connexion chiffrée (HTTPS), mots de passe chiffrés, accès restreint par rôle, journal des actions et sauvegardes quotidiennes.
        </p>
        <h2>Vos droits</h2>
        <p>
          Vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;opposition et de suppression de vos données. Pour l&apos;exercer, écrivez à{" "}
          {s.email} ou appelez le {s.phone}. Vous pouvez également saisir l&apos;Autorité de protection des données (ARTCI).
        </p>
        <p><em>Document à faire valider par la clinique avant mise en ligne.</em></p>
      </div>
    </>
  );
}
