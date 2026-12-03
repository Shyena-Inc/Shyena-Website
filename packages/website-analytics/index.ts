import * as consent from "vanilla-cookieconsent";
import { matchCampaign, type Campaign } from "./campaigns";
import type { AnalyticsTarget } from "./target";

export { selectAnalyticsTarget } from "./target";
export type { AnalyticsTarget } from "./target";

const preferences = "[data-analytics-preferences]";
const consentSyncKey = "shyena.analytics.v2";
const consentRevision = 1;

const productOrigins = new Map([
  ["https://safe.shyenasec.com", "safe"],
  ["https://secyourscan.shyenasec.com", "secyourscan"],
  ["https://secyourflow.shyenasec.com", "secyourflow"],
  ["https://www.flagforgectf.com", "flagforge"],
]);

type SiteId = "shyena" | "safe" | "secyourscan" | "secyourflow" | "flagforge";
export type ContentGroup = "marketing" | "product" | "contact" | "legal" | "blog" | "article";
type Page = { path: string; group: ContentGroup };
type PageContext = {
  site_id: SiteId;
  content_group: ContentGroup;
  page_location: string;
  page_referrer: string;
  campaign_source: string | null;
  campaign_medium: string | null;
  campaign_name: string | null;
};
type AnalyticsWindow = Window & {
  dataLayer?: Record<string, unknown>[];
};

export function publicPath(pathname: string) {
  return pathname.replace(/\/$/, "") || "/";
}

