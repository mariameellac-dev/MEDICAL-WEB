import Link from "next/link";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";

export const dynamic = "force-dynamic";

export default function RootNotFound() {
  return (
    <>
      <Header />
      <main className="container-page flex min-h-[50vh] flex-col items-center justify-center py-16 text-center">
        <p className="eyebrow">Erreur 404</p>
        <h1 className="mt-2 text-3xl">Page introuvable</h1>
        <p className="mt-3 max-w-md text-muted">Cette page n&apos;existe pas ou a été déplacée.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary">Retour à l&apos;accueil</Link>
          <Link href="/rendez-vous" className="btn-outline">Prendre rendez-vous</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
