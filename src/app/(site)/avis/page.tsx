import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { issueFormToken } from "@/lib/antibot";
import { formatDayMonth } from "@/lib/time";
import { PageHero } from "@/components/site/ui";
import { ReviewForm, SurveyForm } from "./FeedbackForms";

export const generateMetadata = () =>
  pageMetadata("/avis", { title: "Votre avis", description: "Enquête de satisfaction et avis des patients de la Société Médicale de Songon." });

export default async function FeedbackPage() {
  const [services, reviews] = await Promise.all([
    db.specialty.findMany({ where: { published: true }, orderBy: { order: "asc" }, select: { name: true } }),
    db.review.findMany({ where: { visible: true }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);

  return (
    <>
      <PageHero
        eyebrow="Votre avis"
        title="Votre avis compte"
        intro="Dites-nous en un clic comment s'est passée votre visite, et laissez un commentaire après votre consultation."
        crumbs={[{ href: "/avis", label: "Votre avis" }]}
      />
      <div className="container-page grid gap-10 py-12 lg:grid-cols-2">
        <section aria-labelledby="h-survey" className="min-w-0">
          <h2 id="h-survey" className="text-2xl">Enquête de satisfaction</h2>
          <p className="mt-2 mb-5 text-muted">Anonyme et rapide. En cas de plainte, la direction est prévenue.</p>
          <SurveyForm token={issueFormToken()} services={services.map((s) => s.name)} />
        </section>
        <section aria-labelledby="h-review" className="min-w-0">
          <h2 id="h-review" className="text-2xl">Avis patient</h2>
          <p className="mt-2 mb-5 text-muted">Partagez votre expérience après votre consultation.</p>
          <ReviewForm token={issueFormToken()} />
        </section>
      </div>

      {reviews.length > 0 && (
        <section aria-labelledby="h-reviews" className="bg-royal-50/60 py-12">
          <div className="container-page">
            <h2 id="h-reviews" className="text-2xl">Ils nous ont fait confiance</h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id} className="card p-5">
                  <p aria-label={`${r.rating} sur 5`} className="text-lg text-sun-500">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></p>
                  <p className="mt-2 text-royal-900">« {r.text} »</p>
                  <p className="mt-3 text-sm font-semibold text-muted">{r.author} · {formatDayMonth(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
