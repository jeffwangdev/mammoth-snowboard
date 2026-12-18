# Shared leaderboard setup

This checkout connects to `mammoth-snowboard` even when served on localhost. The public fields in [firebase-config.js](../firebase-config.js) come from `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_APP_ID` and `FIREBASE_WEB_API_KEY`. The static site needs no runtime environment variables. V0.21.1 keeps the run format at version `0.21` and ruleset 1 to match the Firestore rules.

Set `firebaseConfig = null` for local-only play. Each finish saves a separate run in browser storage. The Scores dialog shows the ten latest local runs for the selected route. Runs made before sharing is enabled stay local.

## Connect a project

1. Sign in to the [Firebase console](https://console.firebase.google.com/) with a Google account. Create a dedicated project or select one intended for this game. The Spark plan has free quotas. Analytics and Cloud Functions are unnecessary.
2. Under **Authentication → Sign-in method**, enable **Anonymous**. Players receive a Firebase UID automatically on the first shared read or write. No email or password is requested. Clearing site data or changing browsers creates a new identity.
3. Under **Firestore Database**, create the Standard edition `(default)` database in Native mode. Choose a region near the players and start in production mode.
4. In **Firestore Database → Rules**, publish [firestore.rules](../firestore.rules). For an existing database, merge the rules with care. Publishing replaces the current rules and any overlapping permissive rule can grant unintended access. With a dedicated project, the CLI equivalent is `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`.
5. In **Project settings → General → Your apps**, register a Web app. Keep GitHub Pages as the host. Copy the public Web SDK configuration into [firebase-config.js](../firebase-config.js), replacing `null`. The game uses the following fields.

```js
const firebaseConfig = {
  apiKey: 'YOUR_WEB_API_KEY',
  projectId: 'YOUR_PROJECT_ID',
  appId: 'YOUR_WEB_APP_ID',
};
```

6. Run the tests, update cache versions in `index.html` and publish the static files. Use two different browser profiles, choose different nicknames and finish the same route. Refresh Scores in both. Verify both riders are listed and check the private run documents in the console. Test a lower score and an offline finish.

The web API key identifies the project and is visible to everyone who downloads the game. Firestore rules enforce access. Never include a service account, Admin SDK key, private key or token in the site. If restricting the web key, allow the deployed origin and required Firebase Authentication, token and Firestore APIs. Monitor usage and quotas. For a public competition consider App Check and authoritative score validation. Browser-generated scores can be fabricated.

## Data and ranking

- `players/{uid}/runs/{id}` stores one immutable run. Fields include the route and destination in `board`, nickname, outcome, integer score, meters, milliseconds, peak mph, clean landings, rings, wipeouts, skier meals, mammoth meals, client finish time, server submission time, version and ruleset. Only the owner can read these documents through the game SDK.
- `players/{uid}` tracks the last submission for the one-second cooldown. A transaction creates the run and updates this marker. Retries use the same random run ID.
- `boards/{board}/scores/{uid}` stores the rider's highest score, name at the time of that run, outcome and run ID. Signed-in players can query up to ten rows per request. The client orders by score descending. Ties retain a rider's earlier best. All outcomes count, including captured riders and early finishes. The game lists 16 boards for 13 map runs and three base continuations. Existing record keys are unchanged. The rules retain older board identifiers for previous clients.
- Each finish requires two writes, plus a third for a new best. Opening or refreshing a board makes a one-time query. No composite index is required. The version and board allowlists in the rules must cover any new client versions or routes before rollout.
- `mammoth-v08-records` remains the source for existing personal bests. Each new snapshot uses its own `mammoth-run-v1-` key. Pending uploads retry on reconnect, reload and with backoff while the game is open. Clearing browser data loses unsent runs. When local storage is unavailable, pending runs survive only in the current page.

## Local integration test

Use Python Playwright, Chromium and Java 21. With the Firebase CLI installed, run these commands from the repository root. The browser test uses the published Web SDK files from a temporary npm directory and points both services at fresh loopback emulators. No live project is needed.

```sh
sdk_dir=$(mktemp -d)
npm install --prefix "$sdk_dir" firebase@12.10.0
export FIREBASE_SDK="$sdk_dir/node_modules/firebase"
firebase emulators:exec --only auth,firestore --project demo-mammoth "python3 tests/leaderboard.py"
```

The test covers anonymous identities, all eight stats, personal bests, ranking, retries and security rules. For an alternative local Firestore implementation, start the Auth emulator alone and run Hidane 0.7.0 with `--host 127.0.0.1 --port 8181 --project_id demo-mammoth --rules firestore.rules` alongside it. Run the same Python test against an empty emulator. Confirm behavior on Firebase before enabling sharing for players.
