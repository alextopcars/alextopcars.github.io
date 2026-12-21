"""Render SEO pages locally, block third-party requests (including analytics)."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            for width, height in [(320, 800), (390, 844), (1440, 1000)]:
                page = browser.new_page(viewport={"width": width, "height": height})
                page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
                for file in sorted(ROOT.glob("catalog/*/index.html")):
                    route = "/" + str(file.relative_to(ROOT)).removesuffix("index.html")
                    response = page.goto(base + route, wait_until="load")
                    assert response.status == 200, route
                    page.locator("footer").scroll_into_view_if_needed()
                    page.wait_for_function("Array.from(document.images).every(i => i.complete && i.naturalWidth > 0)")
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), (route, width)
                    assert page.locator("h1").is_visible()
                    assert page.locator(".model-hero-grid .btn").first.get_attribute("href").startswith("https://t.me/+79192826666?text=")
                page.close()
            page = browser.new_page(viewport={"width": 390, "height": 844})
            page.route("**/*", lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
            for route in ["/auto-iz-korei/", "/auto-iz-kitaya/", "/auto-iz-evropy/"]:
                page.goto(base + route, wait_until="load")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), route
            page.goto(base, wait_until="load")
            page.wait_for_function("window.__topcarsCatalog?.length >= 8")
            assert page.locator("#stockGrid .stock-car-card").count() >= 8
            page.locator("#stockGrid .at-pilot-view").first.click()
            page.wait_for_selector("#at-pilot-detail a[href^='/catalog/']")
            browser.close()
        print("SEO pages and catalog: responsive browser smoke checks passed")
    finally:
        server.shutdown()

if __name__ == "__main__":
    main()
