// Keep the supplied hat, face and beer hand intact through both turns.
const riderImage = new Image();
riderImage.src = new URL('assets/directional/torso.png',document.currentScript.src || document.baseURI);
const riderReady = riderImage.decode().then(()=>true,()=>false);

// Grounded Adam. Local origin is the board center. Positive edge turns right.
// The same rig draws the game and exports the five reference directions.
function drawRider(ctx, x, y, edge, time, tuck=0) {
  const ink = '#211e25', green = '#41633c', gold = '#ffc443';
  const e = Math.abs(edge) < .012 ? 0 : edge;
  const turn = e * Math.PI * .4, lean = Math.abs(e);
  const bob = Math.sin(time * Math.PI * 10 / 3);
  const drop = lean * 11 + bob * 1.4 + tuck * 10;
  const sin = Math.sin(turn), cos = Math.cos(turn);
  // Project board-local coordinates onto the same snow plane as the bindings.
  const project = (u,v,h) => [u*cos+v*sin, .65*(v*cos-u*sin)-h];
  const p = (u,v,h) => {
    const a = project(u,v,h);
    a[0] += e*h*.34;
    return a;
  };
  function finish(color, stroke=1.6) {
    ctx.fillStyle=color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle=ink;
      ctx.lineWidth=stroke;
      ctx.stroke();
    }
  }
  function oval([a,b],w,h,color,stroke,angle=0) {
    ctx.beginPath();
    ctx.ellipse(a,b,w,h,angle,0,2*Math.PI);
    finish(color,stroke);
  }
  function line(a,b,color,w) {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.strokeStyle=color;
    ctx.lineWidth=w;
    ctx.stroke();
  }
  function tube(a,b,color,w) {
    line(a,b,ink,w+3);
    line(a,b,color,w);
    line([a[0]-2,a[1]-1],[b[0]-2,b[1]-1], 'rgba(255,255,218,.18)',w*.28);
  }
  function rect(a,b,w,h,r,color,stroke) {
    ctx.beginPath();
    ctx.roundRect(a,b,w,h,r);
    finish(color,stroke);
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.lineCap=ctx.lineJoin='round';
  ctx.save();
  ctx.scale(1,.65);
  ctx.rotate(-turn);
  rect(-10,-40,20,80,10,'#b6662b',2);
  rect(-10,-42,20,80,10,gold,2);
  rect(4,-36,4,65,2,'#ec8d17',0);
  rect(-7,-35,3,64,2,'#ffe885',0);
  for (const side of [-1,1]) rect(-9,side*16-6,18,12,3,'#495967');
  line([-5,29],[0,33],'#ad5320',2);
  line([5,29],[0,33],'#ad5320',2);
  ctx.restore();

  const hip=p(0,0,24-drop*.65);
  const shoulder=p(0,0,43-drop);
  const hand=p(14,27+7*Math.max(0,e),33-drop+e*4+bob+lean*4);
  function arm(s) {
    const elbow=p(s*13,s*18,35-drop+s*e*5);
    const glove=s>0?hand:p(-26,-27,33-drop+e*8);
    tube(shoulder,elbow,green,10);
    tube(elbow,glove,green,9);
    oval(glove,6,5,'#34343c');
  }
  const illustrated = riderImage.complete && riderImage.naturalWidth > 0;
  if (!illustrated) arm(-1);
  for (const s of [-1,1]) {
    const foot=project(1,s*16,5);
    const knee=p(7+lean*5+tuck*5,s*14,15-drop*.4);
    tube(hip,knee,'#627fa0',13);
    tube(knee,foot,'#6986a7',11);
    oval(foot,10,5,'#383737',1.8,-turn*.65);
    oval(foot,6,3,'#565047',1,-turn*.65);
    for (const k of [-2,1]) line([foot[0]+k-1,foot[1]-3],[foot[0]+k+1,foot[1]],'#d6cbb3',1);
  }
  if (illustrated) {
    ctx.translate(...hip);
    // Shoulders follow the board in yaw. The near hand drops forward
    // while the far hand swings uphill, independently of the head.
    const yaw=turn*.8, depth=Math.sin(yaw);
    const span=Math.cos(yaw);
    ctx.rotate(e*.39);
    oval([0,-3],15,7,"#345121",1.6);
    ctx.scale(.68,.68-tuck*.065);
    function sleeve(side) {
      const near=side*depth;
      ctx.save();
      ctx.translate(side*18*span,-38+near*6);
      ctx.rotate(depth*.32+side*tuck*.32);
      ctx.scale(.82+.18*span+near*.12,1+near*.12);
      const start=side<0 ? 0 : 91;
      ctx.drawImage(riderImage,start,44,49,48,side<0?-45:-4,0,49,48);
      ctx.restore();
    }
    const front=e<0?-1:1;
    sleeve(-front);
    tube([0,-7],[depth*5,-32],"#345121",36);
    ctx.drawImage(riderImage,47,45,46,43,-23*span, -43,46*span,43);
    sleeve(front);
    ctx.translate(depth*10,-48);
    ctx.rotate(-e*.21);
    ctx.clip(new Path2D("M-34 -40 H34 V4 L22 9 Q14 31 0 30 Q-16 30 -23 9 L-34 5 Z"));
    ctx.drawImage(riderImage,36,0,68,70,-34,-40,68,70);
    ctx.restore();
    return;
  }
  tube(hip,shoulder,'#2b4938',23);
  for (let i=0;i<4;i++) {
    const t=i/3;
    const center=[hip[0]*(1-t)+shoulder[0]*t,hip[1]*(1-t)+shoulder[1]*t];
    oval(center,13+i*.55,6,i===3?'#537648':green,1.3,e*.23);
    oval([center[0]-5,center[1]-1],6,2,'#698850',0,e*.23);
    oval([center[0]+8,center[1]+1],4,3,'#2b4832',0);
  }
  line([shoulder[0]+cos*7,shoulder[1]],[hip[0]+cos*7,hip[1]],ink,1.3);
  arm(1);
  ctx.save();
  ctx.translate(...hand);
  ctx.rotate(.13+e*.22);
  rect(-5,-14,10,17,2,'#e6e5de');
  rect(-4,-10,8,8,1,'#a5bcc2',0);
  oval([0,-6],2.6,3,'#c75c36',.7);
  line([-3,-12],[-3,0],'white',1.2);
  oval([0,-14],5,2,'#b6c4c9',1);
  oval([-4,0],3,4,'#34343c',1);
  ctx.restore();

  ctx.translate(...p(0,2,59-drop));
  ctx.rotate(e*.24);
  oval([0,0],15.5,17,'#cb875e',1.8);
  oval([1,-1],14,16,'#f4bf91',0);
  for (const side of [-1,1]) {
    oval([side*11,5],3,2,'#eb966f',0);
    for (let j=0;j<3;j++) {
      const x=side*(7+j*2);
      line([x,13-j*1.5],[x+side*.7,12-j*1.5],'#835742',.8);
    }
  }
  oval([-13,2],4,5,'#e5a478',1.3);
  oval([-13,-3],3,5,'#563627',1);
  for (let i=0;i<4;i++) oval([-15+i*3,-6-i],3,4,'#5a3824',1,.6);
  // Backward cap. Keep the monogram readable through both turns.
  oval([-14,-11],12,3,'#654029',1.6,-.27);
  ctx.beginPath();
  ctx.moveTo(-16,-7);
  ctx.bezierCurveTo(-18,-29,13,-29,15,-10);
  ctx.quadraticCurveTo(0,-13,-16,-7);
  finish('#563621');
  oval([-6,-17],6,2,'#805333',0,-.38);
  line([7,-19],[10,-12],'#966942',1);
  line([-8,-19],[-10,-10],'#966942',1);
  oval([-2,-22],2,1.6,gold,1);
  ctx.textAlign="left";
  ctx.font='bold 9px Georgia,serif';
  ctx.fillStyle=gold;
  ctx.fillText('S',-5,-13);
  ctx.fillText('D',-2,-11);
  ctx.translate(3+e*3,0);
  for (const s of [-1,1]) {
    oval([s*6,-2],6.6,7.4,'#fffdf6',1.2);
    oval([s*6+e*2,0],1.25,1.65,ink,0);
    line([s*3,-10.5],[s*9,-8.5],ink,1.5);
  }
  ctx.beginPath();
  ctx.moveTo(0,2);
  ctx.quadraticCurveTo(6,5,1,6);
  finish('#f4bf91',1);
  oval([0,10],5.5,3.3,'#582c31',1.2,-.09);
  oval([1,11.6],2.7,1,'#e68a79',0);
  line([-4,9],[3,8.6],'white',1.7);
  ctx.restore();
}
