import { Suspense } from 'react';
import { RouteProgress } from '@/components/motion/RouteProgress';
import { PageTransition } from '@/components/motion/PageTransition';
import { SmoothScroll } from '@/components/motion/SmoothScroll';
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { AuthProvider } from "@/lib/AuthContext";
import { Navbar } from "@/components/Navbar";
import { WebVitalsReporter } from "@/components/WebVitalsReporter";
import { AttributionCapture } from "@/components/AttributionCapture";
import { StructuredData } from "@/components/StructuredData";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/seo";
import "./globals.css";

// Brand typeface (Brand Book: "Outfit. All the way."). Light for display,
// regular for headings and body, medium for labels and UI. Self-hosted (one
// variable file covering weights 300-700, latin subset, from Google Fonts
// under the SIL Open Font License, see ./fonts/OFL.txt), so a build never
// depends on downloading fonts: Cloud Build failed when it couldn't.
const outfit = localFont({
  src: "./fonts/outfit-latin-wght.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-outfit",
  display: "swap",
});

const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: SITE_NAME,
  url: SITE_URL,
  // Square, ≥112x112 per Google's own guidance for brand disambiguation in
  // search results — /apple-icon is the only existing asset that qualifies
  // (icon.tsx is 32x32, opengraph-image.tsx is a 1200x630 banner, neither fits).
  logo: `${SITE_URL}/apple-icon`,
  description: SITE_DESCRIPTION,
};

const WEBSITE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/blog?page={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} — Build fast. Check what ships.`,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'AI code review',
    'auditbench',
    'audit bench',
    'audit ai code',
    'ai code audit',
    'ai audit for code quality',
    'ai code security checklist',
    'secure code review',
    'secure code review checklist',
    'secure coding checklist',
    'secure coding practices checklist',
    'pull request review',
    'pull request approval',
    'merge request review',
    'repository scan',
    'static analysis',
    'file-level code review',
    'secret scanning',
    'dependency vulnerability scanning',
    'code quality checks',
    'ai code review tools for large codebases',
    'ai code quality checker',
    'ai audit pricing',
    'building and evaluating alignment auditing agents',
    'align auditor',
    'owasp top 10',
  ],
  authors: [{ name: SITE_NAME }],
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: `${SITE_NAME} — Build fast. Check what ships.`,
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} — Build fast. Check what ships.`,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#080808",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${outfit.variable} h-full antialiased`}>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        {/* Google AdSense: site verification and ads. Kept as a plain <script>
            (not next/script) so it is in the server-rendered <head>, where
            AdSense's crawler looks for it. Allowed by the CSP in next.config.ts. */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7629892367786352"
          crossOrigin="anonymous"
        />
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-FEK7GDD0FH"
          strategy="afterInteractive"
        />
        <Script id="google-tag" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){window.dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-FEK7GDD0FH');
            gtag('config', 'AW-18620120757');
          `}
        </Script>
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <StructuredData data={[ORGANIZATION_SCHEMA, WEBSITE_SCHEMA]} />
        <WebVitalsReporter />
        <AttributionCapture />
        {/* Motion: top loading bar, page enter transition, smooth scroll. */}
        <Suspense fallback={null}>
          <RouteProgress />
        </Suspense>
        <PageTransition />
        <SmoothScroll />
        <AuthProvider>
          <Navbar />
          <main data-site-main className="flex-1">
            {children}
          </main>
        </AuthProvider>
      </body>
    </html>
  );
}
