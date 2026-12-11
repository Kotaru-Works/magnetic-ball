(()=>{
const root=document.getElementById("front05"),$=s=>root.querySelector("#"+s),cv=$("field"),ctx=cv.getContext("2d"),map=$("map").getContext("2d");
const VW=960,W=1700,H=600,F=520,G=503,LEFT=100,LIMIT=50;
const P={move:290,jump:470,gravity:1050,sword:100,grab:88,bulletGrab:130,throwRange:620,throwSpeed:900,blast:145,range:560,dashSpeed:1150,gain:.25,maxSpeed:3.4,downTime:3};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),unit=(x,y)=>{let d=Math.hypot(x,y);return d>.001?[x/d,y/d]:[1,0]},pt=(x,y)=>({x:clamp(x,LEFT,W-18),y:clamp(y,18,G)});
let p,es,bs,anchors,pads,held,throws,dash,prev,hang,trail,fx,keys=new Set(),grip,aimScreen,cam,mode,chain,best,kills,downs,base,elapsed,spawn,spawnID,cool,scool,wait,incoming,msgTime,last=performance.now(),baseAlert;
function say(s){$("msg").textContent=s;msgTime=2.2}
function enemy(type,x,y=G){let air=type==="fly"||type==="flygun",heavy=type==="heavy",hp=heavy?20:type==="gun"||type==="flygun"?6:7;return{kind:"enemy",type,x,y,height:y,air,hp,max:hp,r:heavy?25:17,stock:0,v:heavy?24:air?39:46,shoot:type==="gun"||type==="flygun",cd:1.4,hitcd:0}}
function overlay(t,s,b){$("overlay").style.display="flex";$("headline").textContent=t;$("sub").textContent=s;$("start").textContent=b}
function reset(){
p={x:170,y:G,vx:0,vy:0,hp:5,inv:0,down:0};base=12;cam=0;aimScreen={x:520,y:270};grip=false;
es=[enemy("ground",385),enemy("ground",560),enemy("gun",760),enemy("fly",680,220),enemy("flygun",900,130),enemy("ground",1350),enemy("fly",1500,250)];
bs=[];anchors=[[310,185],[590,95],[835,165],[1120,120],[1480,175]].map(([x,y])=>({kind:"anchor",x,y,r:21,stock:0}));
pads=[155,420,690,990,1280,1550].map(x=>({x,y:G,timer:0,box:{kind:"box",x,y:G,r:17}}));
held=dash=prev=hang=null;throws=[];trail=[];fx=[];keys.clear();incoming=[1,0];
chain=best=kills=downs=elapsed=spawnID=cool=scool=wait=baseAlert=0;spawn=1.2;mode="ready";last=performance.now();
overlay("FRONTLINE","右から侵攻する敵を迎撃し、左端の拠点を守れ！","開始");say("右へ進んで先制攻撃できます");draw()
}
function start(){if(mode==="dead"||mode==="clear")reset();mode="play";last=performance.now();keys.clear();$("overlay").style.display="none";cv.focus({preventScroll:true})}
function end(won){mode=won?"clear":"dead";keys.clear();overlay(won?"DEFENSE CLEAR":"BASE DESTROYED","撃破 "+kills+"体 ／ 最大 "+best+" CHAIN ／ 気絶 "+downs+"回","再挑戦")}
function airDash(){return !!dash||wait>0}
function aim(){return{x:aimScreen.x+cam,y:aimScreen.y}}
function face(){let a=aim();return unit(a.x-p.x,a.y-p.y)}
function flying(e){return throws.some(q=>q.body===e)}
function alive(e){return es.includes(e)||bs.includes(e)||anchors.includes(e)}
function effect(x,y,r,col,label="",life=.42){fx.push({x,y,r,col,label,life,max:life})}
function damage(e,n){if(!es.includes(e))return;e.hp-=n;if(e.hp<=0){es.splice(es.indexOf(e),1);if(held===e)held=null;kills++;effect(e.x,e.y,e.r+15,"#f4d276")}}
function hurt(){
if(airDash()||p.inv>0||p.down>0)return;
p.hp=Math.max(0,p.hp-1);p.inv=.85;effect(p.x,p.y,32,"#ff7777","-1 HP");
if(p.hp===0){p.down=P.downTime;downs++;held=null;hang=null;grip=false;p.vx*=.3;say("気絶！ 3秒間行動不能")}
else say("被弾！")
}
function grabTarget(){
let [ux,uy]=face(),b=Infinity,t=null;
for(let e of [...es.filter(e=>e.type!=="heavy"),...bs,...pads.map(a=>a.box).filter(Boolean)]){
if(e===held||flying(e))continue;let d=dist(p,e);if(d>(e.kind==="bullet"?P.bulletGrab:P.grab)+e.r)continue;
let s=d+(1-((e.x-p.x)*ux+(e.y-p.y)*uy)/Math.max(1,d))*38;if(s<b){b=s;t=e}}
return t
}
function gripAction(){
if(mode!=="play"||p.down||airDash()||hang||cool)return;
let [ux,uy]=face();
if(held){let body=held;held=null;throws.push({body,x:clamp(p.x+ux*27,20,W-20),y:clamp(p.y+uy*27,18,F-5),ux,uy,left:P.throwRange});cool=.18;say("電磁投擲！");return}
let e=grabTarget();if(!e){say("掴める対象に近づこう");return}
if(e.kind==="box"){let pad=pads.find(a=>a.box===e);pad.box=null;pad.timer=4}
if(e.kind==="enemy")e.stock++;
held=e;cool=.18;effect(p.x,p.y,30,"#65c8ff");say(e.kind==="bullet"?"敵弾を回収！":e.kind==="box"?"鉄箱を保持":"敵を保持・電磁化＋1")
}
function sword(){
if(mode!=="play"||p.down||airDash()||scool)return;scool=.32;let[ux,uy]=face(),n=0;effect(p.x+ux*40,p.y+uy*40,58,"#e0ccff","",.22);
for(let e of [...es]){if(e===held||flying(e))continue;let d=dist(p,e),dot=((e.x-p.x)*ux+(e.y-p.y)*uy)/Math.max(1,d);if(d<P.sword+e.r&&dot>-.15){damage(e,1);if(alive(e))e.stock++;n++}}
for(let a of anchors)if(a!==hang&&dist(p,a)<P.sword+a.r){a.stock=Math.min(3,a.stock+1);n++}
say(n?"剣撃：電磁化＋"+n:"剣攻撃")
}
function blast(x,y){let n=0;effect(x,y,P.blast,"#b391ff");
for(let e of [...es])if(e!==held&&!flying(e)&&dist(e,{x,y})<=P.blast+e.r){damage(e,1);if(alive(e)){e.stock++;n++}}
for(let e of [...bs,...anchors])if(e!==held&&!flying(e)&&dist(e,{x,y})<=P.blast+e.r){e.stock=e.kind==="bullet"?1:Math.min(3,e.stock+1);n++}
say("電磁爆発：電磁化＋"+n)}
function hitTime(x,y,nx,ny,e,r){let dx=nx-x,dy=ny-y,ox=x-e.x,oy=y-e.y,a=dx*dx+dy*dy,b=ox*dx+oy*dy,k=ox*ox+oy*oy-r*r;if(k<=0)return 0;if(!a)return Infinity;let d=b*b-a*k;if(d<0)return Infinity;let t=(-b-Math.sqrt(d))/a;return t>=0&&t<=1?t:Infinity}
function segment(body,x,y,ux,uy,len){
let d=len;if(ux>0)d=Math.min(d,(W-15-x)/ux);if(ux<0)d=Math.min(d,(15-x)/ux);if(uy>0)d=Math.min(d,(F-5-y)/uy);if(uy<0)d=Math.min(d,(18-y)/uy);d=Math.max(0,d);
let nx=x+ux*d,ny=y+uy*d,t=Infinity;for(let e of [...es,...bs,...anchors])if(e!==body&&e!==held&&!flying(e))t=Math.min(t,hitTime(x,y,nx,ny,e,e.r+body.r));
return t!==Infinity?{x:x+ux*d*t,y:y+uy*d*t,d:d*t,hit:true}:{x:nx,y:ny,d,hit:d<len}
}
function choose(first,exclude=null){let b=Infinity,t=null,a=aim();for(let e of [...es,...bs,...anchors]){if(e===exclude||e===held||e===hang||flying(e)||!e.stock||dist(p,e)>P.range)continue;let s=first?dist(e,a):dist(p,e);if(s<b){b=s;t=e}}return t}
function bez(a,b,c,d,t){let u=1-t;return{x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y}}
function mul(){return Math.min(P.maxSpeed,1+chain*P.gain)}
function makeDash(e,curved){
let a={x:p.x,y:p.y},end=pt(e.x,e.y),[ux,uy]=incoming,[tx,ty]=unit(end.x-a.x,end.y-a.y),b,d;
if(curved){let s=(W/2-a.x)*(-uy)+(H/2-a.y)*ux>=0?1:-1,nx=-uy*s,ny=ux*s;b=pt(a.x+ux*150+nx*52,a.y+uy*150+ny*52);d=pt(end.x-tx*90+nx*115,end.y-ty*90+ny*115)}
else{b={x:a.x+(end.x-a.x)/3,y:a.y+(end.y-a.y)/3};d={x:a.x+2*(end.x-a.x)/3,y:a.y+2*(end.y-a.y)/3}}
let len=0,q=a;for(let i=1;i<=24;i++){let z=bez(a,b,d,end,i/24);len+=dist(q,z);q=z}
return{target:e,a,b,c:d,t:0,duration:Math.max(curved?Math.max(.09,.30/mul()):.08,len/(P.dashSpeed*mul()))}
}
function begin(){if(mode!=="play"||p.down||airDash())return;if(held){say("先に投げよう");return}let e=choose(true);if(!e){say("電磁化対象が範囲内にいません");return}
hang=null;chain=0;prev=null;trail=[];p.vx=p.vy=0;dash=makeDash(e,false);say("電磁連鎖 START！")}
function finishChain(){dash=null;wait=0;let v=Math.min(720,340+chain*75);p.vx=incoming[0]*v;p.vy=incoming[1]*v;say(chain+" CHAIN！ 慣性飛翔")}
function nextDash(){let e=choose(false,prev);if(e)dash=makeDash(e,true);else finishChain()}
function impact(e){
if(!alive(e)||!e.stock){nextDash();return}
e.stock--;prev=e;chain++;best=Math.max(best,chain);let n=4+(chain-1)*2;dash=null;
if(e.kind==="enemy"){damage(e,n);effect(e.x,e.y,Math.min(105,35+chain*10),"#f4d276","-"+n)}
else if(e.kind==="bullet"){bs.splice(bs.indexOf(e),1);effect(e.x,e.y,28,"#f4d276","LINK")}
else{effect(e.x,e.y,40,"#65c8ff","ANCHOR");if(grip){hang=e;wait=0;p.x=e.x;p.y=e.y+43;p.vx=p.vy=0;say("アンカー保持！");return}}
if(choose(false,prev))wait=Math.max(.015,.045/mul());else finishChain()
}
function jump(){if(mode!=="play"||p.down||airDash())return;if(hang){hang=null;grip=false;p.vy=-P.jump*.65}else if(p.y>=G-.5)p.vy=-P.jump}
function release(){grip=false;if(hang){hang=null;p.vy=0}}
function spawnEnemy(){let pattern=["ground","ground","fly","gun","ground","flygun","heavy","ground","fly","gun","ground","flygun"],type=pattern[spawnID%pattern.length],y=type==="fly"?[225,155,260][spawnID%3]:type==="flygun"?[110,180,240][spawnID%3]:G;es.push(enemy(type,W-20,y));spawnID++}
function update(dt){
elapsed+=dt;cool=Math.max(0,cool-dt);scool=Math.max(0,scool-dt);p.inv=Math.max(0,p.inv-dt);msgTime-=dt;baseAlert=Math.max(0,baseAlert-dt);
if(p.down>0){p.down=Math.max(0,p.down-dt);if(!p.down){p.hp=5;p.inv=1.5;say("戦闘復帰！")}}
if(elapsed<LIMIT){spawn-=dt;if(spawn<=0){spawnEnemy();spawn=Math.max(.85,1.8-elapsed*.013)}}
for(let a of pads)if(!a.box){a.timer=Math.max(0,a.timer-dt);if(!a.timer)a.box={kind:"box",x:a.x,y:a.y,r:17}}
if(wait>0){wait-=dt;if(wait<=0){wait=0;nextDash()}}
if(dash){let d=dash,e=d.target;if(!alive(e)||!e.stock)nextDash();else{d.t+=dt;let t=Math.min(1,d.t/d.duration),q=bez(d.a,d.b,d.c,pt(e.x,e.y),t);trail.push({x:p.x,y:p.y,life:.55});if(dist(p,q)>.001)incoming=unit(q.x-p.x,q.y-p.y);p.x=q.x;p.y=q.y;if(t>=1)impact(e)}}
else if(hang){p.x=hang.x;p.y=hang.y+43}
else if(wait<=0){
let x=p.down?0:Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft")),ground=p.y>=G-.5&&p.vy>=0;
if(ground)p.vx=x*P.move;else p.vx+=(x*P.move-p.vx)*Math.min(1,dt*2.8);
p.vy+=P.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.x<LEFT||p.x>W-18){p.x=clamp(p.x,LEFT,W-18);p.vx=0}if(p.y<18){p.y=18;p.vy=Math.max(0,p.vy)}if(p.y>=G){p.y=G;p.vy=0}
}
if(held){let[ux,uy]=face();held.x=clamp(p.x+ux*31,18,W-18);held.y=clamp(p.y+uy*31,18,F-5)}
for(let q of [...throws]){let s=segment(q.body,q.x,q.y,q.ux,q.uy,Math.min(q.left,P.throwSpeed*dt));q.x=s.x;q.y=s.y;q.left-=s.d;q.body.x=q.x;q.body.y=q.y;if(s.hit||q.left<=.001){throws.splice(throws.indexOf(q),1);if(q.body.kind==="bullet"){let i=bs.indexOf(q.body);if(i>=0)bs.splice(i,1)}blast(s.x,s.y)}}
for(let e of [...es]){
if(e===held||flying(e))continue;e.cd-=dt;e.hitcd=Math.max(0,e.hitcd-dt);if(e.x>115)e.x=Math.max(115,e.x-e.v*dt);let ty=e.air?(e.x<200?Math.max(e.height,270):e.height):G-(e.r-17);e.y+=(ty-e.y)*Math.min(1,dt*3.8);
if(e.shoot&&e.cd<=0&&dist(e,p)<700){let[ux,uy]=unit(p.x-e.x,p.y-e.y);bs.push({kind:"bullet",x:e.x+ux*22,y:e.y+uy*22,r:7,vx:ux*180,vy:uy*180,stock:0,life:6});e.cd=e.air?2.6:2.9}
if(e.x<=116&&e.hitcd<=0){base=Math.max(0,base-1);e.hitcd=1.2;baseAlert=1.8;effect(74,320,35,"#ff7777","拠点 -1")}
if(dist(e,p)<e.r+15)hurt()
}
for(let b of [...bs]){if(b===held||flying(b))continue;b.life-=dt;let nx=b.x+b.vx*dt,ny=b.y+b.vy*dt;if(!airDash()&&!p.down&&hitTime(b.x,b.y,nx,ny,p,b.r+15)!==Infinity){hurt();bs.splice(bs.indexOf(b),1);continue}b.x=nx;b.y=ny;if(b.life<=0||b.x<8||b.x>W+8||b.y<0||b.y>F)bs.splice(bs.indexOf(b),1)}
for(let f of fx)f.life-=dt;fx=fx.filter(f=>f.life>0);for(let a of trail)a.life-=dt;trail=trail.filter(a=>a.life>0).slice(-80);
let target=clamp(p.x-VW*.5,0,W-VW);cam+=(target-cam)*Math.min(1,dt*(airDash()?24:12));if(p.x-cam<100||p.x-cam>VW-100)cam=target;
if(base<=0)end(false);else if(elapsed>=LIMIT&&!es.length)end(true)
}
function circle(x,y,r,col){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()}
function ring(x,y,r,col,w=2){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
function line(x,y,nx,ny,col,w=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nx,ny);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
function text(s,x,y,col="#fff",size=16){ctx.font="bold "+size+"px system-ui";ctx.textAlign="center";ctx.fillStyle=col;ctx.fillText(s,x,y)}
function box(o){ctx.fillStyle="#7b8c9e";ctx.fillRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);ctx.strokeStyle="#c7d2de";ctx.lineWidth=2;ctx.strokeRect(o.x-o.r,o.y-o.r,o.r*2,o.r*2);line(o.x-o.r,o.y-o.r,o.x+o.r,o.y+o.r,"#c7d2de");line(o.x+o.r,o.y-o.r,o.x-o.r,o.y+o.r,"#c7d2de")}
function stock(e){if(!e.stock)return;ring(e.x,e.y,e.r+6,"#cbb4ff",2.5);if(e.kind!=="bullet"){circle(e.x+e.r,e.y-e.r,12,"#593b8c");text("×"+e.stock,e.x+e.r,e.y-e.r+4,"#fff",12)}}
function mini(){
map.fillStyle="#17222e";map.fillRect(0,0,960,45);
let scale=940/W,x=n=>10+n*scale;
map.fillStyle="#b391ff22";map.fillRect(x(cam),2,VW*scale,41);map.strokeStyle="#cbb4ff";map.lineWidth=1;map.strokeRect(x(cam),2,VW*scale,41);
map.fillStyle=baseAlert?"#ff7777":"#77c69e";map.fillRect(x(20),9,30,28);
for(let a of anchors){map.fillStyle="#a7b7c7";map.fillRect(x(a.x)-3,8,6,6)}
for(let e of es){map.fillStyle=e.stock?"#cbb4ff":"#d97575";map.fillRect(x(e.x)-3,e.air?16:29,6,6)}
map.fillStyle="#65c8ff";map.beginPath();map.arc(x(p.x),p.y/G*26+8,6,0,Math.PI*2);map.fill()
}
function draw(){
ctx.globalAlpha=1;ctx.fillStyle="#111923";ctx.fillRect(0,0,VW,H);ctx.save();ctx.translate(-cam,0);
for(let x=Math.floor(cam/40)*40;x<cam+VW;x+=40)line(x,0,x,F,"#20303e",1);for(let y=0;y<F;y+=40)line(cam,y,cam+VW,y,"#20303e",1);
ctx.fillStyle="#263440";ctx.fillRect(0,F,W,H-F);line(0,F,W,F,"#65778b",3);
for(let x of [320,850,1380])text(x===320?"拠点周辺":x===850?"中間戦線":"前線",x,565,"#7f95aa",16);
ctx.fillStyle=baseAlert?"#a55a67":"#617a91";ctx.fillRect(13,210,73,310);for(let x of [9,37,65])ctx.fillRect(x,187,23,32);ctx.fillStyle="#263440";ctx.fillRect(30,455,38,65);ctx.fillStyle="#9edfff";ctx.fillRect(39,245,20,46);ctx.fillStyle="#344150";ctx.fillRect(9,166,80,9);ctx.fillStyle="#77c69e";ctx.fillRect(9,166,80*base/12,9);text("拠点",50,150,"#c6d6e7",17);
for(let f of fx){let t=f.life/f.max;ctx.globalAlpha=t*.15;circle(f.x,f.y,f.r,f.col);ctx.globalAlpha=t;ring(f.x,f.y,f.r*(1.1-t*.3),f.col,3);if(f.label)text(f.label,f.x,f.y-32-(1-t)*25,f.col,21)}ctx.globalAlpha=1;
for(let i=1;i<trail.length;i++){let a=trail[i-1],b=trail[i];ctx.globalAlpha=b.life/.55*.55;line(a.x,a.y,b.x,b.y,"#b391ff",18);ctx.globalAlpha=b.life/.55*.9;line(a.x,a.y,b.x,b.y,"#f1e7ff",4)}ctx.globalAlpha=1;
if(dash&&trail.length){let a=trail[trail.length-1];line(a.x,a.y,p.x,p.y,"#e0ccff",7)}
let target=dash?.target??(wait>0?choose(false,prev):!held&&!p.down?choose(true):null),grab=!held&&!p.down&&!airDash()&&!hang?grabTarget():null,preview=null;
if(held){let[ux,uy]=face();preview=segment(held,clamp(p.x+ux*27,20,W-20),clamp(p.y+uy*27,18,F-5),ux,uy,P.throwRange);ctx.globalAlpha=.12;circle(preview.x,preview.y,P.blast,"#b391ff");ctx.globalAlpha=1;ctx.save();ctx.setLineDash([7,6]);ring(preview.x,preview.y,P.blast,"#cbb4ff");line(p.x,p.y,preview.x,preview.y,"#f4d276",2);ctx.restore()}
for(let a of anchors){line(a.x,0,a.x,a.y-13,"#46566a",3);ctx.fillStyle="#7b8c9e";ctx.fillRect(a.x-21,a.y-13,42,26);ctx.strokeStyle="#c7d2de";ctx.lineWidth=2;ctx.strokeRect(a.x-21,a.y-13,42,26);circle(a.x,a.y,6,"#243447");stock(a);if(a===target)ring(a.x,a.y,34,"#f4d276",3);text("ANCHOR",a.x,a.y-32,"#a9b8c7",11)}
for(let a of pads){ring(a.x,a.y,24,"#305c72",2);if(a.box){box(a.box);if(a.box===grab)ring(a.x,a.y,26,"#65c8ff",3)}else{ctx.beginPath();ctx.arc(a.x,a.y,24,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-a.timer/4));ctx.strokeStyle="#65c8ff";ctx.lineWidth=3;ctx.stroke();text(a.timer.toFixed(1),a.x,a.y+5,"#a7c6da",14)}}
for(let q of throws)if(q.body.kind==="box")box(q.body);if(held?.kind==="box")box(held);
for(let e of es){let col=e.type==="heavy"?"#b98d79":e.shoot?"#f3b46c":"#d97575";
if(e.air){ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(e.x-5,e.y);ctx.lineTo(e.x-29,e.y-17);ctx.lineTo(e.x-18,e.y+12);ctx.lineTo(e.x+18,e.y+12);ctx.lineTo(e.x+29,e.y-17);ctx.lineTo(e.x+5,e.y);ctx.fill();circle(e.x,e.y,e.r,col)}
else{circle(e.x,e.y-18,e.r*.65,col);ctx.fillStyle=col;ctx.fillRect(e.x-e.r*.65,e.y-7,e.r*1.3,19);line(e.x-7,e.y+7,e.x-7,e.y+16,col,5);line(e.x+7,e.y+7,e.x+7,e.y+16,col,5);if(e.type==="heavy"){ctx.fillStyle="#7b8c9e";ctx.fillRect(e.x-28,e.y-15,12,30)}}
if(e.shoot)line(e.x-5,e.y,e.x-27,e.y,"#f3b46c",7);
stock(e);if(e===target)ring(e.x,e.y,e.r+14,"#f4d276",3);if(e===grab)ring(e.x,e.y,e.r+10,"#65c8ff",3);if(preview&&dist(e,preview)<P.blast+e.r)ring(e.x,e.y,e.r+13,"#b391ff",2);
ctx.fillStyle="#344150";ctx.fillRect(e.x-20,e.y-36,40,5);ctx.fillStyle=col;ctx.fillRect(e.x-20,e.y-36,40*e.hp/e.max,5)}
for(let b of bs){circle(b.x,b.y,b.r,"#ff9966");circle(b.x,b.y,3,"#fff0bf");stock(b);if(b===target)ring(b.x,b.y,18,"#f4d276",2.5);if(b===grab)ring(b.x,b.y,16,"#65c8ff",3)}
if(target&&!airDash()&&!held){ctx.save();ctx.setLineDash([5,8]);ctx.globalAlpha=.5;line(p.x,p.y,target.x,target.y,"#f4d276",2);ctx.restore();ctx.globalAlpha=1}
if(held)ring(held.x,held.y,held.r+9,"#f4d276",3);
if(hang)line(hang.x,hang.y+12,p.x,p.y-10,"#65c8ff",4);
if(p.down){circle(p.x-19,p.y+4,10,"#83a1b4");line(p.x-6,p.y+4,p.x+23,p.y+4,"#83a1b4",12);text("気絶 "+p.down.toFixed(1)+"s",p.x,p.y-35,"#f4d276",18);ctx.fillStyle="#344150";ctx.fillRect(p.x-40,p.y-24,80,5);ctx.fillStyle="#f4d276";ctx.fillRect(p.x-40,p.y-24,80*(1-p.down/P.downTime),5)}
else{let col=p.inv&&Math.floor(p.inv*14)%2?"#ffb08e":"#65c8ff";circle(p.x,p.y-18,10,col);line(p.x,p.y-8,p.x,p.y+7,col,12);line(p.x-4,p.y+6,p.x-9,p.y+16,col,5);line(p.x+4,p.y+6,p.x+9,p.y+16,col,5);let[ux,uy]=face();line(p.x+ux*12,p.y-3+uy*12,p.x+ux*46,p.y-3+uy*46,"#e0ccff",5)}
if(airDash()){ring(p.x,p.y,25,"#e0ccff",3);text(chain+" CHAIN",p.x,p.y-45,"#f4d276",19)}
if(hang)text("HANG",p.x,p.y+38,"#65c8ff",16);
ctx.restore();
if(baseAlert){ctx.fillStyle="#8a3439dd";ctx.fillRect(10,10,260,35);text("◀ 拠点が攻撃されています！",140,33,"#fff",16)}
if(p.down){ctx.fillStyle="#0c1118bb";ctx.fillRect(310,15,340,40);text("戦闘復帰まで "+p.down.toFixed(1)+" 秒",480,42,"#f4d276",19)}
$("hp").textContent=p.down?"気絶":p.hp+"/5";$("base").textContent=base+"/12";$("base").style.color=baseAlert?"#ff7777":"#e8edf4";$("chain").textContent=chain;$("kills").textContent=kills;$("best").textContent="最大 "+best+" CHAIN";$("downs").textContent="気絶 "+downs+"回";
$("grab").textContent=held?"投げる":hang?"保持中":"掴む";$("dash").textContent=airDash()?"連鎖中":"連鎖";$("phase").textContent=p.down?"行動不能":hang?"アンカー保持":airDash()?"電磁連鎖中":p.x>1130?"前線":p.x>540?"中間戦線":"拠点周辺";
$("timer").textContent=elapsed<LIMIT?"残り "+Math.ceil(LIMIT-elapsed)+" 秒":"残敵 "+es.length+"体";
if(msgTime<0&&mode==="play")$("msg").textContent=p.down?"敵は気絶中も進行します":held?"紫の円：爆発予測範囲":hang?"右クリックを離して解除／Shiftで再突撃":"地上で仕込み、電磁連鎖で一掃しよう";
mini()
}
function point(e){let r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*VW/r.width,y:(e.clientY-r.top)*H/r.height}}
cv.addEventListener("contextmenu",e=>e.preventDefault());cv.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"||e.buttons)aimScreen=point(e)});
cv.addEventListener("pointerdown",e=>{if(mode!=="play")return;aimScreen=point(e);cv.focus({preventScroll:true});if(e.pointerType==="mouse"){if(e.button===0)sword();if(e.button===2){e.preventDefault();grip=true;gripAction();try{cv.setPointerCapture(e.pointerId)}catch(_){}}}});
root.addEventListener("pointerup",e=>{if(e.button===2)release()});cv.addEventListener("pointercancel",release);cv.addEventListener("lostpointercapture",release);
root.addEventListener("keydown",e=>{if(mode!=="play")return;let k=e.key.toLowerCase();if(["a","d","arrowleft","arrowright"," ","shift","e","f","r"].includes(k))e.preventDefault();keys.add(k);if(e.repeat)return;if(k===" ")jump();if(k==="shift"||k==="e")begin();if(k==="f")sword();if(k==="r"){grip=true;gripAction()}});
root.addEventListener("keyup",e=>{let k=e.key.toLowerCase();keys.delete(k);if(k==="r")release()});root.addEventListener("focusout",e=>{if(!root.contains(e.relatedTarget)){keys.clear();release()}});
for(let[id,k]of [["left","a"],["right","d"]]){let b=$(id);b.addEventListener("pointerdown",e=>{e.preventDefault();keys.add(k);b.setPointerCapture(e.pointerId)});for(let v of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(v,()=>keys.delete(k))}
for(let[id,fn]of [["jump",jump],["sword",sword],["dash",begin]])$(id).addEventListener("pointerdown",e=>{e.preventDefault();fn();cv.focus({preventScroll:true})});
$("grab").addEventListener("pointerdown",e=>{e.preventDefault();grip=true;$("grab").setPointerCapture(e.pointerId);gripAction()});for(let v of ["pointerup","pointercancel","lostpointercapture"])$("grab").addEventListener(v,release);
$("start").onclick=start;$("retry").onclick=()=>{reset();start()};$("pause").onclick=()=>{if(mode==="play"){mode="pause";keys.clear();release();overlay("PAUSE","一時停止中","再開")}};
function frame(now){if(!root.isConnected)return;let dt=clamp((now-last)/1000,0,.033);last=now;if(mode==="play"){update(dt);draw()}requestAnimationFrame(frame)}
reset();requestAnimationFrame(frame);
})();