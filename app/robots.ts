import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/seo";

/* One rule for every crawler, AI assistants included. The portal and /admin say
   "noindex" on the page itself, which only works if crawlers may open them. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
