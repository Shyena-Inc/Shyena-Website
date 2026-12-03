"""Verify browser behavior with GTM and Formspree intercepted. No real hits are sent."""

import argparse
import json
import re

from playwright.sync_api import expect, sync_playwright


GTM = re.compile(r"https://www\.googletagmanager\.com/gtm\.js")
COLLECT = re.compile(r"https://www\.google-analytics\.com/g/collect")
expect.set_options(timeout=15000)
GOOGLE = re.compile(r"https?://[^/]*(?:google-analytics|googletagmanager|doubleclick|googleadservices)\.")
MOCK_GTM = """
(() => {
  const layer = window.dataLayer;
  let granted = false;
  function observe(entry) {
    if (entry.event === "shyena_consent_update") {
      granted = entry.shyena_analytics_consent === "granted";
    }
    if (!granted || !/^shyena_(page_view|generate_lead|product_outbound_click)$/.test(entry.event)) return;
    if (window["ga-disable-G-SHYENATEST"]) return;
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(entry)) {
      if (value != null) params.set(key, value);
    }
    void fetch("https://www.google-analytics.com/g/collect?" + params, { mode: "no-cors", keepalive: true });
  }
  layer.forEach(observe);
  const append = layer.push.bind(layer);
  layer.push = (...items) => {
    const length = append(...items);
    items.forEach(observe);
    return length;
  };
})();
"""


def events(page, name):
    return page.evaluate(
        "(name) => (window.dataLayer || []).filter((entry) => entry.event === name)",
        name,
    )


def wait_for_events(page, name, count):
    page.wait_for_function(
        "([name, count]) => (window.dataLayer || []).filter(e => e.event === name).length === count",
        arg=[name, count],
    )
    return events(page, name)


