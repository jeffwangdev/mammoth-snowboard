'use strict';
let countFrame;
function showRecap(complete, previous) {
  const total = Math.floor(score);
  const record = total > previous;
  const result = $('results');
  result.dataset.outcome = caught ? 'caught' : complete ? 'escaped' : 'ended';
  $('resultTitle').textContent = caught
    ? 'Babyzilla caught you!'
    : complete
      ? 'You escaped!'
      : 'Run finished';
  $('courseName').textContent =
    r.name +
    '  /  ' +
    (stoppedAtLodge
      ? 'McCoy Station'
      : complete
        ? r.base
        : legName(d) === r.name
          ? 'Run report'
          : legName(d));
  $('record').textContent = record ? 'New personal best' : 'Personal best · ' + best().toLocaleString();
  $('recapArt').src = caught
    ? 'assets/sprites/babyzilla/young.png'
    : complete
      ? 'assets/alpine/trumpet.png'
      : 'assets/alpine/air.png';
  const seconds = Math.floor(rideTime);
  const stats = [
    ['Distance', Math.min(Math.round(r.len), Math.round(d)).toLocaleString() + ' m'],
    ['Run time', Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')],
    ['Top speed', Math.round(topSpeed * 0.16) + ' mph'],
    ['Clean landings', landings],
    ['Rings', rings],
    ['Wipeouts', crashes],
    ['Skiers eaten', skierMeals],
    ['Mammoths eaten', mammothMeals],
  ];
  $('resultStats').replaceChildren();
  for (const [label, value] of stats) {
    const tile = document.createElement('div');
    const dt = document.createElement('dt'),
      dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    tile.style.animationDelay = 0.12 + $('resultStats').childElementCount * 0.055 + 's';
    tile.append(dt, dd);
    $('resultStats').append(tile);
  }
  window.scrollTo(0, 0);
  cancelAnimationFrame(countFrame);
  const startTime = performance.now();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(now) {
    if (state !== 'done') return;
    const t = reduced ? 1 : clamp((now - startTime) / 950, 0, 1);
    $('pointsTotal').textContent = Math.round(total * (1 - (1 - t) ** 3)).toLocaleString();
    if (t < 1) countFrame = requestAnimationFrame(tick);
  }
  tick(startTime);
}
