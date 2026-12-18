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
  image.src = new URL(name+'.png'+(name.startsWith('right')?'?v=20':''),spriteRoot);
  return image.decode().then(()=>{
    alpine.set(name,image);
    return true;
  },()=>false);
}
const riderReady = Promise.all([...angles,'air'].map(preloadSprite)).then(ok=>ok.every(Boolean));
const resortReady = Promise.all([...scenery,'skierL','skier','skierR'].map(preloadSprite));

function drawRider(ctx,x,y,edge,time,tuck=0) {
  // The physics edge already eases through neutral. Small residual roll
  // covers the intervals between the illustrated directions.
  const intensity = Math.abs(edge);
  const level = intensity<neutralEdge ? 0 : intensity<.57 ? 1 : intensity<.84 ? 2 : 3;
  const offset = Math.sign(edge)*level;
  const airborne = tuck>.48;
  const pose = alpine.get(airborne?'air':angles[3+offset]) || alpine.get('center');
  if (!pose) return false;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(level===3 ? Math.sign(edge)*.21 : (offset/3-edge)*.32);
  const size = 124;
  ctx.drawImage(pose,-size/2,-174*size/256,size,size);
  ctx.restore();
  return true;
}
