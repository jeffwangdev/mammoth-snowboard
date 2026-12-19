"""Run against fresh Auth and Firestore emulators only. See docs/FIREBASE.md."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

sdk = Path(os.environ["FIREBASE_SDK"])
config = """const firebaseConfig = {
  projectId: 'demo-mammoth', apiKey: 'demo-key', appId: '1:123:web:demo'
};"""
setup = """async () => {
  const cdn = 'https://www.gstatic.com/firebasejs/12.10.0/';
  const { initializeApp } = await import(cdn + 'firebase-app.js');
  const app = initializeApp(firebaseConfig, 'mammoth');
  const { getAuth, connectAuthEmulator } = await import(cdn + 'firebase-auth.js');
  window.testAuth = getAuth(app);
  connectAuthEmulator(testAuth, 'http://127.0.0.1:9099', {disableWarnings:true});
  window.sdk = await import(cdn + 'firebase-firestore-lite.js');
  window.db = sdk.getFirestore(app);
  sdk.connectFirestoreEmulator(db, '127.0.0.1', 8181);
}"""


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def rider(browser, url, name):
    page = browser.new_page(viewport={"width": 360, "height": 740}, has_touch=True,
                            is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(10000)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/firebase-config.js*", lambda req: req.fulfill(
        content_type="application/javascript", body=config))
    page.route("https://www.gstatic.com/firebasejs/12.10.0/*", lambda req: req.fulfill(
        content_type="application/javascript", path=sdk / req.request.url.split("/")[-1],
        headers={"Access-Control-Allow-Origin": "*"}))
    page.goto(url)
    page.evaluate(setup)
    page.tap("#menuScores")
    page.fill("#riderName", name)
    page.tap("#nameForm button")
    page.wait_for_function("$('boardStatus').textContent.includes('No shared scores')")
    page.tap("#closeBoard")
    return page


def finish(page, points):
    page.evaluate("""points => {
      start(realRuns.find(t => t.name === 'Holiday'));
      score = points; d = 123; rideTime = 6.54; topSpeed = 400 * speedScale;
      rings = 3; landings = 2; crashes = 1; skierMeals = 2; mammothMeals = 1;
      finish(false); finish(false);
    }""", points)
    page.tap("#runScores")
    page.wait_for_function("$('boardStatus').textContent.includes('Top riders')")


def runs(page):
    return page.evaluate("""async () => {
      const docs = await sdk.getDocs(sdk.collection(db, 'players', testAuth.currentUser.uid, 'runs'));
      return docs.docs.map(doc => ({id: doc.id, ...doc.data()}));
    }""")


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server, sync_playwright() as p:
    Thread(target=server.serve_forever, daemon=True).start()
    browser = p.chromium.launch(executable_path="/usr/bin/chromium")
    url = f"http://127.0.0.1:{server.server_port}/"
    errors = []
    first = rider(browser, url, "Snowcat")
    finish(first, 800)
    entries = runs(first)
    assert len(entries) == 1
    run = entries[0]
    assert all(run[k] == v for k, v in dict(
        board="holiday", name="Snowcat", score=800, outcome="ended", distanceM=123, timeMs=6540,
        topMph=64, landings=2, rings=3, wipeouts=1, skierMeals=2, mammothMeals=1).items())
    first.tap("#closeBoard")
    finish(first, 250)
    assert len(runs(first)) == 2
    assert first.locator("#topScores strong").all_text_contents() == ["800"]
    second = rider(browser, url, "Powder")
    finish(second, 900)
    assert second.locator("#topScores strong").all_text_contents() == ["900", "800"]
    assert "Snowcat" in second.inner_text("#topScores")
    assert "Powder (you)" in second.inner_text("#topScores")
    first.tap("#refreshBoard")
    first.wait_for_function("$('topScores').children.length === 2")
    assert "Snowcat (you)" in first.inner_text("#topScores")
    first.tap("#closeBoard")
    first.context.set_offline(True)
    first.evaluate("start(realRuns[0]); score=950; caught=true; finish(false)")
    first.tap("#runScores")
    assert "Pending sync" in first.text_content("#recentRuns")
    first.context.set_offline(False)
    first.wait_for_function("$('topScores').firstChild?.querySelector('strong').textContent === '950'")
    assert len(runs(first)) == 3
    # Replay the same ID after a lost acknowledgement.
    first.evaluate("""async id => {
      const client = await connectLeaderboard(firebaseConfig);
      await client.submit(id, { board: 'holiday' });
    }""", run["id"])
    assert len(runs(first)) == 3
    assert not errors, errors
    print("PASS two riders, all stats, distinct personal bests, offline retry and duplicate prevention", flush=True)
    # A Firestore emulator with security rules enabled is required for this part.
    uid = first.evaluate("testAuth.currentUser.uid")
    second.wait_for_timeout(1100)  # Exclude the write cooldown as a cause of rejection.
    denied = second.evaluate("""async ([uid, id]) => {
      const mine = testAuth.currentUser.uid;
      const ref = sdk.doc(db, 'players', uid, 'runs', id);
      const client = await connectLeaderboard(firebaseConfig);
      const results = await Promise.allSettled([
        sdk.getDoc(ref), sdk.deleteDoc(ref),
        sdk.setDoc(sdk.doc(db, 'boards', 'holiday', 'scores', mine), {score: 9999}),
        sdk.getDocs(sdk.collection(db, 'boards', 'holiday', 'scores')),
        client.submit('f'.repeat(32), {...JSON.parse(localStorage.getItem(
          Object.keys(localStorage).find(k=>k.startsWith('mammoth-run-v1-')))).run, score: -1})
      ]);
      return results.map(r => r.reason?.code || r.status);
    }""", [uid, run["id"]])
    assert denied == ["permission-denied"] * 5, denied
    print("PASS rules reject foreign reads/deletes, forged bests, unbounded queries and negative scores")
    browser.close()
    server.shutdown()
