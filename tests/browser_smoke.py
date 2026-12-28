"""Optional black-box checks against a running demo. No mutations leave the browser."""
import hashlib
import os
import re
import sys
from playwright.sync_api import sync_playwright, expect

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/").rstrip("/") + "/"
INVOICE_HASH = "2ef1a0789df8505bd1e3615409a79b0af3f1978f07ba7931021730a383d8c7fd"


def check(browser, width, height):
    context = browser.new_context(viewport={"width": width, "height": height}, accept_downloads=True)
    try:
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        assert page.goto(BASE).ok
        expect(page.get_by_role("heading", name=re.compile("Готовы 9 из 10"))).to_be_visible()
        expect(page.locator("#lines tbody tr")).to_have_count(10)
        assert page.locator("#sum").inner_text().replace("\xa0", " ") == "131 786 ₽"
        assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth")
        if width <= 400:
            expect(page.locator("[aria-current=step] .step-caption")).to_have_text("Текущий этап")
            expect(page.locator("[aria-current=step] .step-caption")).to_be_visible()
            assert page.locator(".stepname").evaluate_all(
                "(names) => names.every(n => n.offsetHeight <= parseFloat(getComputedStyle(n).lineHeight) + 1)"
            ), "Narrow-screen step names should fit without internal word breaks"
        page.locator('[data-filter="waiting"]').click()
        expect(page.locator("#lines tbody tr")).to_have_count(1)
        expect(page.locator("#lines tbody")).to_contain_text("Тройник DN160/110 45°")
        expect(page.locator("#lines .price .field-value")).to_have_text("—")
        page.locator('[data-filter="quoted"]').click()
        expect(page.locator("#lines tbody tr")).to_have_count(9)
        with page.expect_download() as download:
            page.locator("#invoice-action a[download]").click()
        path = download.value.path()
        assert hashlib.sha256(path.read_bytes()).hexdigest() == INVOICE_HASH
        page.get_by_role("button", name="Согласовать 9 позиций").focus()
        page.keyboard.press("Enter")
        expect(page.locator("#scenario")).to_have_value("confirmed")
        expect(page.locator("#payment")).to_have_text("Не оплачен")
        expect(page.locator("#stage-title")).to_be_focused()
        page.reload()
        expect(page.locator("#scenario")).to_have_value("confirmed")
        page.get_by_label("Демонстрационный сценарий").select_option("received")
        expect(page.locator("a[download]")).to_have_count(0)
        page.locator('[data-filter="quoted"]').click()
        expect(page.locator("#empty")).to_be_visible()
        page.get_by_label("Демонстрационный сценарий").select_option("sourcing")
        expect(page.locator("#summary")).to_contain_text("3 из 10")
        page.locator("a.org").click()
        expect(page.locator("#details")).to_contain_text("buyer@example.com")
        expect(page.locator("#total-matched")).to_have_text("3 из 10")
        expect(page.locator("#total-waiting")).to_have_text("7")
        assert not errors, errors
        print(f"OK: {width}×{height}, scenarios, filters, focus, PDF bytes, payer and no overflow.")
    finally:
        context.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        # Optional explicit path in an environment with a managed Chromium installation.
        browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None)
        try:
            for viewport in [(320, 740), (390, 844), (768, 1024), (1440, 960)]:
                check(browser, *viewport)
        finally:
            browser.close()

