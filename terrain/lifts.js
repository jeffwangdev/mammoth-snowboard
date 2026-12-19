'use strict';

// Offsets separate nearby touch targets. Every leader ends at the imported
// upper terminal, in the same south-up projection as mountain.webp.
const pins = [
  ['23', 86, 26],
  ['P', 69, 16],
  ['3', 61, 33],
  ['1', 77, 53],
  ['2', 60, 52],
  ['11', 89, 80],
  ['16', 45, 47],
  ['17', 36, 69],
  ['8', 29, 49],
  ['15', 21, 29],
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
  $('tip').textContent = t.station ? 'Stop left at McCoy or ride through to The Mill.' : '';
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
}

function rideLift(t) {
  const pin = t.pin;
  if (state !== 'menu') return;
  const panorama = pin === 'P';
  const art = panorama ? ['gondola', 'emptyCabin', 'sierra'] : ['seated', 'emptySeat', 'sierra'];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || art.some((id) => !$(id).naturalWidth))
    return start(t);
  state = 'lift';
  $('menu').classList.add('riding');
  $('selection').hidden = true;
  $('mountainMap').inert = true;
  $('transport').hidden = false;
  $('arrival').textContent = liftName(pin);
  $('instructions').textContent = 'Heading up to ' + t.name + '…';
  $('gondola').hidden = $('emptyCabin').hidden = !panorama;
  $('seated').hidden = $('emptySeat').hidden = panorama;
  $('skip').focus({ preventScroll: true });
  const [bottom, top] = mountain.lifts[pin].ends.map(project);
  const started = performance.now();
  let frame;
  function arrive() {
    cancelAnimationFrame(frame);
    $('skip').onclick = null;
    $('menu').classList.remove('riding');
    $('instructions').textContent = 'Tap a lift to choose your run.';
    $('selection').hidden = false;
    $('mountainMap').inert = false;
    $('transport').hidden = true;
    start(t);
  }
  function animate(now) {
    const elapsed = now - started;
    if (elapsed >= 3000) return arrive();
    const up = ease(elapsed / 3000);
    $('passenger').setAttribute('cx', bottom[0] + (top[0] - bottom[0]) * up);
    $('passenger').setAttribute('cy', bottom[1] + (top[1] - bottom[1]) * up);
    // Swing about the cable grip as the lift accelerates and coasts into the station.
    const swing = 5 * Math.sin(elapsed * 0.005) * Math.exp(-elapsed / 1800);
    $('sky').style.setProperty('--up', up);
    $('carrier').style.transform = 'translate(-50%, -7%) rotate(' + swing + 'deg)';
    frame = requestAnimationFrame(animate);
  }
  $('skip').onclick = arrive;
  animate(started);
  $('transport').scrollIntoView({ block: 'nearest' });
}
