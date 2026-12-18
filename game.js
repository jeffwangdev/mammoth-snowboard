'use strict';
const $=id=>document.getElementById(id),c=$('canvas'),g=c.getContext('2d'),W=600,H=760,P=190,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rnd=(a,b)=>a+Math.random()*(b-a);
let flip=0,flipGoal=0;let chase=false,gap=0,babyX=0,caught=false,rings=0,grabStyle=0,airSteer=0,spinCount=0;let records={};try{records=JSON.parse(localStorage.getItem('mammoth-v08-records')||'{}')}catch{}
let r=TRAILS[0],state='menu',x,cam,vx,input,edge,speed,world,d,score,air,az,spin,goal,grab,grabUsed,points,landings,crashes,inv,next,objects,tracks,snow,toast,tt,last=0,steer=null;
const gestures=new Map();
function center(z){return 300+r.amp*(.72*Math.sin(z/r.wave*2*Math.PI)+.65*Math.sin(z/r.wave*3.1))}
function width(z){return r.width*(.9+.1*Math.cos(z/550))}
function sx(v){return v-cam+300}
function best(){return records[r.lift]?.score||0}
function menu(){state='menu';document.body.classList.remove('playing');$('menu').hidden=false;$('play').hidden=true;$('results').hidden=true;$('routes').replaceChildren();TRAILS.forEach(t=>{let b=document.createElement('button');b.textContent=t.icon+' '+t.lift;let s=document.createElement('small');s.textContent=t.name+(t.base?' → '+t.base:'')+' · Best '+(records[t.lift]?.score||0);b.append(s);b.onclick=()=>start(t);$('routes').append(b)})}
function clear(){input=0;steer=null;gestures.clear()}
function msg(s){toast=s;tt=1.5}
function start(t){rideTime=catchTime=0;r=t;state='play';x=cam=center(0);vx=edge=world=d=score=air=az=spin=goal=grab=points=landings=crashes=inv=flip=flipGoal=0;grabUsed=false;speed=r.max*.85;chase=false;gap=0;babyX=x;caught=false;rings=0;grabStyle=0;airSteer=0;spinCount=0;next=400;objects=[];tracks=[];snow=[];clear();$('menu').hidden=true;$('results').hidden=true;$('play').hidden=false;document.body.classList.add('playing');$('pause').textContent='Pause';msg(r.name);populate()}
function add(z,x,type){objects.push({z,x,type,used:false})}
function populate(){while(next<world+H+240){let cc=center(next),ww=width(next)/2,k=Math.random(),type=k<.23?'ramp':k<.42?'coin':k<.65?'skier':k<.84?'rock':'tree';if(r===TRAILS[0]&&type==='rock')type='ramp';let xx=cc+rnd(-ww*.65,ww*.65);if(type==='coin'||type==='ramp'){let launch=next,rz=launch+r.max*.65,rx=center(rz)+rnd(-45,45);xx=clamp(rx,cc-ww*.45,cc+ww*.45);add(launch,xx,'ramp');add(rz,rx,'ring');next=rz+350}else add(next,xx,type);for(let s of [-1,1])add(next+rnd(-30,30),cc+s*(ww+rnd(35,100)),r===TRAILS[5]?'rock':'tree');next+=r.gap*rnd(.8,1.25)/(isFinite(r.len)?1:Math.min(1.7,1+d/2500))}}
function jump(big=false){if(state!=='play'||air>0||inv>.7)return;air=1;az=big?350:250;launchSpeed=az;spin=goal=grab=points=flip=flipGoal=0;grabUsed=false;spinCount=0;airSteer=0;input=0;steer=null;for(let p of gestures.values()){p.air=true;p.tx=p.lx;p.ty=p.ly;p.used=false}msg(big?'BIG AIR!':'OLLIE')}
function trick(dx,dy){if(state!=='play'||air<=0)return;if(Math.abs(dx)>Math.abs(dy)){let rem=(az+Math.sqrt(az*az+740*air))/370;if(Math.abs(goal-spin)>.1||rem<.24)return;goal+=Math.sign(dx)*Math.PI*2;spinCount++;points+=350;msg(spinCount===1?'360 SPIN':spinCount===2?'DOUBLE 360':'TRIPLE 360')}else {let rem=(az+Math.sqrt(az*az+740*air))/370;if(Math.abs(flipGoal-flip)>.1||rem<.30)return;flipGoal+=Math.sign(dy)*Math.PI*2;points+=500;msg(dy<0?'BACKFLIP':'FRONTFLIP')}}
function tweak(){trick(0,-100)}
function crash(){if(inv>0)return;crashes++;speed*=.42;inv=1.3;air=az=spin=goal=grab=points=flip=flipGoal=0;clear();msg('YARD SALE!')}
function finish(complete){if(!['play','pause','catch'].includes(state))return;let old=best();records[r.lift]={score:Math.max(old,Math.floor(score)),distance:Math.max(records[r.lift]?.distance||0,Math.floor(d))};try{localStorage.setItem('mammoth-v08-records',JSON.stringify(records))}catch{}state='done';clear();document.body.classList.remove('playing');$('play').hidden=true;$('results').hidden=false;$('resultTitle').textContent=caught?'CAUGHT BY BABYZILLA!':complete?'Escaped to '+r.base+'!':score>old?'New record!':'Run finished';$('resultStats').textContent=Math.floor(score)+' points · '+Math.floor(d)+' m · '+landings+' clean landings · '+crashes+' wipeouts · '+rings+' rings · Best '+best()}
function update(dt){rideTime+=dt;inv=Math.max(0,inv-dt);tt=Math.max(0,tt-dt);let command=air>0?0:input;edge+=(command-edge)*(1-Math.exp(-dt*(command===0?11:8)));vx+=(edge*Math.min(320,110+speed*.58)-vx)*(1-Math.exp(-dt*(air>0?1.4:command===0?14:8)));if(air>0){let future=center(world+speed*.35),half=width(world+speed*.35)/2;let safe=clamp(x,future-half*.65,future+half*.65);vx+=(clamp((safe-x)*3,-170,170)-vx)*Math.min(1,dt*5)}x+=vx*dt;let cc=center(world),ww=width(world)/2;x=clamp(x,cc-ww-155,cc+ww+155);let off=Math.abs(x-cc)>ww;cam+=(x-cam)*(1-Math.exp(-dt*4));let max=r.max+(isFinite(r.len)?0:Math.min(175,d*.055)),wanted=max*(.9+.1*Math.cos(world/420))*(1-.35*Math.abs(edge))*(off&&air<10?.45:1);speed+=(Math.max(45,wanted)-speed)*dt*(wanted<speed?2.1:3.25);world+=speed*dt;d+=speed*dt*.14;if(!chase&&d>=(isFinite(r.len)?r.len*.45:900)){chase=true;gap=380;babyX=x;msg('DADDY! THE BABY IS COMING!')}if(chase){babyX+=(x-babyX)*Math.min(1,dt*2);gap=clamp(gap+(speed-r.max*((r.icon==='🟢'?.64:.72)+.06*gap/540))*dt,0,540);if(gap<30){caught=true;if(artwork.has('catch')){state='catch';clear()}else finish(false);return}}score+=speed*dt*(off?.012:.035);
if(air>0){air+=az*dt;az-=370*dt;let diff=goal-spin;spin+=Math.sign(diff)*Math.min(Math.abs(diff),dt*11.5);grab=Math.max(0,grab-dt);let fd=flipGoal-flip;flip+=Math.sign(fd)*Math.min(Math.abs(fd),dt*9.5);if(air<=0){air=0;if(Math.abs(goal-spin)>.38||Math.abs(flipGoal-flip)>.38)crash();else if(points){let p=Math.floor(points*(points>350?1.25:1));score+=p;landings++;msg('CLEAN LANDING +'+p)}spin=goal=points=grab=flip=flipGoal=0;for(let [id,p] of gestures){p.air=false;p.used=false;if(steer===null)steer=id}}}
populate();for(let o of objects){if(o.type==='skier')o.x+=Math.sin(world/200+o.z)*dt*25;if(!o.used&&Math.abs(o.z-world)<Math.max(14,speed*dt+5)&&Math.abs(o.x-x)<(o.type==='ramp'?55:o.type==='ring'?55:24)){if(o.type==='ramp'){o.used=true;if(!air)jump(true)}else if(o.type==='ring'){if(air>45&&air<200){o.used=true;rings++;points+=500;msg('RING +500 ON LANDING')}}else if(air<20&&inv<=0){o.used=true;crash()}}}objects=objects.filter(o=>o.z-world>-250);if(!air){tracks.push({x,z:world});if(tracks.length>220)tracks.shift();if(Math.abs(edge)>.12||off)for(let i=0;i<3;i++)snow.push({x:x-edge*15,y:P,vx:-edge*rnd(45,170),vy:-speed*.45,life:.45})}for(let p of snow){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt}snow=snow.filter(p=>p.life>0);
$('score').textContent='SCORE '+Math.floor(score);$('speed').textContent=Math.round(speed*.16)+' MPH';$('distance').textContent=Math.floor(isFinite(r.len)?Math.max(0,r.len-d):d)+' M';$('best').textContent='BEST '+Math.max(best(),Math.floor(score));$('notice').textContent=tt>0?toast:chase?'BABYZILLA '+Math.round(gap*.14)+'m BEHIND':off?'DEEP SNOW — RETURN TO TRAIL':r.name;$('pad').textContent=air?'↔ SPIN · ↕ FLIP':Math.abs(input)<.05?'← DRAG & HOLD TO CARVE →':(input<0?'◀ LEFT ':'RIGHT ▶ ')+Math.round(Math.abs(input)*100)+'%';if(d>=r.len)finish(true)}
function poly(p,col){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=col;g.fill()}
function oval(x,y,a,b,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,a,b,0,0,Math.PI*2);g.fill()}
function line(x,y,X,Y,col,w){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.stroke()}
function box(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
// Animation is deterministic and reads only the simulation clock. Obstacle
// positions remain the collision anchors, including during gusts and turns.
function obj(o) {
  const y=o.z-world+P, x=sx(o.x);
  if(y < -100 || y > H+145 || (o.used && o.type==='ring')) return;
  const phase=o.z*.031;
  const wind=Math.sin(rideTime*2.4+phase*.08)+.4*Math.sin(rideTime*5+phase);
  g.save();
  g.translate(x,y);
  g.lineCap='round';
  switch(o.type) {
    case 'ring': {
      g.translate(0,-80);
      for(const [color,weight] of [['#b76c22',11],['#ffc43c',8],['#ffefa0',3]]) {
        g.beginPath();
        g.arc(0,0,48,0,Math.PI*2);
        g.strokeStyle=color;
        g.lineWidth=weight;
        g.stroke();
      }
      g.rotate(rideTime*3+phase);
      for(const side of [-1,1]) {
        g.beginPath();
        g.arc(0,0,48,-.45,.04);
        g.lineWidth=5;
        g.strokeStyle='#fff';
        g.stroke();
        poly([[48,-11],[51,-3],[58,0],[51,3],[48,11],[45,3],[38,0],[45,-3]],'#fff');
        g.rotate(Math.PI);
      }
      break;
    }
    case 'tree': {
      oval(9,4,30,8,'#87afc677');
      line(0,0,0,-28,'#784732',9);
      line(-2,-2,-2,-25,'#b68358',3);
      const size=.9+.12*Math.sin(phase);
      g.scale(size,size);
      for(let i=0;i<3;i++) {
        const w=32-i*5, top=-54-i*18, base=-8-i*19;
        const dx=wind*(1+i*1.7);
        poly([[-w,base],[dx,top],[w,base],[w*.42,base-3],[4,base+4],[-w*.5,base-1]],'#17505b');
        poly([[-w,base],[dx,top],[4,base-8],[-6,base-4],[-12,base-9]],'#388277');
        poly([[dx,top-4],[w*.8,base-9],[8,base-12],[0,base-7],[-10,base-14],[-w*.83,base-8]],'#b7d8ec');
        poly([[dx,top-4],[w*.55,base-16],[3,base-14],[-8,base-19],[-w*.83,base-8]],'#fff');
      }
      // Powder shaken loose at the branch tips.
      for(let k=0;k<4;k++) {
        const t=(rideTime*.87+Math.abs(phase)+k*.25)%1;
        g.globalAlpha=1-t;
        oval((k%2?22:-22)+wind*t*9,-60+t*t*56,2.8,2.4,'white');
      }
      break;
    }
    case 'rock':
      oval(6,4,24,7,'#94b6cd');
      poly([[-25,0],[-17,-20],[3,-28],[18,-18],[25,0],[5,5]],'#46596c');
      poly([[-25,0],[-17,-20],[3,-28],[-3,-5]],'#8599a8');
      poly([[-20,-12],[-15,-24],[3,-29],[17,-19],[20,-10],[5,-15],[-5,-10],[-11,-14]],'#c4def0');
      poly([[-18,-16],[-13,-24],[3,-29],[15,-20],[5,-21],[-6,-15]],'white');
      break;
    case 'ramp':
      oval(4,12,44,12,'#92b7d4');
      poly([[-40,-30],[40,-30],[34,22],[-34,22]],'#a2cde5');
      poly([[-40,-30],[40,-30],[34,5],[-34,5]],'white');
      for(const side of [-1,1]) {
        const pole=side*39;
        line(pole,-25,pole,-57,'#345269',3);
        const flap=Math.sin(rideTime*11+side+phase)*3;
        poly([[pole,-57],[pole+side*18,-51+flap],[pole,-44]],'#f06435');
        line(pole,-54,pole+side*7,-51+flap*.4,'#ffcd72',2);
      }
      for(let i=0;i<2;i++) {
        const ty=-6-14*i;
        const color=o.used?'#76aac6':i===Math.floor(rideTime*5)%2?'#f06b32':'#ffba55';
        line(-15,ty,0,ty-6,color,4);
        line(0,ty-6,15,ty,color,4);
      }
      line(-32,5,32,5,'#e78943',5);
      break;
    case 'skier': {
      const stride=Math.sin(rideTime*6+phase);
      const lean=Math.sin(world/200+o.z);
      oval(4,4,19,6,'#8fb5cc77');
      g.rotate(-lean*.23);
      for(const side of [-1,1]) {
        const foot=side*7;
        line(foot,-15,foot,16,'#9d3945',5);
        line(foot,-14,foot,10,'#ff7760',3);
        line(foot,2,lean*3,-10,'#294059',6);
        const hand=side*13, h=-12+side*stride*6;
        line(lean*5,-19,hand,h,'#843675',6);
        line(hand,h,side*19,h-17,'#364956',2);
        oval(side*19,h-17,3,1.6,'#364956');
        oval(hand,h,3,3,'#243b51');
      }
      line(lean*3,-9,lean*5,-22,'#b84989',15);
      line(lean*3,-12,lean*5,-15,'#ffd267',13);
      g.translate(lean*6,-29+Math.abs(stride)*2);
      oval(0,0,10,11,'#243b51');
      oval(0,-3,9,8,'#51aabd');
      oval(0,3,8,4,'#173548');
      line(-5,2,2,2,'#a0edf5',2);
      break;
    }
  }
  g.restore();
}
function adam(){let xx=sx(x);oval(xx+air*.18,P+7,18+air*.035,10,'#8db3c688');if(riderPose())return;g.save();g.translate(xx,P-air*.72);g.translate(0,-32);g.rotate(flip);g.translate(0,32);if(inv>0&&Math.floor(inv*12)%2===0)g.globalAlpha=.6;let yaw=Math.atan2(Math.sin(edge*1.257)*.65,Math.cos(edge*1.257))+spin,sn=Math.sin(yaw),cs=Math.cos(yaw),cr=grab?10:Math.abs(edge)*7;function pr(u,v,z){return [u*cs+v*sn+edge*z*.2,(-u*sn+v*cs)*.65-z]}function bone(a,b,col,w){{line(...pr(...a),...pr(...b),'#202832',w+3);line(...pr(...a),...pr(...b),col,w)}}g.save();g.scale(1,.65);g.rotate(-yaw);g.fillStyle='#e9a23c';g.beginPath();g.roundRect(-9,-35,18,70,9);g.fill();box(-9,-18,18,8,'#34485b');box(-9,10,18,8,'#34485b');g.restore();for(let s of [-1,1]){bone([0,s*11,23-cr],[5,s*17,11],'#7899b4',10);bone([5,s*17,11],[0,s*16,3],'#7899b4',8);bone([0,s*12,43-cr],[s*5,s*23,34-cr],'#487b50',9);bone([s*5,s*23,34-cr],grab&&s===1?(grabStyle===1?[0,-19,6]:grabStyle===3?[0,29,3]:[0,19,6]):[s*9,s*30,29-cr],'#487b50',8)}for(let u of [-9,9])poly([[u,-12,24-cr],[u,12,24-cr],[u,14,44-cr],[u,-14,44-cr]].map(p=>pr(...p)),u<0?'#315c3c':'#487b50');poly([[-9,-14,44-cr],[9,-14,44-cr],[9,14,44-cr],[-9,14,44-cr]].map(p=>pr(...p)),'#63966a');let hand=pr(9,30,29-cr);g.save();g.translate(...hand);g.rotate(-.18);box(-5,-15,11,19,'#29232d');box(-3,-13,7,15,'#e8edf0');box(-3,-9,7,7,'#70a6b7');oval(0,-13,4,2,'#aebdc5');g.restore();let h=pr(0,0,56-cr);oval(...h,19,22,'#202832');oval(h[0],h[1]+1,16,19,'#f2c59e');poly([[h[0]-17,h[1]-7],[h[0]-18,h[1]-19],[h[0]-8,h[1]-24],[h[0]+9,h[1]-22],[h[0]+17,h[1]-13],[h[0]+12,h[1]-8],[h[0]+4,h[1]-16],[h[0]-9,h[1]-12]],'#49382e');g.save();g.translate(h[0],h[1]-15);g.scale(cs<0?-1:1,1);poly([[-13,1],[-31,5],[-35,9],[-29,12],[-12,7]],'#29232d');poly([[-14,3],[-30,7],[-31,9],[-27,10],[-13,5]],'#513323');g.beginPath();g.moveTo(-20,3);g.bezierCurveTo(-22,-21,18,-25,20,1);g.lineTo(17,6);g.quadraticCurveTo(0,2,-20,6);g.closePath();g.fillStyle='#513323';g.fill();g.strokeStyle='#29232d';g.lineWidth=2.5;g.stroke();line(-7,-15,-10,2,'#805c40',1);line(8,-15,12,2,'#805c40',1);oval(0,-17,3,2,'#e8b64c');box(3,1,12,4,'#e8b64c');g.font='bold 12px Georgia';g.textAlign='center';g.fillStyle='#ffc84b';g.fillText('S',-3,-3);g.fillText('D',3,0);g.restore();if(sn<.35){let fx=h[0]+cs*5;for(let k of [-1,1]){oval(fx+k*7,h[1]-3,8,9,'#202832');oval(fx+k*7,h[1]-3,6.5,7.5,'#fff');oval(fx+k*7+cs*2,h[1]-2,2,2.5,'#202832');line(fx+k*7-5,h[1]-14,fx+k*7+5,h[1]-12,'#49382e',2)}line(fx,h[1]+1,fx+cs*5,h[1]+6,'#202832',2);oval(fx,h[1]+12,7,4,'#202832');line(fx-4,h[1]+10,fx+4,h[1]+10,'#fff',2)}else line(h[0]-12,h[1]-7,h[0]+12,h[1]-7,'#49382e',5);g.restore()}
function oldBaby(){let xx=sx(babyX),yy=Math.max(75,P-gap*.32);oval(xx,yy+10,35,13,'#8db3c688');oval(xx,yy-22,30,34,'#dceaf4');oval(xx,yy-8,24,16,'#fff');oval(xx,yy-57,31,29,'#f4c3a1');oval(xx-11,yy-61,4,5,'#253e50');oval(xx+11,yy-61,4,5,'#253e50');oval(xx,yy-45,9,7,'#df7786');line(xx,yy-84,xx+7,yy-93,'#9b6548',5);line(xx-22,yy-24,xx-42,yy-39,'#dceaf4',15);line(xx+22,yy-24,xx+42,yy-39,'#dceaf4',15);g.fillStyle='#173d50';g.font='bold 12px system-ui';g.textAlign='center';g.fillText('BABYZILLA',xx,yy-98)}
function baby(){let xx=sx(babyX),yy=Math.max(100,P-gap*.32),a=Math.sin(world/23);g.save();g.translate(xx,yy);oval(0,12,35,9,'#8db3c688');g.translate(0,-Math.abs(a)*6);for(let k of [-1,1]){line(k*13,-15,k*20+a*k*13,9,'#29232d',19);line(k*13,-15,k*20+a*k*13,9,'#477caa',14);oval(k*20+a*k*13,10,12,7,'#f4c6a6');line(k*20,-37,k*37,-24+a*k*8,'#29232d',16);line(k*20,-37,k*37,-24+a*k*8,'#bd3945',11);oval(k*38,-24+a*k*8,8,7,'#f4c6a6')}oval(0,-26,26,29,'#29232d');oval(0,-26,23,26,'#bd3945');box(-19,-35,38,30,'#477caa');for(let k of [-1,1]){line(k*17,-48,k*12,-30,'#477caa',8);oval(k*12,-30,4,4,'#e9b74c')}oval(0,-67,42,43,'#29232d');poly([[-39,-75],[-47,-48],[-34,-50],[-40,-34],[-20,-42],[0,-35],[20,-42],[40,-34],[34,-50],[47,-48],[39,-75]],'#352a28');oval(0,-67,39,40,'#352a28');oval(0,-64,31,36,'#f4c6a6');for(let k of [-1,1]){oval(k*15,-65,15,17,'#29232d');oval(k*15,-65,12,14,'#fff');oval(k*15+2,-65,9,12,'#17151d');oval(k*15-1,-70,4,5,'#fff');oval(k*15+5,-60,2,2,'#fff');line(k*5,-78,k*25,-86,'#352a28',4);g.beginPath();for(let i=0;i<35;i++){let t=i*.35,rad=i*.17,u=k*19+Math.cos(t)*rad,v=-44+Math.sin(t)*rad;i?g.lineTo(u,v):g.moveTo(u,v)}g.strokeStyle='#bc3447';g.lineWidth=2;g.stroke()}oval(0,-40,10,7,'#29232d');line(-5,-43,5,-43,'#fff',3);g.restore()}
function draw(){box(0,0,W,H,'#c9dfec');let l=[],rr=[];for(let y=-20;y<=H+20;y+=12){let z=world+y-P,cc=sx(center(z)),w=width(z)/2;l.push([cc-w,y]);rr.push([cc+w,y])}poly(l.concat(rr.slice().reverse()),'#f4faff');for(let i=Math.floor((world-P)/85);i<Math.ceil((world+H-P)/85);i++){let z=i*85,y=z-world+P,cc=center(z),ww=width(z)/2;for(let k=0;k<8;k++){let seed=Math.sin(i*127.1+k*311.7)*43758.5453,frac=seed-Math.floor(seed),xx=sx(cc+(frac*2-1)*ww*.9);line(xx,y,xx+2,y+8+speed*.035,'#b9d7e744',2)}}for(let i=1;i<l.length;i++){line(...l[i-1],...l[i],'#a5c5d6',3);line(...rr[i-1],...rr[i],'#a5c5d6',3)}for(let i=1;i<tracks.length;i++){let a=tracks[i-1],b=tracks[i];line(sx(a.x),a.z-world+P,sx(b.x),b.z-world+P,'#a9cbdc88',3)}let sorted=objects.slice().sort((a,b)=>a.z-b.z);for(let o of sorted)if(o.z<world)obj(o);drawCharacters();for(let o of sorted)if(o.z>=world)obj(o);for(let p of snow)oval(sx(p.x),p.y,3,2,'#fff');box(480,30,110,130,'#173d50');for(let i=1;i<20;i++)line(535+(center(world+(i-1)*40)-x)*.13,45+(i-1)*5,535+(center(world+i*40)-x)*.13,45+i*5,'#d4edf5',10);oval(535,45,4,4,'#efa13d');if(isFinite(r.len)){box(15,12,570,5,'#a5c6d7');box(15,12,570*clamp(d/r.len,0,1),5,'#268c88');let yy=r.len/.14-world+P;if(yy<H+100){let xx=sx(center(r.len/.14));box(xx-100,yy-65,200,65,'#a67b59');poly([[xx-120,yy-65],[xx,yy-110],[xx+120,yy-65]],'#345a70');g.fillStyle='white';g.font='bold 18px system-ui';g.textAlign='center';g.fillText(r.base,xx,yy-35)}}}
function bind(el,tap){el.addEventListener('pointerdown',e=>{if(state!=='play')return;e.preventDefault();el.setPointerCapture(e.pointerId);gestures.set(e.pointerId,{x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,tx:e.clientX,ty:e.clientY,air:air>0,used:false,moved:false,time:performance.now()});if(!air&&steer===null){steer=e.pointerId;input=0}});el.addEventListener('pointermove',e=>{let p=gestures.get(e.pointerId);if(!p||state!=='play')return;e.preventDefault();let dx=e.clientX-p.lx;if(Math.hypot(e.clientX-p.x,e.clientY-p.y)>7)p.moved=true;if(air){let tx=e.clientX-p.tx,ty=e.clientY-p.ty;if(!p.used&&Math.hypot(tx,ty)>26){trick(tx,ty);p.used=true}}else if(steer===e.pointerId)input=clamp(input+dx/44,-1,1);p.lx=e.clientX;p.ly=e.clientY});function release(e,normal){let p=gestures.get(e.pointerId);if(!p)return;gestures.delete(e.pointerId);if(steer===e.pointerId){steer=null;input=0}if(normal&&tap&&!p.moved&&!p.air&&performance.now()-p.time<300)jump()}el.addEventListener('pointerup',e=>release(e,true));el.addEventListener('pointercancel',e=>release(e,false));el.addEventListener('lostpointercapture',e=>release(e,false))}
bind(c,true);bind($('pad'),false);$('jump').onclick=()=>jump();$('grab').onclick=()=>trick(0,100);$('tail').onclick=tweak;$('pause').onclick=()=>{if(state==='play'){state='pause';clear();$('pause').textContent='Resume';$('notice').textContent='PAUSED'}else if(state==='pause'){state='play';$('pause').textContent='Pause'}};$('finish').onclick=()=>finish(false);$('retry').onclick=()=>start(r);$('back').onclick=menu;window.addEventListener('blur',clear);document.addEventListener('dblclick',e=>{if(state==='play'||state==='pause')e.preventDefault()},{passive:false});window.addEventListener('keydown',e=>{if(state!=='play')return;if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')input=-1;if(e.key==='ArrowRight')input=1;if(e.key===' ')jump()});window.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))input=0});menu();function frame(now){let dt=last?Math.min(.12,(now-last)/1000):0;last=now;if(state==='catch'){catchTime+=dt;if(catchTime>=.55)finish(false);else draw()}else if(state==='play'){while(dt>0&&state==='play'){let step=Math.min(.02,dt);update(step);dt-=step}if(state==='play')draw()}requestAnimationFrame(frame)}requestAnimationFrame(frame);