export function createAnalytics(siteId: SiteId) {
  let target: AnalyticsTarget | undefined;
  let page: Page | undefined;
  let context: PageContext | undefined;
  let initialCampaign: Campaign | undefined;
  let started = false;
  let allowed = false;
  let withdrawing = false;

  function push(data: Record<string, unknown>) {
    ((window as AnalyticsWindow).dataLayer ??= []).push(data);
  }

  function disableMeasurement(disabled: boolean) {
    const settings = target;
    if (settings) Reflect.set(window, `ga-disable-${settings.measurement}`, disabled);
  }

  function currentPage() {
    return target?.origin === window.location.origin && page?.path === publicPath(window.location.pathname)
      ? page
      : undefined;
  }

  function publishPage() {
    const active = currentPage();
    if (!active || !allowed || withdrawing) return;
    const location = new URL(active.path, window.location.origin).href;
    if (context?.page_location === location) return;

    context = {
      site_id: siteId,
      content_group: active.group,
      page_location: location,
      page_referrer: context?.page_location ?? referrerOrigin(),
      campaign_source: initialCampaign?.source ?? null,
      campaign_medium: initialCampaign?.medium ?? null,
      campaign_name: initialCampaign?.name ?? null,
    };
    initialCampaign = undefined;

    disableMeasurement(false);
    if (!started && target) {
      started = true;
      push({ shyena_analytics_consent: "granted" });
      push({ event: "gtm.js", "gtm.start": Date.now() });
      push({ event: "shyena_consent_update", shyena_analytics_consent: "granted" });
      const script = document.createElement("script");
      script.id = "shyena-gtm";
      script.src = `https://www.googletagmanager.com/gtm.js?id=${target.container}`;
      script.async = true;
      script.referrerPolicy = "no-referrer";
      document.head.append(script);
    }
    push({ ...context, event: "shyena_page_view" });
  }

  function referrerOrigin() {
    try {
      const url = new URL(document.referrer);
      return ["https:", "http:"].includes(url.protocol) ? url.origin : "";
    } catch {
      return "";
    }
  }

  function track(event: "shyena_product_outbound_click" | "shyena_generate_lead", fields: Record<string, string>) {
    if (!allowed || withdrawing || !currentPage() || !context) return;
    push({ ...context, campaign_source: null, campaign_medium: null, campaign_name: null, ...fields, event });
  }

  function stop() {
    allowed = false;
    disableMeasurement(true);
    if (started && !withdrawing) {
      withdrawing = true;
      push({ event: "shyena_consent_update", shyena_analytics_consent: "denied" });
      window.location.reload();
    }
  }

  function applyChoice() {
    if (consent.acceptedCategory("analytics")) {
      allowed = true;
      publishPage();
    } else {
      stop();
    }
  }

  function syncChoice() {
    if (!allowed) return;
    const saved = consent.getCookie();
    if (saved.revision !== consentRevision || !Array.isArray(saved.categories) || !saved.categories.includes("analytics")) {
      stop();
    }
  }

  function handleClick(event: MouseEvent) {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    if (event.type === "auxclick" && event.button !== 1) return;
    if (event.type === "click" && event.target.closest(preferences)) {
      consent.showPreferences();
      return;
    }
    if (siteId !== "shyena" || !allowed) return;
    const link = event.target.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    const product = productOrigins.get(link.origin);
    if (product) track("shyena_product_outbound_click", { product_id: product });
  }

  function initialize(config: AnalyticsTarget) {
    target = config;
    disableMeasurement(true);
    initialCampaign = matchCampaign(window.location.search);
    document.documentElement.setAttribute("data-shyena-analytics", "");
    document.addEventListener("click", handleClick);
    document.addEventListener("auxclick", handleClick);
    window.addEventListener("storage", (event) => {
      if (event.key === consentSyncKey || event.key === null) syncChoice();
    });
    window.addEventListener("pageshow", syncChoice);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncChoice();
    });

    void consent.run({
      revision: consentRevision,
      cookie: {
        name: `shyena_consent_${window.location.hostname.replace(/[^a-z0-9]/gi, "_")}`,
        domain: "",
        path: "/",
        sameSite: "Lax",
      },
      categories: {
        necessary: { enabled: true, readOnly: true },
        analytics: {
          autoClear: { cookies: [{ name: /^_ga(?:_|$)/ }] },
        },
      },
      onConsent: applyChoice,
      onChange: () => {
        try {
          localStorage.setItem(consentSyncKey, String(Date.now()));
        } catch {
          // Cookies remain the source of truth when storage is unavailable.
        }
        applyChoice();
      },
      guiOptions: {
        consentModal: { layout: "box", position: "bottom left", equalWeightButtons: true },
        preferencesModal: { equalWeightButtons: true },
      },
      language: {
        default: "en",
        translations: {
          en: {
            consentModal: {
              title: "Analytics cookies",
              description: "With your permission, we use Google Analytics to measure visits, product-link clicks, and completed inquiries.",
              acceptAllBtn: "Allow analytics",
              acceptNecessaryBtn: "Decline analytics",
              showPreferencesBtn: "Preferences",
            },
            preferencesModal: {
              title: "Analytics preferences",
              acceptAllBtn: "Allow analytics",
              acceptNecessaryBtn: "Decline analytics",
              savePreferencesBtn: "Save preferences",
              closeIconLabel: "Close preferences",
              sections: [
                { title: "Necessary cookies", description: "Remember your cookie choice.", linkedCategory: "necessary" },
                { title: "Analytics cookies", description: "Help Shyena measure how visitors use its public pages.", linkedCategory: "analytics" },
              ],
            },
          },
        },
      },
    }).catch(() => stop());
  }

  return {
    visit(config: AnalyticsTarget, nextPage: Page | undefined) {
      if (config.origin !== window.location.origin) return;
      page = nextPage;
      if (nextPage?.path !== publicPath(window.location.pathname)) {
        disableMeasurement(true);
        context = undefined;
        return;
      }
      if (!target) {
        initialize(config);
      } else {
        publishPage();
      }
    },
    confirmedContact() {
      if (siteId === "shyena" && page?.path === "/contact") {
        track("shyena_generate_lead", { form_id: "shyena_contact" });
      }
    },
  };
}

export const shyenaAnalytics = createAnalytics("shyena");
