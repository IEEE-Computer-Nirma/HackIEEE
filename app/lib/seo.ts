import type { Metadata } from "next";

export const SITE_NAME = "HackIEEE 2027";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://hack.ieeenirma.org")
).replace(/\/+$/, "");

/** Turns a path on this site into a full address. Other links stay as they are. */
export const absoluteUrl = (href: string) => (href.startsWith("/") ? SITE_URL + href.replace(/^\/$/, "") : href);

export const OG_IMAGE = {
  url: "/og-image.png",
  width: 1200,
  height: 630,
  alt: "hackieee: people, idea, possibility. A planet rising over desert dunes.",
};

/** Keeps pages that need an account out of search results. */
export const NO_INDEX: Metadata["robots"] = { index: false, follow: false };

/**
 * Everything a public page tells search engines and link previews. The root layout
 * sets none of this on purpose: Next.js passes a layout's `openGraph` and `alternates`
 * down as they are, so every page would be shared, and indexed, as the home page.
 */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: SITE_NAME,
      locale: "en_IN",
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [OG_IMAGE.url],
    },
  };
}
