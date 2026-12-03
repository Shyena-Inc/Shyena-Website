import { selectAnalyticsTarget } from "@shyena/website-analytics";

const releaseBranch = process.env.NEXT_PUBLIC_ANALYTICS_RELEASE;
const cloudflareBranch = process.env.CF_PAGES_BRANCH;
const mode = process.env.NEXT_PUBLIC_ANALYTICS_MODE;

export const analyticsTarget = selectAnalyticsTarget("https://shyenasec.com", {
  mode: mode === "production" && cloudflareBranch && cloudflareBranch !== releaseBranch ? undefined : mode,
  productionContainer: process.env.NEXT_PUBLIC_GTM_CONTAINER_ID,
  productionMeasurement: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
  testContainer: process.env.NEXT_PUBLIC_GTM_TEST_CONTAINER_ID,
  testMeasurement: process.env.NEXT_PUBLIC_GA4_TEST_MEASUREMENT_ID,
  testOrigin: process.env.NEXT_PUBLIC_ANALYTICS_TEST_ORIGIN,
});
