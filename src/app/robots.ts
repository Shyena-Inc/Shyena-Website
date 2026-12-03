import type { MetadataRoute } from "next";

import { siteConfig } from "@/lib/site-config";

export const dynamic = "force-static";

const BASE = siteConfig.url;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: process.env.NEXT_PUBLIC_BLOG_WORKER_ENABLED === "true"
      ? [`${BASE}/sitemap.xml`, `${BASE}/blog/sitemap.xml`]
      : `${BASE}/sitemap.xml`,
  };
}
