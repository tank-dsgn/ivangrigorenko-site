import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/pages";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      // the menu pages carry noindex (lib/metadata.ts); closed here, a robot would never read it
      allow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
