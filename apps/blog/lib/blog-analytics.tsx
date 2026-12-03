"use client";

import { useEffect } from "react";
import { selectAnalyticsTarget, shyenaAnalytics } from "@shyena/website-analytics";

const target = selectAnalyticsTarget("https://shyenasec.com", {
  mode: process.env.NEXT_PUBLIC_ANALYTICS_MODE,
  productionContainer: process.env.NEXT_PUBLIC_GTM_CONTAINER_ID,
  productionMeasurement: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
  testContainer: process.env.NEXT_PUBLIC_GTM_TEST_CONTAINER_ID,
  testMeasurement: process.env.NEXT_PUBLIC_GA4_TEST_MEASUREMENT_ID,
  testOrigin: process.env.NEXT_PUBLIC_ANALYTICS_TEST_ORIGIN,
});

export function BlogAnalytics({ path }: { path: string }) {
  useEffect(() => {
    if (target) shyenaAnalytics.visit(target, { path, group: path === "/blog" ? "blog" : "article" });
  }, [path]);

  return null;
}
