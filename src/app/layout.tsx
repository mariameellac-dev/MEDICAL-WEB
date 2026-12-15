import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Société Médicale de Songon", template: "%s | Société Médicale de Songon" },
  description: "Clinique à Songon : médecine générale 24 h/24, pédiatrie, ophtalmologie, cardiologie. Rendez-vous en ligne.",
  applicationName: "Société Médicale de Songon",
  icons: { icon: "/images/logo.png", apple: "/images/logo.png" },
  openGraph: { type: "website", locale: "fr_CI", siteName: "Société Médicale de Songon", images: ["/images/logo.png"] },
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
};

export const viewport: Viewport = {
  themeColor: "#b0287f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const ga = process.env.NEXT_PUBLIC_GA_ID;
  return (
    <html lang="fr" className={jakarta.variable}>
      <body>
        {children}
        {ga ? (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
            <Script id="ga4" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());
gtag('config','${ga}',{anonymize_ip:true,page_path:location.pathname.startsWith('/rendez-vous/gerer')?'/rendez-vous/gerer':location.pathname});`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
