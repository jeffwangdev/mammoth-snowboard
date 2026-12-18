'use strict';

// Load the optional SDK only when sharing is configured. Lite uses one-shot
// requests, so riding never keeps a live leaderboard subscription open.
async function connectLeaderboard(config) {
  const cdn = 'https://www.gstatic.com/firebasejs/12.10.0/';
  const [{ initializeApp, getApps }, authSdk, dbSdk] = await Promise.all([
    import(cdn + 'firebase-app.js'),
    import(cdn + 'firebase-auth.js'),
    import(cdn + 'firebase-firestore-lite.js'),
  ]);
  const app = getApps().find((app) => app.name === 'mammoth') || initializeApp(config, 'mammoth');
  const auth = authSdk.getAuth(app);
  await auth.authStateReady();
  const user = auth.currentUser || (await authSdk.signInAnonymously(auth)).user;
  const { getFirestore, doc, collection, runTransaction, serverTimestamp, query, orderBy, limit, getDocs } = dbSdk;
  const db = getFirestore(app);
  const player = doc(db, 'players', user.uid);
  const scores = (board) => collection(db, 'boards', board, 'scores');

  return {
    async submit(id, run) {
      const entry = doc(player, 'runs', id);
      const best = doc(scores(run.board), user.uid);
      await runTransaction(db, async (tx) => {
        // An acknowledgement may have been lost after the previous commit.
        if ((await tx.get(entry)).exists()) return;
        const previous = await tx.get(best);
        tx.set(entry, { ...run, submittedAt: serverTimestamp() });
        tx.set(player, { lastRun: id, submittedAt: serverTimestamp() });
        if (!previous.exists() || run.score > previous.data().score) {
          tx.set(best, { runId: id, name: run.name, score: run.score, outcome: run.outcome });
        }
      });
    },
    async top(board) {
      const rows = await getDocs(query(scores(board), orderBy('score', 'desc'), limit(10)));
      return rows.docs.map((row) => ({ ...row.data(), mine: row.id === user.uid }));
    },
  };
}
