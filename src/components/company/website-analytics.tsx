"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { publicPath, shyenaAnalytics, type AnalyticsTarget, type ContentGroup } from "@shyena/website-analytics";

function contentGroup(path: string): ContentGroup {
  if (path === "/blog") return "blog";
  if (path.startsWith("/blog/")) return "article";
  if (path === "/contact") return "contact";
  if (path === "/products" || path.startsWith("/products/")) return "product";
  if (path === "/privacy" || path === "/terms") return "legal";
  return "marketing";
}

export function WebsiteAnalytics({ target, paths }: { target: AnalyticsTarget; paths: string[] }) {
  const pathname = usePathname();

  useEffect(() => {
    const path = publicPath(pathname);
    shyenaAnalytics.visit(target, paths.includes(path) ? { path, group: contentGroup(path) } : undefined);
  }, [pathname, paths, target]);

  return null;
}
