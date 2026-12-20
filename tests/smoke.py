"""Run with python3 tests/smoke.py from the repo root (Playwright and Chromium)."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
import os
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium") or None)
    page = browser.new_page(
        viewport=dict(width=390, height=844), device_scale_factor=3, has_touch=True, is_mobile=True
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(5000)
    # Automated scores must never reach a configured Firebase project.
    page.route("**/firebase-config.js*", lambda route: route.fulfill(
        content_type="application/javascript", body="const firebaseConfig = null;"
    ))
    def end_run():
        page.tap("#pause")
        page.tap("#finish")
        page.tap("#confirmFinish")

    page.goto(f"http://127.0.0.1:{server.server_port}/")
    ev = page.evaluate
    assert ev("riderReady") and all(ev("wipeoutReady")) and all(ev("resortReady"))
    ev("artworkReady")
    assert all(ev("biteReady"))
    assert ev("biteArt.girl.src.endsWith('doll.webp') && biteArt.girl.naturalHeight === 1254")
    assert page.locator("#extras, #routes").count() == 0
    assert ev("realRuns.length === 13 && realRuns.every(t => pins.some(([id]) => t.pin===id))")
    assert page.locator(".pin").count() == 10
    assert ev("['seated','emptySeat','emptyCabin','gondola','sierra'].every(id=>$(id).naturalWidth>0)")
    assert ev("document.documentElement.scrollWidth<=innerWidth")
    for pin in page.locator(".pin").all():
        pin.tap()
        assert pin.get_attribute("aria-pressed") == "true"
        assert ev("selected.pin===$('liftList').value && $('descent').getTotalLength()>0")
    page.tap('.pin[value="P"]')
    page.get_by_role("button", name="Full Road Runner", exact=True).tap()
    assert ev("selected.len>5000")
    page.tap("#ride")
    page.wait_for_function("state==='lift' && !$('gondola').hidden && !$('emptyCabin').hidden && $('seated').hidden")
    assert ev("world===undefined")
    departure = page.locator("#carrier").bounding_box()
    page.wait_for_function("parseFloat($('sky').style.getPropertyValue('--up')) > 0.78")
    ascent = page.locator("#carrier").bounding_box()
    assert ascent["x"] > departure["x"] + 60 and ascent["y"] < departure["y"]
    assert ev("$('emptyCabin').getBoundingClientRect().right < $('carrier').getBoundingClientRect().left")
    page.wait_for_function("state==='play' && d>0 && r.len>5000")
    end_run()
    page.tap("#back")
    page.tap('.pin[value="23"]')
    page.tap("#ride")
    page.wait_for_function("state==='lift' && !$('seated').hidden && !$('emptySeat').hidden && $('gondola').hidden")
    page.tap("#skip")
    page.wait_for_function("state==='play' && d>0 && r.pin==='23'")
    end_run()
    page.tap("#back")
    print(ev(Path("tests/gameplay.js").read_text()))
    page.wait_for_function(
        "document.getElementById('pointsTotal').textContent===Math.floor(score).toLocaleString()"
    )
    page.tap("#retry")
    page.wait_for_function("d>0 && crashes===0 && !snack && !skierMeals && !mammothMeals")
    end_run()
    page.tap("#back")
    page.tap('.pin[value="8"]')
    page.tap("#ride")
    page.tap("#skip")
    page.wait_for_function("r.name==='Holiday' && d>0")
    page.tap("#pause")
    page.wait_for_function("state==='pause'")
    page.tap("#resumeRun")
    page.wait_for_function("state==='play'")
    end_run()
    page.tap("#back")
    # Real browser touch events: a carve is held until release/cancel.
    ev("start(realRuns[0]); objects=[]; next=Infinity; nextCrossing=Infinity; nextLandmark=Infinity")
    cdp = page.context.new_cdp_session(page)
    pad = page.locator("#pad").bounding_box()
    px, py = pad["x"] + pad["width"] / 2, pad["y"] + pad["height"] / 2
    def touch(action, points=()):
        cdp.send("Input.dispatchTouchEvent", {
            "type": action, "touchPoints": [{"x": x, "y": y, "id": i} for i, x, y in points]
        })
    touch("touchStart", [(1, px, py)])
    touch("touchMove", [(1, px - 50, py)])
    page.wait_for_function("input===-1 && $('edgeRail').dataset.edge==='-100'")
    touch("touchCancel")
    assert ev("input===0 && steer===null && gestures.size===0 && air===0")
    page.tap("#canvas")
    page.wait_for_function("air>0 && $('padLabel').textContent.includes('Flick to spin')")
    assert ev("r===realRuns[0]")
    ev("chase=true; gap=190; refreshRunHud()")
    assert page.locator("#pursuit").evaluate("(e) => e.classList.contains('urgent')")
    assert "CLOSE CALL" in page.inner_text("#pursuitText")
    ev("chase=false; $('pursuit').hidden=true")
    # Background transitions freeze simulation until an explicit resume, with clean input.
    ev("input=1; Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
    assert ev("state==='pause' && pauseDialog.open && input===0")
    frozen = ev("d")
    ev("delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_timeout(180)
    assert ev("state==='pause'") and ev("d") == frozen
    page.tap("#resumeRun")
    page.tap("#pause")
    page.tap("#finish")
    assert ev("state==='pause' && pauseReason==='finish' && $('results').hidden")
    page.tap("#resumeRun")
    assert ev("state==='play' && $('results').hidden")
    end_run()
    assert ev("state==='done' && !pauseDialog.open")
    # Sideways swipes, reversals and an exact 45-degree tie stay grounded.
    # Moving just above that diagonal must ollie from the original touch.
    for surface in ["#canvas", "#pad"]:
        for side in [-1, 1]:
            ev("start(realRuns[0]); objects=[]; next=nextCrossing=nextLandmark=nextMammoth=Infinity")
            area = page.locator(surface).bounding_box()
            cy = area["y"] + area["height"] / 2
            touch("touchStart", [(1, px, cy)])
            for across, up in [(25, 12), (0, 16), (-30, 25), (42, 42)]:
                touch("touchMove", [(1, px + side * across, cy - up)])
                page.wait_for_function("expected => air || Math.abs(input - expected) < 0.01",
                                       arg=side * across / 44)
                assert ev("!air && !flipGoal && !goal"), (surface, side, across, up)
            touch("touchMove", [(1, px + side * 44, cy - 45)])
            page.wait_for_function("air > 0 && toast === 'OLLIE'")
            touch("touchEnd")
            assert ev("air && !input && steer === null && !flipGoal && !goal")
    # Ground swipes ollie immediately, even on the small steering strip.
    # Continuing the stroke and lifting must not also trigger an air trick.
    for surface in ["#canvas", "#pad"]:
        ev("start(realRuns[0]); objects=[]; next=nextCrossing=nextLandmark=nextMammoth=Infinity")
        area = page.locator(surface).bounding_box()
        cy = area["y"] + area["height"] / 2
        touch("touchStart", [(1, px, cy)])
        touch("touchMove", [(1, px + 18, cy - 30)])
        page.wait_for_function("Math.abs([...gestures.values()][0].ly - [...gestures.values()][0].y) >= 29")
        assert ev("!air")
        touch("touchMove", [(1, px + 34, cy - 42)])
        page.wait_for_function("air > 0 && toast === 'OLLIE'")
        touch("touchMove", [(1, px + 7, cy - 98)])
        touch("touchEnd")
        assert ev("air && !flipGoal && !goal && !points && !gestures.size")
        if surface == "#canvas":
            touch("touchStart", [(1, px, cy)])
            touch("touchMove", [(1, px, cy - 60)])
            touch("touchEnd")
            assert ev("flipGoal < 0")
        page.wait_for_function("air === 0")
        assert ev("!crashes && !input && steer === null")
    # The same horizontal travel spins on a quick release or steers on hold.
    def launch():
        return ev("""() => {
            start(realRuns[0]); objects=[]; next=nextCrossing=nextLandmark=nextMammoth=Infinity;
            vx=280; edge=0.7; jump(parkJumps.large);
            return x;
        }""")
    for side in [-1, 1]:
        origin = launch()
        touch("touchStart", [(1, px, py)])
        touch("touchMove", [(1, px + side * 48, py)])
        touch("touchEnd")
        assert ev("Math.sign(goal)") == side and ev("spinCount === 1 && !flipGoal")
        assert ev("x") == origin

        origin = launch()
        touch("touchStart", [(1, px, py)])
        touch("touchMove", [(1, px + side * 48, py)])
        page.wait_for_function("([x0,side]) => (x - x0) * side > 5", arg=[origin, side])
        assert ev("!goal && !flipGoal && !spinCount")
        assert ev("Number($('edgeRail').dataset.edge)") == side * 100
        held = ev("x")
        # No new motion events. Steering must continue beyond the old 48px limit.
        page.wait_for_function("([x0,side]) => (x - x0) * side > 52", arg=[held, side])
        touch("touchMove", [(1, px, py)])
        page.wait_for_function("heldAirInput() === 0")
        centered = ev("x")
        page.wait_for_timeout(75)
        assert ev("x") == centered
        touch("touchMove", [(1, px - side * 48, py)])
        page.wait_for_function("([x0,side]) => (x0 - x) * side > 6", arg=[centered, side])
        touch("touchCancel" if side < 0 else "touchEnd")
        released = ev("x")
        page.wait_for_timeout(85)
        assert ev("air > 0 && !goal && !spinCount && gestures.size === 0") and ev("x") == released
        page.wait_for_function("air === 0")
        assert ev("!input && steer === null && !crashes")

    # Keep a finger still through touchdown. Both full and partial holds
    # should carry into the ground carve, including the steering indicator.
    for dx in [-44, 22]:
        launch()
        # Holiday bends right during the big jump. Leave room on both sides
        # so the course boundary doesn't push the rider back onto the trail.
        ev("x += 300")
        touch("touchStart", [(1, px, py)])
        touch("touchMove", [(1, px + dx, py)])
        page.wait_for_function("heldAirInput() !== 0")
        amount = ev("heldAirInput()")
        assert abs(amount - dx / 44) < 0.01
        page.wait_for_function("air === 0")
        assert ev("input") == amount and ev("steer !== null && !crashes && !spinCount")
        assert ev("Number($('edgeRail').dataset.edge)") == round(amount * 100)
        landed = ev("x")
        page.wait_for_function("([x0,side]) => (x - x0) * side > 5", arg=[landed, 1 if dx > 0 else -1])
        touch("touchMove", [(1, px - dx, py)])
        page.wait_for_function("prior => input * prior < 0 && vx * prior < 0", arg=amount)
        touch("touchEnd" if dx > 0 else "touchCancel")
        assert ev("!air && !input && steer === null && gestures.size === 0")

    # Cancelling a quick swipe cannot commit a trick. A light nudge stays precise.
    origin = launch()
    touch("touchStart", [(1, px, py)])
    touch("touchMove", [(1, px + 48, py)])
    touch("touchCancel")
    assert ev("!goal && !spinCount") and ev("x") == origin
    touch("touchStart", [(1, px, py)])
    touch("touchMove", [(1, px + 20, py)])
    touch("touchEnd")
    assert 0 < ev("x") - origin < 20 and ev("!goal && !flipGoal")
    origin = launch()
    touch("touchStart", [(1, px, py)])
    touch("touchMove", [(1, px + 4, py - 55)])
    touch("touchEnd")
    assert ev("flipGoal < 0 && !goal") and ev("x") == origin
    # A deliberate carve held over a ramp continues in air. Landing and
    # lifting the finger must not produce a second jump or an accidental spin.
    ev("start(realRuns[0]); objects=[]; next=nextCrossing=nextLandmark=nextMammoth=Infinity")
    touch("touchStart", [(1, px, py)])
    touch("touchMove", [(1, px + 48, py)])
    page.wait_for_function("input === 1")
    ev("add(world + 5, x, 'ramp', {kind:'small'})")
    page.wait_for_function("air > 0 && heldAirInput() === 1")
    origin = ev("x")
    page.wait_for_function("x0 => x > x0 + 10", arg=origin)
    page.wait_for_function("air === 0")
    assert ev("input === 1 && vx > 0 && steer !== null")
    touch("touchEnd")
    assert ev("!air && !spinCount && !input && !crashes && gestures.size === 0")
    # With real mobile touch events, tap off a rail and swipe a spin.
    ev("""() => {
        start(realRuns[0]); objects=[]; next=nextCrossing=nextLandmark=nextMammoth=Infinity;
        const rail = add(5, x, 'grind', {kind:'rail'});
        while (world < rail.z + parkRails.rail.length * 0.4) update(0.02);
    }""")
    page.touchscreen.tap(px, py)
    assert ev("air > 0 && grindTrick && !grinding")
    origin = ev("x")
    touch("touchStart", [(1, px, py)])
    touch("touchMove", [(1, px + 48, py)])
    touch("touchEnd")
    assert ev("x") == origin and ev("spinCount === 1")
    page.wait_for_function("landings===1 && toast==='GRIND COMBO +500'")
    end_run()
    page.reload()
    assert page.locator("#runControls, #jump, #grab, #tail, #jumpRight").count() == 0
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size(dict(width=320, height=568))
    page.tap('.pin[value="3"]')
    page.get_by_role("button", name="St. Anton", exact=True).tap()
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
        assert ev("$('pad').getBoundingClientRect().bottom<=innerHeight+1")
        assert ev("$('pause').getBoundingClientRect().right<=innerWidth && $('pause').clientHeight>=40")
        assert page.locator("#play button").count() == 1
        assert ev("sx(x)===W/2 && H===c.height && W===c.width")
        assert ev("Math.abs(600/W - 0.85) < 0.001")
        assert ev("Math.abs(clamp(600*c.clientHeight/c.clientWidth,760,1200)/H - 0.85) < 0.001")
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
    # Play out a real catch with reduced motion, then verify its recap and reset.
    ev("start(selected); chase=true; gap=20; updateChase(0)")
    page.wait_for_function("state === 'done' && $('results').dataset.outcome === 'caught'")
    assert ev("$('recapPose').classList.contains('giggle') && $('recapPose').naturalWidth === 1254")
    page.tap("#retry")
    assert ev("state==='play' && !caught && !snack")
    end_run()
    assert not ev("$('recapPose').classList.contains('giggle')")
    # Local history uses one snapshot per run, separate from personal bests.
    page.set_viewport_size(dict(width=320, height=568))
    ev("menu()")
    page.tap("#menuScores")
    assert page.locator("#boardRoute option").count() == 16
    assert "Local play" in page.inner_text("#boardStatus")
    assert ev("$('leaderboard').scrollWidth <= $('leaderboard').clientWidth")
    page.fill("#riderName", "<bad>")
    assert not ev("$('riderName').checkValidity()")
    page.fill("#riderName", "Snow Cat")
    page.tap("#nameForm button")
    page.tap("#closeBoard")
    ev("start(realRuns[0]); score=1100; d=100; caught=true; finish(false)")
    page.wait_for_timeout(10)
    ev("start(realRuns[0]); score=500; d=200; rings=3; finish(false); finish(false)")
    collected = ev("topCount")
    assert collected > 0
    page.reload()
    assert ev("topCount") == collected and ev("followers.length === 0 && scoreMultiplier() === 1")
    page.tap("#menuScores")
    assert page.input_value("#riderName") == "Snow Cat"
    page.select_option("#boardRoute", value="Holiday")
    recent = page.locator("#recentRuns details")
    assert "500 pts" in recent.first.text_content()
    assert "200 m" in recent.first.text_content() and "Rings · 3" in recent.first.text_content()
    assert "100 m" in recent.nth(1).text_content() and "Caught" in recent.nth(1).text_content()
    page.tap("#closeBoard")
    for base in (False, True):
        ev(f"start(realRuns.find(t => t.pin==='23')); d=r.{'len' if base else 'station'}; finish(true)")
        page.tap("#runScores")
        assert page.input_value("#boardRoute").endswith(" / Base") == base
        page.tap("#closeBoard")
    assert not errors, errors
    browser.close()
    server.shutdown()
