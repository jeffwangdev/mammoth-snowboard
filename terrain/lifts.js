'use strict';

// Offsets separate nearby touch targets. Every leader ends at the imported
// upper terminal, in the same south-up projection as mountain.webp.
const pins = [
  ['23', 86, 26],
  ['P', 66, 17],
  ['3', 62, 34],
  ['1', 76, 53],
  ['2', 60, 51],
  ['11', 89, 80],
  ['16', 46, 46],
  ['17', 37, 67],
  ['8', 32, 48],
  ['15', 24, 30],
];
let selected = realRuns.find((t) => t.pin === '23');

function project([x, y]) {
  const [east, south, west, north] = mountain.bounds;
  return [(400 * (x - east)) / (west - east), (320 * (y - south)) / (north - south)];
}
function pathData(points) {
  return 'M' + points.map((p) => project(p).join(',')).join(' L');
}
function liftName(pin) {
  const name = mountain.lifts[pin].name;
  return pin === 'P' || name.startsWith('Chair') ? name : name + ' · ' + pin;
}
function chooseLift(pin) {
  const options = realRuns.filter((t) => t.pin === pin);
  showTrip(options.find((t) => t.station) || options[0]);
}
function showTrip(t) {
  selected = t;
  const lift = mountain.lifts[t.pin];
  $('liftList').value = t.pin;
  for (const pin of document.querySelectorAll('.pin')) {
    pin.setAttribute('aria-pressed', String(pin.value === t.pin));
  }
  $('ascent').setAttribute('d', pathData(lift.ends));
  let last = lift.ends[1],
    links = '',
    trail = '';
  for (const points of t.sections) {
    links += pathData([last, points[0]]);
    trail += pathData(points);
    last = points.at(-1);
  }
  $('descent').setAttribute('d', trail);
  $('routeBorder').setAttribute('d', trail);
  $('links').setAttribute('d', links);
  const options = realRuns.filter((other) => other.pin === t.pin);
  $('choices').replaceChildren();
  if (options.length > 1) {
    for (const option of options) {
      const button = document.createElement('button');
      button.textContent =
        option.name === 'Upper Road Runner'
          ? option.legs.length > 1
            ? 'Full Road Runner'
            : 'Upper only'
          : option.name;
      button.setAttribute('aria-pressed', String(t === option));
      button.onclick = () => showTrip(option);
      $('choices').append(button);
    }
  }
  $('rating').textContent =
    t.icon + ' ' + { '🟢': 'Easy', '🔵': 'Blue', '◆': 'Black', '◆◆': 'Expert' }[t.icon];
  $('trailNames').textContent = [
    ...t.legs.map((l) => l.name.replace(' (green)', '')).filter((v, i, a) => v !== a[i - 1]),
    t.base,
  ].join(' › ');
  const bestScore = (records[t.lift]?.score || 0).toLocaleString();
  const baseScore = (records[t.lift + ' / Base']?.score || 0).toLocaleString();
  const personalBest = t.station ? 'McCoy ' + bestScore + ' · Base ' + baseScore : 'Best ' + bestScore;
  $('metrics').textContent = (t.len / 1000).toFixed(2) + ' km  ·  ' + t.drop + ' m drop  ·  ' + personalBest;
  $('tip').textContent = t.station ? 'McCoy Station · Stay left to stop or ride through to The Mill.' : '';
  $('ride').textContent = t.pin === 'P' ? 'Board Panorama Gondola' : 'Ride chair ' + t.pin;
}

