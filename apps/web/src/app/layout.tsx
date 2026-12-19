import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

function resolveMetadataBase(): URL {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured);
    } catch {
      // Fallback to canonical production domain
    }
  }
  return new URL("https://lamarin.zidworks.my.id");
}

const SITE_TITLE = "Latih Karir — Cari Lowongan Kerja Resmi 9 Portal Indonesia";
const SITE_DESCRIPTION =
  "Temukan lowongan kerja resmi terkurasi lintas jenjang dari 9 portal karier Indonesia, lengkap dengan AI CV Review, AI CV Builder ATS, dan pelacak lamaran pribadi.";

export const viewport: Viewport = {
  themeColor: "#C50000",
};

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  applicationName: "Latih Karir",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "192x192", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "Latih Karir",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/brand/lk-png/latihkarir-share-card-hd-1200.png",
        width: 1200,
        height: 630,
        alt: "Latih Karir — Agregator Lowongan Kerja & AI CV Review Indonesia",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/brand/lk-png/latihkarir-share-card-hd-1200.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="bg-cream text-ink font-sans antialiased overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-crimson focus:px-4 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white focus:shadow-crimson"
        >
          Langsung ke konten utama
        </a>
        {children}
      </body>
    </html>
  );
}
