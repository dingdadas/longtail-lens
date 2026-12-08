# Capture demo screenshots of the locally running Node app with Playwright.
# Usage: PYTHONPATH=~/.local/lib/python3.12/site-packages python3 tools/capture_screenshots.py
import time, sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:8787"
OUT = "demo-assets"

def load(page, url):
    for attempt in range(3):
        page.goto(url, wait_until="domcontentloaded")
        try:
            page.wait_for_selector("#report:not([hidden])", timeout=45000)
            page.wait_for_timeout(1200)  # let the canvas chart draw
            return True
        except Exception:
            status = page.locator("#status").inner_text() if page.locator("#status").count() else ""
            print(f"attempt {attempt}: report not visible; status={status!r}")
            if "429" in status or "rate" in status.lower():
                print("CoinGecko rate limited; waiting 65s before retry…")
                time.sleep(65)
            else:
                time.sleep(5)
    return False

with sync_playwright() as p:
    b = p.chromium.launch(args=["--no-sandbox"])
    page = b.new_page(viewport={"width": 1280, "height": 1000})
    ok = load(page, BASE + "/")
    print("home load:", ok)
    page.screenshot(path=f"{OUT}/01-home-presets.png")
    ok = load(page, BASE + "/?token=solana&days=30")
    print("sol load:", ok)
    page.screenshot(path=f"{OUT}/02-sol-report-30d.png", full_page=True)
    ok = load(page, BASE + "/?token=bonk&days=7")
    print("bonk load:", ok)
    page.screenshot(path=f"{OUT}/03-bonk-report-onchain.png", full_page=True)
    b.close()
print("done")
