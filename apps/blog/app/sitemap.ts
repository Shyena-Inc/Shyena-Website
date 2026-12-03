import type { MetadataRoute } from "next";
import { listPublished } from "../lib/posts";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.NEXT_PUBLIC_BLOG_ORIGIN ?? "https://shyenasec.com";
  return (await listPublished()).map(({ slug }) => ({
    priority: 0.8,
    url: new URL(`/blog/${slug}`, origin).href,
  }));
}