def verify(args):
    network = []
    form_results = []
    attempts = []

    def intercept_google(route):
        network.append(route.request.url)
        if GTM.match(route.request.url):
            route.fulfill(content_type="application/javascript", body=MOCK_GTM)
        else:
            route.fulfill(status=204)

    def intercept_form(route):
        attempts.append(route.request.method)
        status = form_results.pop(0)
        route.fulfill(status=status, json={"ok": status == 200})

    def configure(context):
        context.route(GOOGLE, intercept_google)
        context.route("https://safe.shyenasec.com/**", lambda route: route.fulfill(status=204))
        context.route("https://formspree.io/f/test-shyena", intercept_form)

    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(channel=args.channel)
        context = chromium.new_context(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        context.add_init_script("Object.defineProperty(navigator, 'webdriver', { get: () => false })")
        configure(context)
        page = context.new_page()
        unsafe = "?utm_source=private&utm_medium=email&utm_campaign=unapproved&email=dummy%40example.com&_gl=private#private"
        page.goto(args.origin + "/" + unsafe)
        banner = page.get_by_role("region", name="Analytics cookies")
        expect(banner).to_be_visible()
        accept = banner.get_by_role("button", name="Allow analytics")
        decline = banner.get_by_role("button", name="Decline analytics")
        assert abs(accept.bounding_box()["width"] - decline.bounding_box()["width"]) < 2
        assert not network, network
        decline.click()
        expect(banner).to_be_hidden()
        page.reload()
        expect(page.get_by_role("button", name="Analytics preferences")).to_be_visible()
        expect(banner).to_be_hidden()
        assert not network, network

        page.get_by_role("button", name="Analytics preferences").click()
        preferences = page.get_by_role("dialog", name="Analytics preferences")
        expect(preferences).to_be_visible()
        with page.expect_request(COLLECT):
            preferences.get_by_role("button", name="Allow analytics").click()
        views = wait_for_events(page, "shyena_page_view", 1)
        assert views[0]["page_location"] == args.origin + "/"
        assert views[0]["campaign_source"] is None
        assert [url.split("id=")[-1] for url in network if GTM.match(url)] == ["GTM-SHYENATEST"]

        print("Passed initial consent, rejected campaign, and clean landing URL checks", flush=True)
        page.set_viewport_size({"width": 1280, "height": 900})
        page.locator('footer a[href="/about"]').click()
        views = wait_for_events(page, "shyena_page_view", 2)
        assert views[-1]["page_referrer"] == args.origin + "/"
        page.go_back()
        views = wait_for_events(page, "shyena_page_view", 3)
        assert views[-1]["page_location"] == args.origin + "/"
        assert len([url for url in network if GTM.match(url)]) == 1

        page.goto(args.origin + "/products")
        wait_for_events(page, "shyena_page_view", 1)
        with page.expect_request(lambda req: COLLECT.match(req.url) and "shyena_product_outbound_click" in req.url):
            page.evaluate("""() => {
              const link = document.createElement('a');
              link.href = 'https://safe.shyenasec.com/?example=private';
              link.target = '_blank';
              document.body.append(link);
              link.click();
              link.remove();
            }""")
        outbound = wait_for_events(page, "shyena_product_outbound_click", 1)
        assert outbound[0]["product_id"] == "safe" and len(events(page, "shyena_generate_lead")) == 0

        page.goto(args.origin + "/contact" + unsafe)
        wait_for_events(page, "shyena_page_view", 1)
        page.locator("#contact-name").fill("Dummy Name")
        page.locator("#contact-email").fill("dummy@example.com")
        page.locator("#contact-topic").select_option("Hardware VAPT")
        page.locator("#contact-message").fill("Private test inquiry text never shared with analytics")
        form_results.extend([422, 200])
        send = page.get_by_role("button", name="Send inquiry")
        send.click()
        expect(page.get_by_role("alert").filter(has_text="We could not send")).to_be_visible()
        assert not events(page, "shyena_generate_lead")
        page.locator("form").evaluate("(form) => { form.requestSubmit(); form.requestSubmit(); }")
        lead = wait_for_events(page, "shyena_generate_lead", 1)[0]
        assert lead["form_id"] == "shyena_contact"
        assert attempts == ["POST", "POST"]
        assert all(secret not in json.dumps(lead) for secret in ("private", "Dummy Name", "dummy@", "inquiry text"))

        print("Passed consent, navigation, outbound clicks, and inquiry checks", flush=True)
        journal = context.new_page()
        journal.goto(args.origin + "/blog")
        journal_view = wait_for_events(journal, "shyena_page_view", 1)[0]
        assert journal_view["content_group"] == "blog"
        expect(journal.get_by_role("region", name="Analytics cookies")).to_be_hidden()
        journal.locator('a[href^="/blog/"]').first.click()
        article = wait_for_events(journal, "shyena_page_view", 2)[-1]
        assert article["content_group"] == "article"
        before_withdrawal = len(network)
        with page.expect_event("load"), journal.expect_event("load"):
            page.get_by_role("button", name="Analytics preferences").click()
            preferences.get_by_role("button", name="Decline analytics").click()
        page.goto(args.origin + "/about")
        assert not events(page, "shyena_page_view") and not events(journal, "shyena_page_view")
        assert len(network) == before_withdrawal
        assert all(secret not in "\n".join(network) for secret in ("dummy", "_gl", "private", "FAKEPROD"))

        print("Passed same-origin blog and withdrawal checks", flush=True)

        # A hostname alias using the same deployed test bundle cannot collect.
        other = context.new_page()
        other.goto(args.origin.replace("localhost", "127.0.0.1") + "/")
        expect(other.get_by_role("button", name="Analytics preferences")).to_be_hidden()
        assert not events(other, "shyena_page_view") and len(network) == before_withdrawal
        chromium.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default="http://localhost:3010")
    parser.add_argument("--channel", default=None, help="Installed browser channel, such as msedge")
    verify(parser.parse_args())
    print("Analytics browser checks passed")
