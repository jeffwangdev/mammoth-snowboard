'use strict';

const leaderboard = (() => {
  const dialog = $('leaderboard');
  const route = $('boardRoute');
  const outcomes = { caught: 'Caught', escaped: 'Escaped', ended: 'Ended early' };
  const boards = new Map();
  const prefix = 'mammoth-run-v1-';
  const nameKey = 'mammoth-rider-name';
  const project = firebaseConfig?.projectId || null;
  const history = new Map();
  let name = 'Rider ' + Math.floor(1000 + Math.random() * 9000);
  let connection, syncing, retryTimer;
  let retryDelay = 3000, nextUpload = 0, request = 0;
  const validName = /^[A-Za-z0-9][A-Za-z0-9 _]{0,15}$/;

  for (const trail of TRAILS) {
    const title = trail.lift === 'Endless Freeride' ? trail.lift :
      trail.legs?.length > 1 && trail.name === 'Upper Road Runner' ? 'Full Road Runner' :
      trail.name + (trail.line ? '' : ' (classic)');
    for (const base of trail.station ? [false, true] : [false]) {
      const key = trail.lift + (base ? ' / Base' : '');
      const label = title + (trail.station ? base ? ' · Base' : ' · McCoy' : '');
      boards.set(key, key.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, ''));
      route.add(new Option(label, key));
    }
  }

  try {
    const saved = localStorage.getItem(nameKey);
    if (saved && validName.test(saved)) name = saved;
    localStorage.setItem(nameKey, name);
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key));
        if (entry?.run?.board) history.set(key.slice(prefix.length), entry);
      } catch { /* Ignore a damaged record without losing the other runs. */ }
    }
  } catch { /* Private browsing can disable storage. Keep this session in memory. */ }

  function store(id, entry) {
    history.set(id, entry);
    try {
      localStorage.setItem(prefix + id, JSON.stringify(entry));
    } catch {
      entry.temporary = true;
    }
  }

  function save(key, stats) {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)),
      (b) => b.toString(16).padStart(2, '0')).join('');
    const run = {
      ...stats, board: boards.get(key), name, finishedAtMs: Date.now(),
      version: '0.21', ruleset: 1,
    };
    store(id, { run, pending: project });
    sync();
  }

  function connect() {
    return connection ??= connectLeaderboard(firebaseConfig).catch((error) => {
      connection = null;
      throw error;
    });
  }

  // Keep each pending run under its own key so an interrupted upload or
  // another tab cannot overwrite the rest of the queue.
  function sync() {
    if (!project || syncing || !navigator.onLine) return syncing;
    clearTimeout(retryTimer);
    syncing = flush().finally(() => { syncing = null; });
    return syncing;
  }

  async function flush() {
    let retry = false;
    for (const [id, entry] of history) {
      if (entry.pending !== project) continue;
      try {
        // Space out queued writes to respect the per-player rule.
        const wait = nextUpload - Date.now();
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        const client = await connect();
        await client.submit(id, entry.run);
        nextUpload = Date.now() + 1050;
        entry.pending = null;
        store(id, entry);
        retryDelay = 3000;
        if (dialog.open) showHistory();
      } catch (error) {
        console.warn('Run sync pending', error.code || error.message);
        retry = true;
        // A rejected individual run must not block later runs.
        if (error.code !== 'permission-denied' && error.code !== 'invalid-argument') break;
        nextUpload = Date.now() + 1050;
      }
    }
    if (retry) {
      retryTimer = setTimeout(sync, retryDelay);
      retryDelay = Math.min(60000, retryDelay * 2);
    }
  }

  function showHistory() {
    const list = $('recentRuns');
    list.replaceChildren();
    const entries = [...history.values()]
      .filter(({ run }) => run.board === boards.get(route.value))
      .sort((a, b) => b.run.finishedAtMs - a.run.finishedAtMs);
    for (const { run, pending, temporary } of entries.slice(0, 10)) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = run.score.toLocaleString() + ' pts · ' + outcomes[run.outcome];
      const info = document.createElement('small');
      const status = temporary ? 'Session only' : pending ? 'Pending sync' : '';
      if (status) summary.textContent += ' · ' + status;
      info.textContent = new Date(run.finishedAtMs).toLocaleString();
      details.append(summary, info);
      for (const [label, value] of recapStats(run)) {
        const line = document.createElement('div');
        line.textContent = label + ' · ' + value;
        details.append(line);
      }
      list.append(details);
    }
    if (!entries.length) list.textContent = 'No runs here yet.';
  }

  async function refresh() {
    const token = ++request;
    const board = boards.get(route.value);
    const list = $('topScores');
    const status = $('boardStatus');
    list.replaceChildren();
    $('boardBest').textContent = 'Your best · ' + (records[route.value]?.score || 0).toLocaleString();
    showHistory();
    if (!project) {
      status.textContent = 'Local play · Shared scores aren’t connected yet.';
      return;
    }
    if (!navigator.onLine) {
      status.textContent = 'Offline · Runs will sync when you reconnect.';
      return;
    }
    status.textContent = 'Loading shared scores…';
    try {
      // A long offline backlog should not hold up browsing the board.
      await Promise.race([sync(), new Promise((resolve) => setTimeout(resolve, 2500))]);
      if (token !== request) return;
      const client = await connect();
      const rows = await client.top(board);
      if (token !== request) return;
      status.textContent = rows.length ? 'Top riders · All run outcomes count' : 'No shared scores yet.';
      for (const row of rows) {
        const item = document.createElement('li');
        const score = document.createElement('strong');
        score.textContent = row.score.toLocaleString();
        item.append(score, row.name + (row.mine ? ' (you)' : ''));
        const note = document.createElement('small');
        note.textContent = outcomes[row.outcome];
        item.append(note);
        list.append(item);
      }
    } catch {
      if (token === request) status.textContent = 'Shared scores unavailable. Try Refresh in a moment.';
    }
  }

  function open(key) {
    route.value = key;
    $('riderName').value = name;
    $('nameNote').textContent = project
      ? 'Your nickname, best score and outcome are shared. Changes apply to future runs.'
      : 'This nickname is saved on this device.';
    dialog.showModal();
    dialog.scrollTop = 0;
    refresh();
  }

  dialog.onclose = () => { request++; };
  $('menuScores').onclick = () => open(selected.lift);
  $('runScores').onclick = () => open(recordKey());
  $('closeBoard').onclick = () => dialog.close();
  $('refreshBoard').hidden = !project;
  $('refreshBoard').onclick = route.onchange = refresh;
  $('nameForm').onsubmit = (event) => {
    event.preventDefault();
    name = $('riderName').value.trim();
    try {
      localStorage.setItem(nameKey, name);
      $('nameNote').textContent = 'Saved for future runs.';
    } catch {
      $('nameNote').textContent = 'Nickname set for this session only.';
    }
  };
  window.addEventListener('online', () => dialog.open ? refresh() : sync());
  sync();
  return { save };
})();
