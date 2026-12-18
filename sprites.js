'use strict';

// Source windows exclude neighboring artwork. Coordinates are in the pack's
// 192px space. Register each pose at the board or feet, not the padded bounds.
const clips = {
  jump:        [8, 96, 165],
  spin:        [8, 89, 161, 0, 165],
  backflip:    [8, 95, 166],
  crash:       [8, 96, 164, 0, 166],
  recovery:    [7, 102, 156],
  run:         [5, 97, 162, 40, 170, 133],
  lunge:       [4, 103, 162, 21, 170, 176],
  catch:       [4, 96, 164]
};
// Source-space head centers follow the baked run, dive and tackle poses.
const babyHeads = {
  run: [[97,99],[96,95],[94,95],[92,96],[89,94]],
  lunge: [[106,107],[104,109],[106,102],[116,101]],
  catch: [[96,95],[84,97],[80,91],[76,89]]
};
const babyFace = new Image();
babyFace.src = 'assets/sprites/babyzilla/young.png';
const faceReady = babyFace.decode().then(()=>true,()=>false);

function lineSleeve(ctx,x,y,endX,endY) {
  ctx.beginPath();
  ctx.moveTo(x,y);
  ctx.lineTo(endX,endY);
  ctx.strokeStyle='#201822';
  ctx.lineWidth=11;
  ctx.stroke();
  ctx.strokeStyle='#c43229';
  ctx.lineWidth=8;
  ctx.stroke();
}

function fitBabyFace(ctx, image, name, i) {
  const [x,y] = babyHeads[name][i];
  const size = name==='run' ? 74 : 82;
  ctx.save();
  ctx.clearRect(x-42,y-36,84,50);
  ctx.clearRect(x-42,y+14,34,10);
  ctx.clearRect(x+18,y+14,21,13);
  if (name==='lunge' && i>=2) {
    const reach = i===2 ? 141 : 152;
    lineSleeve(ctx,x+18,y+27,reach,y+21);
    ctx.drawImage(image,reach-2,y+8,22,23,reach-2,y+8,22,23);
  }
  ctx.translate(x,y);
  ctx.rotate(name==='lunge' ? .18 : -.04);
  ctx.drawImage(babyFace,-size*.46,-size*.48,size,size*.95);
  ctx.restore();
  if (name==='catch' && i>=2) {
    // Keep Adam's hat and the baby's grabbing hands in the foreground.
    ctx.save();
    ctx.clip(new Path2D(i===2
      ? 'M53 120 L90 120 Q115 103 139 133 L151 160 H53Z'
      : 'M42 110 L83 121 Q98 85 131 106 L149 157 H42Z'));
    ctx.drawImage(image,0,0);
    ctx.restore();
  }
}

const artwork = new Map();
const artworkReady = Promise.all(Object.entries(clips).map(async ([name, spec]) => {
  // Skip damaged or unused source frames entirely.
  const selected = {jump:[0,1,7], spin:[0,1,2,4,5,6,7], backflip:[1,6], crash:[0,1,2,5,6,7]};
  const [count, cx, feet, left=0, bottom=192, right=192] = spec;
  const actor = ['run','lunge','catch'].includes(name) ? 'babyzilla' : 'adam';
  try {
    const frames = await Promise.all(Array.from({length:count}, async (_, i) => {
      if (selected[name] && !selected[name].includes(i)) return null;
      const image = new Image();
      image.src = 'assets/sprites/'+actor+'/'+name+'_0'+i+'.png';
      await image.decode();
      const frame = document.createElement('canvas');
      frame.width = frame.height = 192;
      const ctx = frame.getContext('2d');
      const x0 = name==='catch' && i===0 ? 40 : left;
      const x1 = name==='catch' ? [150,150,192,192][i] : right;
      const anchor = name==='recovery' ? [150,150,152,157,157,158,159][i] :
                     name==='catch' ? [164,165,161,155][i] : feet;
      ctx.drawImage(image,x0,0,x1-x0,bottom,96-cx+x0,170-anchor,x1-x0,bottom);
      if (name==='run') {
        // Adjacent snow plumes only overlap the bottom corners.
        ctx.clearRect(113,145,79,47);
      }
      if (actor==='babyzilla' && await faceReady) {
        ctx.translate(96-cx,170-anchor);
        fitBabyFace(ctx,image,name,i);
      }
      return frame;
    }));
    artwork.set(name, frames);
  } catch {
    console.warn('Using procedural fallback for '+name);
  }
}));

function paintPose(name, index, px, py, size, angle=0) {
  const pose = artwork.get(name)?.[index];
  if (!pose) return false;
  g.save();
  g.translate(px,py-36*size);
  g.rotate(angle);
  g.scale(size,size);
  g.drawImage(pose,-96,-134);
  g.restore();
  return true;
}

let rideTime=0, launchSpeed=0, catchTime=0;
function riderPose() {
  const px=sx(x), py=P-air*.72;
  if (air>0) {
    // The middle flip crops contain overlapping faces. Rotate a single
    // unrotated tuck through the actual angle, including reverse flips.
    if (flip!==flipGoal && spin===goal) {
      const progress=1-Math.abs(flipGoal-flip)/(2*Math.PI);
      return paintPose('backflip', progress<.5 ? 1 : 6, px,py,1.18,flip);
    }
    if (spin!==goal) {
      const progress=1-Math.abs(goal-spin)/(2*Math.PI);
      const i=clamp(Math.floor(progress*8),0,7);
      // Reverse baked poses for the opposite direction. Frame 3 cuts off the cap.
      // Only apply a separate somersault for a simultaneous flip.
      return paintPose('spin',[0,1,2,2,4,5,6,7][goal>spin?i:7-i],px,py,1.1,flip);
    }
    const phase=clamp((launchSpeed-az)/(2*launchSpeed),0,1);
    if (typeof drawRider === "function") {
      drawRider(g,px,py,edge,rideTime,Math.sin(Math.PI*phase));
      return true;
    }
    // Use intact takeoff and landing poses in place of flat-cut heads.
    return paintPose('jump',phase<.12?0:phase<.85?1:7,px,py,1.15,-.38*Math.sin(Math.PI*phase));
  }
  if (inv>0) {
    const elapsed=1.3-inv;
    if (elapsed<.65) {
      const i=Math.floor(elapsed*8/.65);
      return paintPose('crash',[0,1,2,2,5,5,6,7][i],px,py,1.1,i===3?-.25:0);
    }
    return paintPose('recovery',Math.min(6,Math.floor((elapsed-.65)*7/.65)),px,py,1.05);
  }
  if (typeof drawRider !== "function") return false;
  drawRider(g,px,py,edge,rideTime);
  return true;
}

function pursuerPose() {
  const px=sx(babyX), py=Math.max(119,P-gap*.32);
  const lunging=gap<110;
  const index=lunging?Math.floor((110-gap)/20):Math.floor(rideTime*10)%5;
  if (!artwork.has(lunging?'lunge':'run')) return false;
  oval(px,py+2,38,9,'#8db3c688');
  return paintPose(lunging?'lunge':'run',index,px,py,1.04);
}

function drawCharacters() {
  if (state==='catch') {
    const i=Math.min(3,Math.floor(catchTime*10));
    if (i<2) {
      paintPose('catch',i,sx(babyX),P-35+i*20,1.15);
      adam();
    } else {
      // The last two poses already include Adam.
      paintPose('catch',i,sx(x),P,1.15);
    }
    return;
  }
  if (chase && !pursuerPose()) baby();
  adam();
}
