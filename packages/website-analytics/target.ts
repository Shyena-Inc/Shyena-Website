type Settings = {
  mode?: string;
  productionContainer?: string;
  productionMeasurement?: string;
  testContainer?: string;
  testMeasurement?: string;
  testOrigin?: string;
};

export type AnalyticsTarget = { container: string; measurement: string; origin: string };

function isContainer(value?: string): value is string {
  return !!value && /^GTM-[A-Z0-9]+$/.test(value);
}

function isMeasurement(value?: string): value is string {
  return !!value && /^G-[A-Z0-9]+$/.test(value);
}

export function selectAnalyticsTarget(productionOrigin: string, settings: Settings): AnalyticsTarget | undefined {
  if (settings.mode === "production" && isContainer(settings.productionContainer) && isMeasurement(settings.productionMeasurement)) {
    return { container: settings.productionContainer, measurement: settings.productionMeasurement, origin: productionOrigin };
  }
  if (settings.mode !== "test" || !isContainer(settings.testContainer) ||
      settings.testContainer === settings.productionContainer || !isMeasurement(settings.testMeasurement) ||
      settings.testMeasurement === settings.productionMeasurement || !settings.testOrigin) return;

  try {
    const origin = new URL(settings.testOrigin);
    if (origin.origin !== settings.testOrigin || origin.origin === productionOrigin ||
        origin.hostname === "shyenasec.com" || origin.hostname.endsWith(".shyenasec.com") ||
        !["https:", "http:"].includes(origin.protocol)) return;
    if (origin.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) return;
    return { container: settings.testContainer, measurement: settings.testMeasurement, origin: origin.origin };
  } catch {
    return;
  }
}