function showLifts() {
  if (!$('liftList').length) {
    for (const [id, u, v] of pins) {
      const label = liftName(id);
      $('liftList').add(new Option(label, id));
      const button = document.createElement('button');
      button.className = 'pin';
      button.value = button.textContent = id;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.style.left = u + '%';
      button.style.top = v + '%';
      button.onclick = () => chooseLift(id);
      $('mountainMap').append(button);
      const [x, y] = project(mountain.lifts[id].ends[1]);
      const leader = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      leader.setAttribute('d', 'M' + u * 4 + ',' + v * 3.2 + ' L' + x + ',' + y);
      $('leaders').append(leader);
    }
    $('liftList').onchange = (event) => chooseLift(event.target.value);
    $('ride').onclick = () => rideLift(selected);
  }
  showTrip(selected);
  $('extras').open = false;
  $('routes').replaceChildren();
  for (const t of TRAILS.filter((t) => !t.pin)) {
    const button = document.createElement('button');
    button.textContent = t.icon + ' ' + t.lift;
    const info = document.createElement('small');
    info.textContent =
      (t.line
        ? 'Mapped · hike access'
        : t.name + (t.station ? ' → McCoy' : '') + (t.base ? ' → ' + t.base : '')) +
      ' · Best ' +
      Math.max(records[t.lift]?.score || 0, records[t.lift + ' / Base']?.score || 0);
    button.append(info);
    const pin = t === classicSummit ? 'P' : t.lift.match(/\d+$/)?.[0];
    button.onclick = () => (pin ? rideLift(t, pin) : start(t));
    $('routes').append(button);
  }
}

function rideLift(t, pin = t.pin) {
  if (state !== 'menu') return;
  const art = pin === 'P' ? ['gondola', 'boarding'] : ['seated', 'emptySeat', 'boarding'];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || art.some((id) => !$(id).naturalWidth))
    return start(t);
  state = 'lift';
  const panorama = pin === 'P';
  if (!t.pin) {
    for (const marker of document.querySelectorAll('.pin'))
      marker.setAttribute('aria-pressed', String(marker.value === pin));
    $('ascent').setAttribute('d', pathData(mountain.lifts[pin].ends));
    for (const id of ['descent', 'links', 'routeBorder']) $(id).removeAttribute('d');
  }
  $('menu').classList.add('riding');
  $('selection').hidden = true;
  $('mountainMap').inert = true;
  $('transport').hidden = false;
  $('arrival').textContent = liftName(pin);
  $('instructions').textContent = 'Heading up to ' + t.name + '…';
  $('gondola').hidden = !panorama;
  $('skip').focus({ preventScroll: true });
  const [bottom, top] = mountain.lifts[pin].ends.map(project);
  const started = performance.now();
  let frame;
  function arrive() {
    cancelAnimationFrame(frame);
    $('skip').onclick = null;
    $('menu').classList.remove('riding');
    $('instructions').textContent = 'Tap a lift at the top of its line to pick your run.';
    $('selection').hidden = false;
    $('mountainMap').inert = false;
    $('transport').hidden = true;
    start(t);
  }
  function animate(now) {
    const elapsed = now - started;
    if (elapsed >= 3000) return arrive();
    const board = clamp(elapsed / 780, 0, 1);
    const progress = clamp((elapsed - 880) / 1920, 0, 1);
    const up = progress * progress * (3 - 2 * progress);
    $('passenger').setAttribute('cx', bottom[0] + (top[0] - bottom[0]) * up);
    $('passenger').setAttribute('cy', bottom[1] + (top[1] - bottom[1]) * up);
    $('seated').hidden = panorama || board < 1;
    $('emptySeat').hidden = panorama || board === 1;
    $('boarding').hidden = board === 1;
    $('boarding').style.left = 45 - 14 * board + '%';
    const position = 31 - 53 * (1 - board) ** 2 + 42 * up;
    $('carrier').style.left = position + '%';
    $('carrier').style.top = 55 - 0.48 * position + 'px';
    $('boarding').style.bottom = 16 + 12 * board - 12 * Math.sin(Math.PI * board) + 'px';
    $('trees').style.backgroundPositionX = -up * 640 + 'px';
    frame = requestAnimationFrame(animate);
  }
  $('skip').onclick = arrive;
  animate(started);
  $('transport').scrollIntoView({ block: 'nearest' });
}
