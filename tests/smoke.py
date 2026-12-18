"""Run with python3 tests/smoke.py from the repo root (Playwright and Chromium)."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path="/usr/bin/chromium")
    page = browser.new_page(
        viewport=dict(width=390, height=844), device_scale_factor=3, has_touch=True, is_mobile=True
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(5000)
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    ev = page.evaluate
    assert ev("riderReady") and all(ev("wipeoutReady")) and all(ev("resortReady"))
    ev("artworkReady")
    assert all(ev("biteReady"))
    assert page.locator("#routes button").count() == 8
    assert page.locator(".pin").count() == 10
    assert ev("['seated','emptySeat','boarding','gondola'].every(id=>$(id).naturalWidth>0)")
    assert ev("document.documentElement.scrollWidth<=innerWidth")
    for pin in page.locator(".pin").all():
        pin.tap()
        assert pin.get_attribute("aria-pressed") == "true"
        assert ev("selected.pin===$('liftList').value && $('descent').getTotalLength()>0")
    page.tap('.pin[value="P"]')
    page.get_by_text("Full Road Runner", exact=True).tap()
    assert ev("selected.len>5000")
    page.tap("#ride")
    page.wait_for_function("state==='lift' && !$('gondola').hidden && $('boarding').hidden")
    assert ev("world===undefined")
    page.wait_for_function("state==='play' && d>0 && r.len>5000")
    page.tap("#finish")
    page.tap("#back")
    page.tap('.pin[value="23"]')
    page.tap("#ride")
    page.wait_for_function("state==='lift' && !$('seated').hidden && $('emptySeat').hidden")
    page.tap("#skip")
    page.wait_for_function("state==='play' && d>0 && r.pin==='23'")
    page.tap("#finish")
    page.tap("#back")
    print(ev(Path("tests/gameplay.js").read_text()))
    page.wait_for_function(
        "document.getElementById('pointsTotal').textContent===Math.floor(score).toLocaleString()"
    )
    page.tap("#retry")
    page.wait_for_function("d>0 && crashes===0 && !snack && !skierMeals && !mammothMeals")
    page.tap("#finish")
    page.tap("#back")
    page.tap('.pin[value="8"]')
    page.tap("#ride")
    page.tap("#skip")
    page.wait_for_function("r.name==='Holiday' && d>0")
    page.tap("#pause")
    page.wait_for_function("state==='pause'")
    page.tap("#pause")
    page.wait_for_function("state==='play'")
    page.tap("#finish")
    page.tap("#back")
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size(dict(width=320, height=568))
    page.tap('.pin[value="3"]')
    page.get_by_text("St. Anton", exact=True).tap()
    assert ev("document.documentElement.scrollWidth===innerWidth")
    page.tap("#ride")
    assert ev("state==='play' && r.name==='St. Anton'")
    page.reload()
    assert ev("Object.keys(records).length>=5")
    for w, h in [(320, 568), (360, 740), (390, 844), (430, 932), (667, 375), (844, 390)]:
        page.set_viewport_size(dict(width=w, height=h))
        ev("menu()")
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        assert ev("$('ride').getBoundingClientRect().bottom<=innerHeight"), (w, h)
        assert ev("Array.from(document.querySelectorAll('.pin')).every(b=>b.offsetWidth>=40)")
        ev("start(selected)")
        assert ev("document.querySelector('nav').getBoundingClientRect().bottom<=innerHeight+1")
        assert ev("sx(x)===W/2 && H===c.height")
        ev("score=19900; caught=true;finish(false)")
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        assert ev("$('back').getBoundingClientRect().bottom<=innerHeight"), (w, h)
    # Reproduce a phone reporting a desktop-width portrait layout.
    for w, h in [(591, 1096), (768, 1024), (980, 1840)]:
        page.set_viewport_size(dict(width=w, height=h))
        ev("menu(); chooseLift('P')")
        assert ev("document.documentElement.scrollWidth<=innerWidth")
        assert ev("$('mountainMap').clientWidth>innerWidth*.93")
        assert ev("$('ride').getBoundingClientRect().bottom<=innerHeight"), (w, h)
        assert ev("$('ride').clientHeight>innerHeight*.05")
        ev("start(selected); d=r.len; score=4232; finish(true)")
        assert ev("document.querySelector('.ticket').clientWidth>innerWidth*.93")
        assert ev("document.querySelector('.ticket').clientHeight>innerHeight*.8")
        assert ev("$('back').getBoundingClientRect().bottom<=innerHeight"), (w, h)
    assert not errors, errors
    browser.close()
    server.shutdown()
