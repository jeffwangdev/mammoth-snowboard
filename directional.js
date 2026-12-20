'use strict';

// GPT Image frames share a 256px cell. The midpoint of the bindings is
// (128,174), even when the head and board tips move outside the stance.
const spriteRoot = new URL('assets/alpine/', document.currentScript.src);
const neutralEdge = 0.19;
const angles = ['left3','left2','left1','center','right1','right2','right3'];
const alpine = new Map();
if (typeof backupPNG !== "undefined") {
  for (const [key,url] of Object.entries(backupPNG)) {
    const image = new Image();
    image.src = url;
    image.onload = () => { if (!alpine.has(key)) alpine.set(key,image); };
  }
}
const scenery = ['fir','mammoth','sign','groomer','cabin','lodge','tower','pine','spruce','twins','trot','leap','trumpet'];
function preloadSprite(name) {
  const image = new Image();
  // Change the asset URL too so installed copies discard the old forward-facing poses.
  const strip = ['hotdog', 'cheer', 'follow'].includes(name);
  const ext = strip || name === 'sprawl' || name === 'stomp' ? '.webp' : '.png';
  const version = name === 'follow' ? '?v=49' : name.startsWith('right') ? '?v=20' : '';
  image.src = new URL(name + ext + version, spriteRoot);
  return image.decode().then(()=>{
    if (strip) {
      for (let i = 0; i < image.width / 256; i++) {
        const frame = document.createElement('canvas');
        frame.width = frame.height = 256;
        frame.getContext('2d').drawImage(image, -i * 256, 0);
        alpine.set(name + i, frame);
      }
    } else alpine.set(name,image);
    return true;
  },()=>false);
}
const riderReady = Promise.all([...angles,'air'].map(preloadSprite)).then(ok=>ok.every(Boolean));
const resortReady = Promise.all([...scenery,'skierL','skier','skierR','sprawl','stomp','hotdog','cheer','follow'].map(preloadSprite));

const riderRect = [-62, -174 * 124 / 256, 124, 124];
function riderStance(edge, tuck = 0) {
  // The physics edge already eases through neutral. Small residual roll
  // covers the intervals between the illustrated directions.
  const intensity = Math.abs(edge);
  const level = intensity<neutralEdge ? 0 : intensity<.57 ? 1 : intensity<.84 ? 2 : 3;
  const offset = Math.sign(edge)*level;
  const image = alpine.get(tuck > .48 ? 'air' : angles[3 + offset]) || alpine.get('center');
  const angle = level === 3 ? Math.sign(edge) * .21 : (offset / 3 - edge) * .32;
  return { image, angle };
}

function drawRider(ctx,x,y,edge,time,tuck=0) {
  const { image, angle } = riderStance(edge, tuck);
  if (!image) return false;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(image, ...riderRect);
  ctx.restore();
  return true;
}
