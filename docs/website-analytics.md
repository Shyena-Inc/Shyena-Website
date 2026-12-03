# Shyena website analytics release

Google Tag Manager is the only loader for Google Analytics 4. The public website and blog share a consent choice at `https://shyenasec.com`. Each product hostname will collect its own choice. Leave production tracking off until the Shyena-owned accounts, tagging configuration, and staging network checks have been verified.

## Configure the Google accounts

1. Identify Shyena's production GTM web container, GA4 property and marketing web stream. Record their IDs and the live GTM version in the release ticket. Export the current container and make the changes in a named workspace. Check the existing tags, Google tag destinations and website scripts for parallel GA4 collection. Use a separate GTM web container and GA4 property for testing. [GTM container export](https://support.google.com/tagmanager/answer/6106997) · [Google tag management](https://support.google.com/analytics/answer/12329709)
2. Turn off Enhanced measurement in the marketing stream, including history-based page changes, outbound clicks and form interactions. Disable advertising destinations, Google Signals and user-provided data collection for this setup. Enable email redaction and list known sensitive query keys, including `email`, `name`, `message`, `token`, `password` and `_gl`. Requests still need to meet the application's URL and payload rules. [Enhanced measurement](https://support.google.com/analytics/answer/9216061) · [Data redaction](https://support.google.com/analytics/answer/13544947)
3. Configure a Google tag for the environment's GA4 measurement ID. Use `send_page_view=false`, `allow_google_signals=false` and `allow_ad_personalization_signals=false`. Set `page_location` and `page_referrer` from the corresponding data-layer variables. Set `campaign_source`, `campaign_medium` and `campaign_name` from the allowlisted initial page-view fields. Use **Once per page** for this tag. Withhold its setup until a Shyena page-view event supplies the sanitized context. Use that tag as the setup tag for the three GA4 event tags below and require successful setup. Leave built-in All Pages and History Change triggers disconnected. In particular, verify a load with an empty safe referrer and unapproved campaign query sends neither the raw referrer nor the campaign string. [Google tag configuration fields](https://developers.google.com/analytics/devguides/collection/ga4/reference/config) · [Tag sequencing](https://support.google.com/tagmanager/answer/6238868)
4. Add version 2 data-layer variables for the fields below and `shyena_analytics_consent`. Use exact-match Custom Event triggers with **Page Hostname** matching the approved hostname for this container and **shyena_analytics_consent** equaling `granted`. Add `analytics_storage` as a required additional consent check to the Google tag and each GA4 event tag. Pass `page_location` and `page_referrer` on each event to preserve sanitized page context on client navigation. Set the GA4 event tags to **Once per event**. [Custom event triggers](https://support.google.com/tagmanager/answer/7679219) · [GA4 event tags](https://support.google.com/tagmanager/answer/13034206)

| Data-layer event | GA4 event | Fields besides `page_location` and `page_referrer` |
| --- | --- | --- |
| `shyena_page_view` | `page_view` | `site_id`, `content_group` and, on the first view when approved, `campaign_source`, `campaign_medium`, `campaign_name` |
| `shyena_product_outbound_click` | `product_outbound_click` | `site_id`, `product_id` |
| `shyena_generate_lead` | `generate_lead` | `site_id`, `form_id` |

The campaign fields originate from the version-controlled registry in the shared analytics package. Approve each complete tuple before publishing campaign links. Paths and referrers in events exclude query strings and fragments. A full document load records only the original referrer origin. A client-side navigation records the previous approved page URL. The first measured view uses the referrer origin. Client navigation uses the previous measured page URL. A confirmed inquiry is a successful submission from the approved endpoint. Form attempts, mail links and product clicks have no lead value.

### Consent Initialization template

In **Templates → Tag Templates**, create **Shyena analytics consent**. Add a drop-down field named `mode`, with values `initialize` and `update`. Paste [the template source](gtm/shyena-consent-template.js.txt) in the Code tab. Set these permissions:

- **Accesses consent state** with Write permission on `analytics_storage`, `ad_storage`, `ad_user_data` and `ad_personalization`.
- **Reads data layer** only for `shyena_analytics_consent`.

Create two tags from the template. Set the first to `initialize` and trigger it on **Consent Initialization** for this environment's hostname. Set the second to `update` and trigger it on the exact custom event `shyena_consent_update` on the same hostname. The update tag must run on both grant and withdrawal. Leave additional consent requirements off for both template instances. Keep the template free of network permissions.

Basic consent mode keeps GTM unloaded before opt-in. In the consented document, the template sets defaults before ordinary tags run. The application's `shyena_consent_update` event grants analytics before the queued first page view. The sandbox API applies that change before the remaining events in the queue. The application sends a denied update during withdrawal when GTM is already loaded. Confirm actual network behavior across that transition before rollout. [Google's consent template guide](https://developers.google.com/tag-platform/tag-manager/templates/consent-apis) · [Consent API ordering](https://developers.google.com/tag-platform/tag-manager/templates/api#updateconsentstate)

### Prepare reports

- In GA4 **Admin → Custom definitions**, register event-scoped dimensions for `site_id`, `product_id` and `form_id`. Use the built-in Content group, Session source / medium, Session campaign and Landing page dimensions. Mark `generate_lead` as the site's primary GA4 key event with **Once per event** counting. [Custom dimensions](https://support.google.com/analytics/answer/14240153) · [Key event counting](https://support.google.com/analytics/answer/13366706)
- In **Reports → Library**, create **Shyena marketing acquisition** from the Traffic acquisition report. Add Sessions and Key events, select `generate_lead` for the key event breakdown, and add Session source / medium, Session campaign and Landing page. Use Site ID in an exploration if the report's dimension picker does not offer it. Compare site visits and confirmed inquiries using one view or tab per Site ID. A session that visits multiple sites can appear under each site. Use the unsegmented Sessions total for portfolio totals. [Create a detail report](https://support.google.com/analytics/answer/13844077) · [GA4 dimension and metric compatibility](https://support.google.com/analytics/answer/11608978)
- Add a **Product discovery** detail report or exploration for Event count with `event_name` equal to `product_outbound_click`, broken down by Site ID and Product ID. Measure article readership using Views by Page path and screen class, filtered to the blog article content group. [GA4 events report](https://support.google.com/analytics/answer/12926615)
- In **Admin → Product links → Search Console Links**, link the verified Shyena Search Console property to the marketing web stream and publish the Search Console collection in Reports Library. Google requires GA4 Editor and verified Search Console ownership. Record the preceding 28 days of organic impressions, clicks and landing pages in Search Console and available organic sessions and confirmed inquiries in GA4. Label unavailable figures accordingly. [Search Console integration](https://support.google.com/analytics/answer/10737381)

## Environment setup

Copy the repository's `.env.example` to `.env.local` for the main site and `apps/blog/.env.example` to `apps/blog/.env.local` for the blog. Leave analytics fields blank for everyday local work. For the CMS, copy `apps/blog-cms/.env.example` to `apps/blog-cms/.dev.vars` and fill its two independent local secrets. Follow the [CMS README](../apps/blog-cms/README.md) for database and editor setup.

After the production Google container passes the release checks, set the following variables at build time for both the main site and the blog. The values here are placeholders.

```dotenv
NEXT_PUBLIC_ANALYTICS_MODE=production
NEXT_PUBLIC_GTM_CONTAINER_ID=GTM-YOURCONTAINER
NEXT_PUBLIC_GA4_MEASUREMENT_ID=G-YOURMEASUREMENT
```

- Find the GTM web container ID in **Tag Manager → Admin → Install Google Tag Manager**. [Google Tag Manager instructions](https://support.google.com/tagmanager/answer/17070049)
- Find the measurement ID in **Google Analytics → Admin → Data streams → Shyena web stream**. Use the same ID in the Google tag inside your GTM container. [GA4 measurement ID instructions](https://support.google.com/analytics/answer/12270356)
- On Cloudflare Pages, put the variables in **Settings → Variables and Secrets → Production** and set `NEXT_PUBLIC_ANALYTICS_RELEASE` to the configured production branch. Set the blog values in the environment that builds the Worker. Redeploy each app after changing its build variables. [Cloudflare Pages build variables](https://developers.cloudflare.com/pages/configuration/build-configuration/#environment-variables)

## Build settings

Set build-time variables separately for Cloudflare Pages and the blog Worker. [Pages environment example](../.env.example) · [Blog environment example](../apps/blog/.env.example) Leave `NEXT_PUBLIC_ANALYTICS_MODE` blank to disable a site. Set `test` with `NEXT_PUBLIC_GTM_TEST_CONTAINER_ID`, `NEXT_PUBLIC_GA4_TEST_MEASUREMENT_ID` and the exact `NEXT_PUBLIC_ANALYTICS_TEST_ORIGIN` for staging or localhost. Supply `NEXT_PUBLIC_GTM_CONTAINER_ID` and `NEXT_PUBLIC_GA4_MEASUREMENT_ID` to check that the test IDs differ. Production mode requires the two production IDs. Match each GA4 measurement ID to the single Google tag destination in the corresponding container. The browser disables that destination before reloading a withdrawn page.

Set `NEXT_PUBLIC_ANALYTICS_MODE=production` with both production IDs for each approved production build. Cloudflare Pages also checks `NEXT_PUBLIC_ANALYTICS_RELEASE` against the build branch. The application checks the browser origin and public route before loading GTM.

## Verify, version and release

1. Build the main site and blog staging adapters with the dedicated test container and test property. Check the network in a clean browser without Tag Assistant first. Confirm zero GTM or GA4 requests for no choice, decline, missing configuration or an excluded route. After grant, try a published article, back/forward navigation, a separate tab, refresh, a product link, one successful and one failed inquiry, and rapid repeat submission. Verify that unknown parameters, fragments, emails, form text and `_gl` are absent. Confirm withdrawal stops new Google requests across navigation and tabs. Use dummy form values and record request counts and destination IDs without retaining form bodies.
2. Use Tag Assistant on the test container and DebugView in the test property. Check denied defaults, analytics grant before the first GA4 hit, one page view for each completed navigation, one `generate_lead` per successful test submission, and no ad tag firing. Compare campaign dimensions for a registered tuple and a near-match. Verify the first page view, subsequent route activity and inquiries all use the test measurement ID. Verify the preview origin can't send to production even when consent is granted. [DebugView](https://support.google.com/analytics/answer/7201382)
3. After independent review, publish a named version from the Shyena GTM workspace. Save the new version, the previous version, and the reviewed test evidence in the release ticket. Publish the main site and blog first, with production settings applied independently to their builds. For a site rollback, clear its production GTM setting and redeploy that site. For a shared container rollback, use the previous known-good GTM version. If the prior version would enable overlapping or non-consented tags, disable the site configuration while correcting the workspace.
4. After 48 hours and seven days, compare consented sessions, page views by content group, product clicks and confirmed inquiries against the staging checklist and available baseline. Check missing values, event duplication, unexpected hostnames, referral changes and alert-worthy divergence from confirmed provider totals. GA4 only sees consented traffic and outcomes.

### Run the local browser regression

Install Python Playwright and Chromium, or use an installed Chromium-based browser via the `--channel` option. Start the main site on port 3012 and the blog app on port 3011. Run the proxy and the browser check in separate terminals. For both builds set mode to `test`, the test origin to `http://localhost:3010`, the test container ID to `GTM-SHYENATEST` and the test measurement ID to `G-SHYENATEST`. For the main site, set `NEXT_PUBLIC_FORMSPREE_FORM_ID=test-shyena`. These fixture IDs work only with the test's network intercepts. Use the blog's normal local D1 setup with at least one published article.

```shell
node scripts/analytics-test-proxy.mjs
python scripts/check-analytics.py
```

The local proxy serves both apps at one origin so they share one choice during the test. Playwright intercepts Google and Formspree requests, so the run does not use real accounts or send test inquiries. Use real Tag Assistant and DebugView afterward.

## Add the product sites individually

First record the production hostname and repo or verified deploy, exact public routes and exclusions, existing scripts and tags, and the success signal for any inquiry flow. The shared marketing container and stream may collect only approved public routes. Exclude authentication, account pages, security workflows and product data. An approved product can measure public visits before an inquiry integration is available.

| Product | Production pages checked | Source and rollout evidence |
| --- | --- | --- |
| SAFE | [Public homepage](https://safe.shyenasec.com/) | The [marketing site](https://github.com/Shyena-Inc/SAFE/tree/HEAD/website) links demo requests to email. Cloudflare Web Analytics was observed. Track the public page in its own release after reviewing existing telemetry. |
| SecYourScan | [Public homepage](https://secyourscan.shyenasec.com/) | The [marketing site](https://github.com/Shyena-Inc/secyourscan/tree/HEAD/site) links sales inquiries to email. Keep the email check and breach directory outside the analytics route allowlist. |
| SecYourFlow | [Public homepage and contact](https://secyourflow.shyenasec.com/contact) | The [public site](https://github.com/Shyena-Inc/secyourflow-official/tree/HEAD/apps/site) has a Web3Forms success branch and an email fallback. The deployed bundle had an unresolved access-key lookup. Verify the provider in staging before wiring a lead. |
| FlagForge | [Public homepage and contact](https://www.flagforgectf.com/contact) | The [repository](https://github.com/FlagForgeCTF/flagForge) has a contact form without a submission handler. The deployed page reached Google advertising and Cloudflare analytics endpoints before consent. Confirm deployment ownership and resolve the existing tags before adding GTM or the linker. |

No GTM or GA4 requests were observed on those inspected product pages. No production inquiry was sent. A mail link is outside the lead definition.

Check a consented main site to blog to product journey for session continuity. For approved Shyena subdomains, first verify the GA cookie scope and that each host still requires its own consent. For FlagForge, add an exact host to Google's cross-domain linker only after ownership, destination consent and redirects have been verified, including that the destination cannot load tags before its own opt-in. Verify the linker's session identifiers without copying `_gl` into event parameters. If the journey fails, leave linker integration off and report FlagForge traffic and confirmed inquiries independently of the outbound click. [Google cross-domain measurement](https://support.google.com/analytics/answer/10071811)

For the SEO baseline, retain the original questions for Google AI features and ChatGPT Search. Record the surface, date, locale, citations and the facts attributed to Shyena before release and at 30 and 60 days.

- What services does Shyena Technologies offer?
- What does a hardware VAPT engagement cover?
- What should a team prepare for an IoT device security review?
- How should a team scope an OT/ICS security assessment?
