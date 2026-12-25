import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Lexend } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import Navbar from "./components/Navbar";
import {
  getAuthNavMode,
  type AuthNavMode,
} from "./flags";
import PageTransition from "./components/PageTransition";
import Intro from "./components/Intro";
import SoundToggle from "./components/SoundToggle";
import StructuredData from "./components/StructuredData";
import UniversitiesPrefetcher from "./components/UniversitiesPrefetcher";
import { EVENT } from "./data/event";
import { CHAPTER_URL } from "./data/links";
import { SITE_NAME, SITE_URL } from "./lib/seo";
import { SITE_STRUCTURED_DATA } from "./lib/structured-data";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";

const lexend = Lexend({
  variable: "--font-lexend",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
});

// Dune Rise (Fontswan, SIL OFL 1.1 — see app/fonts/Dune_Rise-License.txt).
// Shipped unmodified; metrics pinned so every browser puts the baseline in the same place.
const duneRise = localFont({
  src: "./fonts/Dune_Rise.otf",
  variable: "--font-dune",
  display: "swap",
  declarations: [
    { prop: "ascent-override", value: "80%" },
    { prop: "descent-override", value: "20%" },
    { prop: "line-gap-override", value: "0%" },
  ],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

/* What every page falls back to. Public pages set their own through pageMetadata(). */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | 48-Hour Online Hackathon at Nirma University`,
    template: `%s | ${SITE_NAME}`,
  },
  description: EVENT.summary,
  authors: [{ name: EVENT.organiser, url: CHAPTER_URL }],
  creator: EVENT.organiser,
  publisher: EVENT.organiser,
  category: "technology",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0906",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const navMode: AuthNavMode = await getAuthNavMode();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM Context" />
        <StructuredData data={SITE_STRUCTURED_DATA} />
      </head>
      <body
        suppressHydrationWarning
        className={`${lexend.variable} ${duneRise.variable} ${plexMono.variable} antialiased font-sans`}
      >
        <Intro />
        <UniversitiesPrefetcher />
        <PageTransition />
        <Navbar authNavMode={navMode} />
        <SoundToggle />
        {children}
        {process.env.NODE_ENV === "production" && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
