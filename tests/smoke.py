"""Run with python3 tests/smoke.py from the repo root (Playwright and Chromium)."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

with ThreadingHTTPServer(('127.0.0.1', 0),Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path='/usr/bin/chromium')
    page=browser.new_page(viewport=dict(width=390,height=844),device_scale_factor=3,
                          has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(5000)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    ev=page.evaluate
    assert ev('riderReady') and all(ev('wipeoutReady')) and all(ev('resortReady'))
    ev('artworkReady')
    assert page.locator('#routes button').count()==11
    print(ev(Path('tests/gameplay.js').read_text()))
    page.wait_for_function("document.getElementById('pointsTotal').textContent===Math.floor(score).toLocaleString()")
    page.tap('#retry')
    page.wait_for_function("d>0 && crashes===0 && !snack && !skierMeals && !mammothMeals")
    page.tap('#finish')
    page.tap('#back')
    page.tap('#routes button')
    page.wait_for_function("r.name==='Holiday' && d>0")
    page.tap('#pause')
    page.wait_for_function("state==='pause'")
    page.tap('#pause')
    page.wait_for_function("state==='play'")
    page.reload()
    assert ev("Object.keys(records).length>=5")
    assert not errors,errors
    browser.close()
    server.shutdown()
