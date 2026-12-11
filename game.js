(()=>{
const $=id=>document.getElementById(id),c=$("game"),ctx=c.getContext("2d"),W=960,H=600;
const P={speed:235,grab:65,punch:1,throwRange:310,throwSpeed:680,blastRadius:135,blastDamage:1,range:520,dashSpeed:1150,damage:4,damageGain:2,speedGain:.1,maxSpeed:2.2,hp:5,inv:.8,arcOut:150,arcSide:115,arcIn:90,minArcTime:.30};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),unit=(x,y)=>{const d=Math.hypot(x,y);return d?[x/d,y/d]:[1,0]},pt=(x,y)=>({x:clamp(x,22,W-22),y:clamp(y,22,H-22)});
let player={},enemies=[],objects=[],shots=[],throws=[],fx=[],trail=[],held=null,dash=null,previous=null,chain=0,best=0,totalDamage=0,mode="ready",last=performance.now(),keys=new Set(),sticks={},touch=matchMedia("(pointer:coarse)").matches,aim={x:600,y:300},dir=[1,0],cool=0,messageTime=0,wait=0,testMode=false,incoming=[1,0];
function say(s){$("message").textContent=s;messageTime=2.5;}
function enemy(x,y,type,stock=0){const hp={melee:5,ranged:5,heavy:15,boss:60}[type];return{x,y,type,r:type==="boss"?34:type==="heavy"?24:17,hp,maxHp:hp,stock,wind:0,cd:.7,ax:1,ay:0};}
function reset(test=false){
testMode=test;Object.assign(player,{x:110,y:300,hp:P.hp,inv:0});
enemies=test?[enemy(245,300,"melee",1),enemy(450,300,"boss",4),enemy(565,155,"melee",1),enemy(575,430,"ranged",1),enemy(350,115,"melee",1),enemy(335,485,"heavy",2)]:[enemy(240,300,"melee"),enemy(370,130,"melee"),enemy(410,200,"melee"),enemy(510,125,"ranged"),enemy(535,430,"ranged"),enemy(590,210,"heavy"),enemy(665,400,"melee"),enemy(770,260,"boss"),enemy(820,125,"ranged"),enemy(810,440,"melee")];
objects=(test?[[155,150],[160,450]]:[[175,160],[200,445],[360,350],[540,330],[665,100],[830,525],[700,505]]).map(([x,y])=>({x,y,r:18,box:true,stock:0}));
shots=[];throws=[];fx=[];trail=[];held=dash=previous=null;chain=best=totalDamage=0;cool=wait=0;keys.clear();sticks={};aim={x:245,y:300};dir=[1,0];incoming=[1,0];mode="ready";last=performance.now();
$("overlay").style.display="flex";$("headline").textContent=test?"CHAIN LAB":"STAGE 01";$("sub").textContent=test?"電磁化済みの敵で連鎖を試す":"敵を全滅させよう";$("start").textContent="開始";say(test?"一度Spaceを押して連鎖を試そう":"敵や鉄箱を掴んで投げよう");draw();
}
function toggle(){if(mode==="dead"||mode==="clear")reset(testMode);mode=mode==="play"?"pause":"play";keys.clear();sticks={};last=performance.now();$("overlay").style.display=mode==="play"?"none":"flex";$("headline").textContent="PAUSE";$("sub").textContent="一時停止";$("start").textContent=mode==="play"?"一時停止":"再開";if(mode==="play")c.focus({preventScroll:true});}
$("start").onclick=toggle;$("reset").onclick=()=>{reset(testMode);toggle();};$("test").onclick=()=>{reset(true);toggle();};$("normal").onclick=()=>{reset(false);toggle();};
function circle(x,y,r,color){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();}
function ring(x,y,r,color,w=2){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();}
function line(x,y,nx,ny,color,w=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nx,ny);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();}
function text(s,x,y,color,size=16){ctx.font="bold "+size+"px system-ui";ctx.textAlign="center";ctx.fillStyle=color;ctx.fillText(s,x,y);}
function effect(x,y,r,type,label=""){fx.push({x,y,r,type,label,life:.42,total:.42});}
function face(){return touch?dir:unit(aim.x-player.x,aim.y-player.y);}
function alive(e){return enemies.includes(e)&&e.hp>0;}
function flying(e){return throws.some(q=>q.body===e);}
function damage(e,n){if(!alive(e))return 0;const actual=Math.min(e.hp,n);e.hp-=actual;e.wind=0;if(e.hp<=0){enemies.splice(enemies.indexOf(e),1);if(held===e)held=null;effect(e.x,e.y,e.r+12,"hit");}return actual;}
function hurt(){if(dash||wait>0||player.inv>0)return;player.hp=Math.max(0,player.hp-1);player.inv=P.inv;say("被弾！");}
function hitTime(x,y,nx,ny,e,r){const dx=nx-x,dy=ny-y,ox=x-e.x,oy=y-e.y,a=dx*dx+dy*dy,b=ox*dx+oy*dy,k=ox*ox+oy*oy-r*r;if(k<=0)return 0;if(!a)return Infinity;const d=b*b-a*k;if(d<0)return Infinity;const t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:Infinity;}
function segment(body,x,y,ux,uy,len){let d=len;if(ux>0)d=Math.min(d,(W-24-x)/ux);if(ux<0)d=Math.min(d,(24-x)/ux);if(uy>0)d=Math.min(d,(H-24-y)/uy);if(uy<0)d=Math.min(d,(24-y)/uy);d=Math.max(0,d);const nx=x+ux*d,ny=y+uy*d;let b=Infinity;for(const e of enemies)if(e!==body&&e!==held&&!flying(e))b=Math.min(b,hitTime(x,y,nx,ny,e,e.r+body.r));return b!==Infinity?{x:x+ux*d*b,y:y+uy*d*b,d:d*b,hit:true}:{x:nx,y:ny,d,hit:d<len};}
function blast(x,y){effect(x,y,P.blastRadius,"blast");let added=0;for(const e of [...enemies]){if(e===held||flying(e)||dist(e,{x,y})>P.blastRadius+e.r)continue;damage(e,P.blastDamage);if(alive(e)){e.stock++;added++;}}say("電磁爆発：ストック ＋"+added);}
function grabTarget(){let target=null,b=Infinity;const[ux,uy]=face();for(const e of [...enemies,...objects]){if(e.type==="boss"||e.type==="heavy"||flying(e))continue;const d=dist(player,e);if(d>P.grab+e.r)continue;const s=d+(1-((e.x-player.x)*ux+(e.y-player.y)*uy)/Math.max(1,d))*65;if(s<b){b=s;target=e;}}return target;}
function attack(){if(mode!=="play"||dash||wait>0||cool>0)return;cool=.24;const[ux,uy]=face();if(held){const e=held;held=null;const x=clamp(player.x+ux*27,24,W-24),y=clamp(player.y+uy*27,24,H-24);throws.push({body:e,x,y,ux,uy,left:P.throwRange});say("電磁投擲");return;}
const e=grabTarget();effect(player.x+ux*30,player.y+uy*30,34,"hit");if(!e){const big=enemies.filter(a=>["boss","heavy"].includes(a.type)&&dist(player,a)<=P.grab+a.r&&!flying(a)).sort((a,b)=>dist(player,a)-dist(player,b))[0];if(big){damage(big,P.punch);say("大型敵への近接攻撃");}else say("掴める対象に近づこう");return;}if(!e.box){damage(e,P.punch);if(!alive(e))return;}e.stock++;held=e;say(e.box?"鉄箱を保持":"敵を保持・電磁化＋1");}
function choose(initial,exclude=null){let b=Infinity,t=null;const[ux,uy]=face();for(const e of enemies){if(e===exclude||!e.stock||e===held||flying(e))continue;const d=dist(player,e);if(d>P.range)continue;const score=initial?(touch?d+(1-((e.x-player.x)*ux+(e.y-player.y)*uy)/Math.max(1,d))*250:dist(e,aim)):d;if(score<b){b=score;t=e;}}return t;}
function bezier(a,b,c,d,t){const u=1-t;return{x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y};}
function makeDash(target,curved){
const a={x:player.x,y:player.y},end=pt(target.x,target.y),[ux,uy]=incoming,[tx,ty]=unit(end.x-a.x,end.y-a.y);
let b=a,d=end;
if(curved){
const side=(W/2-a.x)*(-uy)+(H/2-a.y)*ux>=0?1:-1;
const nx=-uy*side,ny=ux*side;
b=pt(a.x+ux*P.arcOut+nx*P.arcSide*.45,a.y+uy*P.arcOut+ny*P.arcSide*.45);
d=pt(end.x-tx*P.arcIn+nx*P.arcSide,end.y-ty*P.arcIn+ny*P.arcSide);
}else{b={x:a.x+(end.x-a.x)/3,y:a.y+(end.y-a.y)/3};d={x:a.x+2*(end.x-a.x)/3,y:a.y+2*(end.y-a.y)/3};}
let len=0,q=a;for(let i=1;i<=24;i++){const z=bezier(a,b,d,end,i/24);len+=dist(q,z);q=z;}
return{target,a,b,c:d,end,elapsed:0,duration:Math.max(curved?P.minArcTime:.08,len/(P.dashSpeed*Math.min(P.maxSpeed,1+chain*P.speedGain)))};
}
function begin(){if(mode!=="play"||dash||wait>0)return;if(held){say("保持中の対象を投げよう");return;}const target=choose(true);if(!target){say("範囲内に電磁化した敵がいない");return;}chain=0;totalDamage=0;previous=null;dash=makeDash(target,false);trail=[];say("電磁連鎖 START！");}
function finish(){dash=null;wait=0;say(chain+" CHAIN / 合計ダメージ "+totalDamage);}
function next(){const target=choose(false,previous);if(!target){finish();return;}dash=makeDash(target,true);}
function impact(e){e.stock--;previous=e;chain++;best=Math.max(best,chain);const n=P.damage+(chain-1)*P.damageGain;totalDamage+=damage(e,n);effect(e.x,e.y,Math.min(110,35+chain*11),"dash","-"+n);dash=null;if(choose(false,previous))wait=.045;else finish();}
function point(e){const r=c.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
function sv(s){if(!s)return[0,0];const x=s.x-s.ox,y=s.y-s.oy,d=Math.hypot(x,y);if(d<8)return[0,0];const k=Math.min(1,d/60);return[x/d*k,y/d*k];}
c.addEventListener("contextmenu",e=>e.preventDefault());c.addEventListener("pointerdown",e=>{if(mode!=="play")return;c.focus({preventScroll:true});const pos=point(e);if(e.pointerType!=="mouse"){e.preventDefault();touch=true;const k=pos.x<W/2?"move":"aim";if(!sticks[k]){sticks[k]={id:e.pointerId,ox:pos.x,oy:pos.y,...pos};c.setPointerCapture(e.pointerId);}return;}touch=false;aim=pos;if(e.button===0)attack();if(e.button===2)begin();});
c.addEventListener("pointermove",e=>{const pos=point(e);if(e.pointerType==="mouse"){touch=false;aim=pos;return;}for(const[k,s]of Object.entries(sticks))if(s.id===e.pointerId){Object.assign(s,pos);if(k==="aim"){const[x,y]=sv(s);if(x||y)dir=unit(x,y);}}});
function release(e){for(const k of Object.keys(sticks))if(sticks[k].id===e.pointerId)delete sticks[k];}
addEventListener("pointerup",release);c.addEventListener("pointercancel",release);c.addEventListener("lostpointercapture",release);
addEventListener("keydown",e=>{if(mode!=="play")return;const k=e.key.toLowerCase();if(["w","a","s","d"," ","e","f","arrowup","arrowdown","arrowleft","arrowright"].includes(k))e.preventDefault();keys.add(k);if(!e.repeat&&(k===" "||k==="f"))begin();if(!e.repeat&&k==="e")attack();});addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));addEventListener("blur",()=>{keys.clear();sticks={};});
for(const[id,fn]of[["attack",attack],["dash",begin]])$(id).addEventListener("pointerdown",e=>{e.preventDefault();fn();c.focus({preventScroll:true});});
function end(won){mode=won?"clear":"dead";$("overlay").style.display="flex";$("headline").textContent=won?"STAGE CLEAR":"GAME OVER";$("sub").textContent="最大 "+best+" CHAIN";$("start").textContent="再挑戦";}
function update(dt){
cool=Math.max(0,cool-dt);player.inv=Math.max(0,player.inv-dt);messageTime-=dt;if(wait>0){wait-=dt;if(wait<=0){wait=0;next();}}
if(dash){const e=dash.target;if(!alive(e)||!e.stock){next();}else{
dash.elapsed+=dt;const t=Math.min(1,dash.elapsed/dash.duration),end=pt(e.x,e.y),q=bezier(dash.a,dash.b,dash.c,end,t);
trail.push({x:player.x,y:player.y,life:.55});if(dist(player,q)>.001)incoming=unit(q.x-player.x,q.y-player.y);
player.x=q.x;player.y=q.y;if(t>=1)impact(e);
}}else if(wait<=0){let x=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft")),y=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));if(sticks.move)[x,y]=sv(sticks.move);else if(x||y)[x,y]=unit(x,y);player.x=clamp(player.x+x*P.speed*dt,22,W-22);player.y=clamp(player.y+y*P.speed*dt,22,H-22);}
if(held){const[ux,uy]=face();held.x=clamp(player.x+ux*30,18,W-18);held.y=clamp(player.y+uy*30,18,H-18);}
for(const q of [...throws]){const s=segment(q.body,q.x,q.y,q.ux,q.uy,Math.min(q.left,P.throwSpeed*dt));q.x=s.x;q.y=s.y;q.left-=s.d;q.body.x=q.x;q.body.y=q.y;if(s.hit||q.left<=.001){throws.splice(throws.indexOf(q),1);blast(q.x,q.y);if(q.body.box)objects.splice(objects.indexOf(q.body),1);}}
if(!testMode){
for(const e of enemies){if(e===held||flying(e))continue;e.cd=Math.max(0,e.cd-dt);const d=dist(player,e),[ux,uy]=unit(player.x-e.x,player.y-e.y),ranged=e.type==="ranged",boss=e.type==="boss",heavy=e.type==="heavy",reach=ranged?420:boss?110:heavy?75:55;
if(e.wind>0){e.wind-=dt;if(e.wind<=0){if(ranged)shots.push({x:e.x+e.ax*20,y:e.y+e.ay*20,vx:e.ax*290,vy:e.ay*290,life:3});else if(d<reach+12)hurt();e.cd=ranged?2.5:boss?2.2:1.5;}continue;}
if(d<reach&&e.cd<=0){e.wind=boss?.85:ranged?.75:.55;e.ax=ux;e.ay=uy;continue;}const v=ranged?(d<175?-45:d>310?45:0):d>e.r+20?(boss?28:heavy?40:58):0;e.x+=ux*v*dt;e.y+=uy*v*dt;}
for(const s of [...shots]){const nx=s.x+s.vx*dt,ny=s.y+s.vy*dt;s.life-=dt;if(hitTime(s.x,s.y,nx,ny,player,21)!==Infinity){hurt();shots.splice(shots.indexOf(s),1);continue;}s.x=nx;s.y=ny;if(s.life<=0||nx<0||nx>W||ny<0||ny>H)shots.splice(shots.indexOf(s),1);}
for(let i=0;i<enemies.length;i++)for(let j=i+1;j<enemies.length;j++){const a=enemies[i],b=enemies[j];if(a===held||b===held||flying(a)||flying(b))continue;const d=dist(a,b),o=a.r+b.r-d;if(o>0){const[x,y]=unit(b.x-a.x,b.y-a.y);a.x-=x*o*.5;a.y-=y*o*.5;b.x+=x*o*.5;b.y+=y*o*.5;}}
for(const e of enemies)if(e!==held&&!flying(e)){e.x=clamp(e.x,e.r,W-e.r);e.y=clamp(e.y,e.r,H-e.r);}
}
for(const a of fx)a.life-=dt;fx=fx.filter(a=>a.life>0);for(const t of trail)t.life-=dt;trail=trail.filter(t=>t.life>0).slice(-80);if(player.hp<=0)end(false);else if(!enemies.length)end(true);}
function drawStick(s){if(!s)return;const[x,y]=sv(s);ctx.globalAlpha=.5;ring(s.ox,s.oy,60,"#afc8df");circle(s.ox+x*60,s.oy+y*60,20,"#afc8df");ctx.globalAlpha=1;}
function draw(){
ctx.fillStyle="#111923";ctx.fillRect(0,0,W,H);ctx.strokeStyle="#20303e";ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<W;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,H);}for(let y=0;y<H;y+=40){ctx.moveTo(0,y);ctx.lineTo(W,y);}ctx.stroke();ctx.strokeStyle="#46566a";ctx.lineWidth=12;ctx.strokeRect(6,6,W-12,H-12);
for(const a of fx){const t=a.life/a.total,col=a.type==="blast"?"#b391ff":a.type==="dash"?"#f4d276":"#ffe6a3";ctx.globalAlpha=t*.18;circle(a.x,a.y,a.r,col);ctx.globalAlpha=t;ring(a.x,a.y,a.r*(1.1-t*.3),col,a.type==="dash"?5:3);if(a.label)text(a.label,a.x,a.y-35-(1-t)*30,col,22);ctx.globalAlpha=1;}
for(let i=1;i<trail.length;i++){const a=trail[i-1],b=trail[i];ctx.globalAlpha=Math.max(0,b.life/.55)*.55;line(a.x,a.y,b.x,b.y,"#b391ff",18);ctx.globalAlpha=Math.max(0,b.life/.55)*.9;line(a.x,a.y,b.x,b.y,"#f1e7ff",4);}if(trail.length&&(dash||wait>0)){const a=trail[trail.length-1];line(a.x,a.y,player.x,player.y,"#e0ccff",7);}ctx.globalAlpha=1;
const target=dash?.target??(wait>0?choose(false,previous):!held?choose(true):null),grab=!held&&!dash?grabTarget():null;let preview=null;
if(held){const[ux,uy]=face(),x=clamp(player.x+ux*27,24,W-24),y=clamp(player.y+uy*27,24,H-24);preview=segment(held,x,y,ux,uy,P.throwRange);ctx.globalAlpha=.13;circle(preview.x,preview.y,P.blastRadius,"#b391ff");ctx.globalAlpha=1;ctx.save();ctx.setLineDash([7,6]);ring(preview.x,preview.y,P.blastRadius,"#b391ff");line(x,y,preview.x,preview.y,"#e0ccff");ctx.restore();}
for(const o of objects){ctx.fillStyle=o.stock?"#a38be2":"#7b8c9e";ctx.fillRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);ctx.strokeStyle="#c7d2de";ctx.strokeRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);line(o.x-o.r,o.y-o.r,o.x+o.r,o.y+o.r,"#c7d2de");line(o.x+o.r,o.y-o.r,o.x-o.r,o.y+o.r,"#c7d2de");if(o===grab)ring(o.x,o.y,o.r+7,"#75d6d0");}
for(const e of enemies){const boss=e.type==="boss",ranged=e.type==="ranged",heavy=e.type==="heavy",col={boss:"#c77091",ranged:"#f3b46c",heavy:"#b98d79",melee:"#d97575"}[e.type];
if(e.wind>0&&e!==held&&!flying(e)){ctx.globalAlpha=.3;if(ranged)line(e.x,e.y,e.x+e.ax*420,e.y+e.ay*420,"#ff6f64",12);else circle(e.x,e.y,boss?122:heavy?87:67,"#ff695e");ctx.globalAlpha=1;}
if(ranged){ctx.beginPath();ctx.moveTo(e.x,e.y-21);ctx.lineTo(e.x+21,e.y);ctx.lineTo(e.x,e.y+21);ctx.lineTo(e.x-21,e.y);ctx.closePath();ctx.fillStyle=col;ctx.fill();}else if(heavy){ctx.fillStyle=col;ctx.fillRect(e.x-e.r,e.y-e.r,e.r*2,e.r*2);}else circle(e.x,e.y,e.r,col);
if(boss)text("BOSS",e.x,e.y+5,"#fff",14);if(e.stock){ring(e.x,e.y,e.r+6,"#cbb4ff",3);circle(e.x+e.r,e.y-e.r,12,"#53348e");text("×"+e.stock,e.x+e.r,e.y-e.r+4,"#fff",12);}
if(e===target){ring(e.x,e.y,e.r+14,"#ffe6a3",3);if(!dash){ctx.save();ctx.setLineDash([5,8]);ctx.globalAlpha=.55;line(player.x,player.y,e.x,e.y,"#f4d276",2);ctx.restore();}}if(e===grab)ring(e.x,e.y,e.r+10,"#75d6d0");if(preview&&e!==held&&dist(e,preview)<=P.blastRadius+e.r)ring(e.x,e.y,e.r+12,"#b391ff",3);
const bw=e.r*2.3;ctx.fillStyle="#344150";ctx.fillRect(e.x-bw/2,e.y-e.r-16,bw,5);ctx.fillStyle=col;ctx.fillRect(e.x-bw/2,e.y-e.r-16,bw*e.hp/e.maxHp,5);if(boss)text(e.hp+"/"+e.maxHp,e.x,e.y+e.r+17,"#f4d9e4",12);}
for(const s of shots){circle(s.x,s.y,7,"#ff9568");circle(s.x,s.y,3,"#fff0bf");}if(held)ring(held.x,held.y,held.r+9,"#ffe6a3",3);circle(player.x,player.y,15,player.inv>0&&Math.floor(player.inv*15)%2?"#ff9d83":"#65c8ff");if(dash||wait>0){ring(player.x,player.y,21,"#e0ccff",3);text(chain+" CHAIN",player.x,player.y-32,"#f4d276",18);}
const[ux,uy]=face();line(player.x,player.y,player.x+ux*27,player.y+uy*27,"#65c8ff",3);drawStick(sticks.move);drawStick(sticks.aim);$("hp").textContent=player.hp+"/"+P.hp;$("stock").textContent=enemies.reduce((s,e)=>s+e.stock,0);$("chain").textContent=chain;$("record").textContent=best;$("attack").textContent=held?"電磁投擲":"殴る・掴む";$("dash").textContent=dash||wait>0?"連鎖中…":"電磁連鎖";$("dash").style.opacity=target?"1":".6";if(messageTime<0&&mode==="play")$("message").textContent=held?"紫の円：爆発予測範囲":testMode?"連鎖検証中：敵は静止しています":"残り "+enemies.length+"体";
}
function frame(now){const dt=clamp((now-last)/1000,0,.033);last=now;if(mode==="play"){update(dt);draw();}requestAnimationFrame(frame);}
reset();requestAnimationFrame(frame);
})();