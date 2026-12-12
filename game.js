(()=>{
const root=document.getElementById("front05"),$=s=>root.querySelector("#"+s),cv=$("field"),ctx=cv.getContext("2d"),map=$("map").getContext("2d");
const VW=960,W=1700,H=600,F=520,G=503,LEFT=100,LIMIT=50;
const P={move:290,jump:470,gravity:1050,sword:100,grab:88,bulletGrab:130,throwRange:620,throwSpeed:900,blast:145,range:560,dashSpeed:1150,gain:.25,maxSpeed:3.4,downTime:3};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),unit=(x,y)=>{let d=Math.hypot(x,y);return d>.001?[x/d,y/d]:[1,0]},pt=(x,y)=>({x:clamp(x,LEFT,W-18),y:clamp(y,18,G)});
const INTERVAL=10,types=["platform","wall","soldier"],names={platform:"足場",wall:"防壁",soldier:"電磁兵"},limits={platform:3,wall:2,soldier:2};
const defs={charge:{kind:"auto",name:"電磁充電",desc:"全設備 電磁化＋1"},repair:{kind:"auto",name:"緊急修繕",desc:"全設備 HP＋4"},reload:{kind:"auto",name:"高速装填",desc:"電磁兵の付与速度2倍"},wall:{kind:"auto",name:"電磁防壁",desc:"接触した敵を電磁化"},pulse:{kind:"tech",name:"電磁放出",desc:"周囲の敵 電磁化＋1",icon:"◎"},pierce:{kind:"tech",name:"電磁貫通",desc:"照準方向へ突進",icon:"➤"},return:{kind:"tech",name:"緊急帰還",desc:"拠点へ瞬間移動",icon:"↶"},storm:{kind:"ult",name:"超電磁嵐",desc:"広範囲の敵 電磁化＋2",icon:"ϟ"}};
const catalog=Object.keys(defs),rarity={charge:"common",repair:"common",pulse:"common",reload:"rare",wall:"rare",pierce:"rare",return:"rare",storm:"legendary"},weights={common:65,rare:30,legendary:5},rarityColor={common:"#b1becb",rare:"#73b5e8",legendary:"#edc277"},kindName={auto:"設備支援",tech:"通常技",ult:"必殺技"};let deck=[...catalog],rewardOptions=[],rewardChosen=null,buildingChosen=null,stage="normal",buildStock={platform:0,wall:0,soldier:0};
function rewardRoll(){let pool=[...catalog],out=[];while(out.length<3&&pool.length){let groups=Object.keys(weights).filter(k=>pool.some(id=>rarity[id]===k)),n=Math.random()*groups.reduce((a,k)=>a+weights[k],0),k=groups[groups.length-1];for(let g of groups){n-=weights[g];if(n<0){k=g;break}}let ids=pool.filter(id=>rarity[id]===k),id=ids[Math.floor(Math.random()*ids.length)];out.push(id);pool.splice(pool.indexOf(id),1)}return out}
let level=1,removeMode=false,mobile=(typeof matchMedia==="function"&&matchMedia("(pointer: coarse)").matches)||(typeof navigator!=="undefined"&&navigator.maxTouchPoints>0),pendingThrow=null,lastDir=1,attackHold=null;let pile,discard,hand,autoLog,clock,buffs,wallVersion,skill,cardUses,draws,buildings,selected,broken,pointerInside=false;
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
let p,es,bs,anchors,pads,held,throws,dash,prev,hang,trail,fx,keys=new Set(),grip,aimScreen,cam,mode,chain,best,kills,downs,base,elapsed,spawn,spawnID,cool,scool,wait,incoming,msgTime,last=performance.now(),baseAlert;
function say(s){$("msg").textContent=s;msgTime=2.2}
function enemy(type,x,y=G){let air=type==="fly"||type==="flygun",heavy=type==="heavy",hp=(heavy?20:type==="gun"||type==="flygun"?6:7)+Math.min(12,level-1);return{kind:"enemy",type,x,y,height:y,air,hp,max:hp,r:heavy?25:17,stock:0,v:heavy?24:air?39:46,shoot:type==="gun"||type==="flygun",cd:1.4,hitcd:0,atk:null,atkCD:0}}
function overlay(t,s,b){$("overlay").style.display="flex";$("headline").textContent=t;$("sub").textContent=s;$("start").textContent=b}
function controlMode(){root.classList.toggle("mobile",mobile);$("switch").textContent=mobile?"操作：スマホ":"操作：PC";$("help").textContent=mobile?"攻撃タップ：剣・自動投擲。長押し：連続剣撃。連鎖：即時発動。赤い攻撃予兆から離れよう。":"A/D：移動、Space：跳躍、F/左クリック：剣（長押し連撃）、R/右クリック：掴み・投擲、E/Shift：連鎖、1〜4：技。"}
function countCard(id){return deck.filter(x=>x===id).length}
function renderDeck(){$("deckToggle").textContent="デッキ"+deck.length+"枚";$("decklist").replaceChildren();for(let id of catalog){let c=defs[id],d=document.createElement("div");d.style.cssText="padding:5px;background:#26313e;border-radius:4px;color:"+rarityColor[rarity[id]];d.textContent=c.name+" ×"+countCard(id);$("decklist").appendChild(d)}}
function initialEnemies(){return [enemy("ground",385),enemy("ground",560),enemy("gun",760),enemy("fly",680,220),enemy("flygun",900,130),enemy("ground",1350),enemy("fly",1500,250),...(stage==="elite"?[enemy("heavy",1050),enemy("heavy",1580),enemy("flygun",1200,200)]:[])]}
function setStage(v){if(mode!=="ready"||level===1||!["normal","elite"].includes(v))return;stage=v;es=initialEnemies();draw()}
function reset(next=false){
if(!next){level=1;buildings=[];deck=[...catalog];stage="normal";buildStock={platform:0,wall:0,soldier:0}}else{level++;stage=null;buildings=buildings.filter(b=>b.hp>0);for(let b of buildings){b.cd=0;b.stock=0;delete b.flash}}removeMode=false;pendingThrow=null;lastDir=1;attackHold=null;rewardOptions=[];rewardChosen=null;buildingChosen=null;selected=types.find(t=>buildStock[t]>0)||"platform";broken=0;skill=null;pile=shuffle([...deck]);discard=[];hand=[];autoLog=[];clock=INTERVAL;buffs={reload:0,wall:0};wallVersion=0;cardUses=draws=0;
p={x:170,y:G,vx:0,vy:0,hp:5,inv:0,down:0};base=12;cam=0;aimScreen={x:520,y:270};grip=false;
es=initialEnemies();
bs=[];anchors=[[310,185],[590,95],[835,165],[1120,120],[1480,175]].map(([x,y])=>({kind:"anchor",x,y,r:21,stock:0}));
pads=[155,420,690,990,1280,1550].map(x=>({x,y:G,timer:0,box:{kind:"box",x,y:G,r:17}}));
held=dash=prev=hang=null;throws=[];trail=[];fx=[];keys.clear();incoming=[1,0];
chain=best=kills=downs=elapsed=spawnID=cool=scool=wait=baseAlert=0;spawn=1.2;mode="ready";last=performance.now();
$("overlay").style.display="none";$("prep").style.display="block";$("battle").style.display="none";$("pause").disabled=true;$("reward").style.display="none";$("fieldwrap").style.display="block";$("prepTitle").textContent=next?"戦場引き継ぎ — Lv."+level:"戦場構築";$("prepHelp").textContent=next?"残存設備・デッキ"+deck.length+"枚を引き継ぎました。":"設備を選び画面をタップ。ミニマップで画面移動。";controlMode();renderDeck();renderHand();say(next?"次の戦闘を選択しよう":"お試し配置でも開始できます");draw()
}
function start(){if(mode==="reward")return;if(mode==="dead"){reset();return}if(mode!=="ready"&&mode!=="pause")return;let first=mode==="ready";if(first&&!stage){say("次の戦闘を選んでください");return}if(first)cam=0;mode="play";last=performance.now();keys.clear();attackHold=null;$("deckpanel").style.display="none";$("overlay").style.display="none";$("prep").style.display="none";$("battle").style.display="block";$("pause").disabled=false;if(first){redraw();say(stage==="elite"?"強敵戦闘開始！ 重装・空中射撃に注意":"迎撃開始！ カードを使って戦況を変えよう")}cv.focus({preventScroll:true});draw()}
function showReward(){mode="reward";keys.clear();attackHold=null;release();pendingThrow=null;rewardOptions=rewardRoll();rewardChosen=null;buildingChosen=null;$("fieldwrap").style.display="none";$("prep").style.display="none";$("reward").style.display="block";$("clearTitle").textContent="STAGE "+level+" "+(stage==="elite"?"ELITE":"NORMAL")+" CLEAR";$("levelUp").textContent="Lv."+level+" → Lv."+(level+1);$("summary").textContent="撃破 "+kills+"体 ／ 最大 "+best+" CHAIN ／ 技使用 "+cardUses+"回";$("rewardBuildings").textContent="残存設備 "+buildings.length+"基を次の戦闘へ引き継ぎ";renderReward()}
function renderReward(){let area=$("rewardcards");area.replaceChildren();for(let id of rewardOptions){let c=defs[id],r=rarity[id],b=document.createElement("button");b.className="rewardcard "+c.kind+" "+r+(rewardChosen===id?" selected":"");b.innerHTML="<small style='color:"+rarityColor[r]+";font-weight:bold'>"+r.toUpperCase()+"</small><small>"+kindName[c.kind]+"</small><div class='symbol'>"+(c.icon||({charge:"✧",repair:"✚",reload:"»",wall:"▣"}[id]))+"</div><b>"+c.name+"</b><small>"+c.desc+"</small><small>所持 "+countCard(id)+" → "+(countCard(id)+1)+"枚</small>";b.setAttribute("aria-pressed",String(rewardChosen===id));b.onclick=()=>{if(mode==="reward"){rewardChosen=id;renderReward()}};area.appendChild(b)}$("rewardInfo").textContent=rewardChosen?"獲得予定："+defs[rewardChosen].name+" ／ デッキ "+deck.length+" → "+(deck.length+1)+"枚":"デッキ "+deck.length+" → "+(deck.length+1)+"枚";let elite=stage==="elite";$("buildReward").style.display=elite?"block":"none";let area2=$("buildRewards");area2.replaceChildren();if(elite)for(let type of types){let b=document.createElement("button");b.className="buildreward"+(buildingChosen===type?" selected":"");b.textContent=names[type]+" ×1 — "+({platform:"空中戦の足場",wall:"侵攻を足止め",soldier:"自動電磁化"}[type]);b.setAttribute("aria-pressed",String(buildingChosen===type));b.onclick=()=>{if(mode==="reward"){buildingChosen=type;renderReward()}};area2.appendChild(b)}$("next").disabled=!rewardOptions.includes(rewardChosen)||(elite&&!types.includes(buildingChosen));}
function takeReward(){if(mode!=="reward"||!rewardOptions.includes(rewardChosen)||(stage==="elite"&&!types.includes(buildingChosen)))return;deck.push(rewardChosen);if(stage==="elite")buildStock[buildingChosen]++;reset(true)}
function end(won){attackHold=null;if(won){showReward();return}mode="dead";keys.clear();release();$("pause").disabled=true;overlay("BASE DESTROYED","Lv."+level+" ／ 撃破 "+kills+"体 ／ 最大 "+best+" CHAIN","最初から再挑戦")}
function airDash(){return !!dash||wait>0||!!skill}
function nearest(list){return list.reduce((a,b)=>!a||dist(p,b)<dist(p,a)?b:a,null)}
function mobileGrab(){return nearest([...es.filter(e=>e.type!=="heavy"),...bs,...pads.map(a=>a.box).filter(Boolean)].filter(e=>e!==held&&!flying(e)&&dist(p,e)<=48+e.r))}
function throwAim(){let targets=es.filter(e=>e!==held&&!flying(e)&&dist(p,e)<=P.throwRange);return nearest(targets.filter(e=>e.y<p.y-35))||nearest(targets)||{x:p.x+lastDir*200,y:p.y}}
function aim(){if(mobile&&mode==="play"){if(held)return throwAim();return nearest(es.filter(e=>e!==held&&!flying(e)))||nearest(anchors.filter(a=>a!==hang))||{x:p.x+lastDir*200,y:p.y}}return{x:aimScreen.x+cam,y:aimScreen.y}}
function mobileAttack(){if(mode!=="play"||p.down||airDash()||hang||pendingThrow)return;if(held){gripAction();return}let e=mobileGrab();if(e&&!cool){gripAction(e);if(held===e){pendingThrow=e;return}}sword()}
function tickMobile(){if(pendingThrow){if(p.down||held!==pendingThrow)pendingThrow=null;else if(cool<=0&&!airDash()&&!hang){gripAction();pendingThrow=null}}}
function holdStart(id,smart){if(mode!=="play"||attackHold)return;attackHold={id,t:0};if(smart)mobileAttack();else sword()}
function holdEnd(id){if(attackHold?.id===id)attackHold=null}
function tickHold(dt){if(!attackHold)return;attackHold.t+=dt;if(attackHold.t>=.32&&!held&&!pendingThrow&&!hang)sword()}
function face(){let a=aim();return unit(a.x-p.x,a.y-p.y)}
function flying(e){return throws.some(q=>q.body===e)}
function alive(e){return es.includes(e)||bs.includes(e)||anchors.includes(e)||buildings.includes(e)&&e.hp>0}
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
function gripAction(forced=null){
if(mode!=="play"||p.down||airDash()||hang||cool)return;
let [ux,uy]=face();
if(held){let body=held;held=null;throws.push({body,x:clamp(p.x+ux*27,20,W-20),y:clamp(p.y+uy*27,18,F-5),ux,uy,left:P.throwRange});cool=.18;say("電磁投擲！");return}
let e=forced||grabTarget();if(!e){say("掴める対象に近づこう");return}
if(e.kind==="box"){let pad=pads.find(a=>a.box===e);pad.box=null;pad.timer=4}
if(e.kind==="enemy"){e.stock++;e.atk=null;e.atkCD=1}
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
function choose(first,exclude=null){let b=Infinity,t=null,a=aim();for(let e of [...es,...bs,...anchors,...buildings]){if(e===exclude||e===held||e===hang||flying(e)||!e.stock||dist(p,e)>P.range)continue;let s=first&&!mobile?dist(e,a):dist(p,e);if(s<b){b=s;t=e}}return t}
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
function finishChain(){dash=null;wait=0;let v=Math.min(720,340+chain*75);if(prev?.kind==="enemy"&&alive(prev)){let a=(25+30*clamp((incoming[1]+1)/2,0,1))*Math.PI/180;let speed=Math.max(500,v),sign=p.y<90?1:-1;p.vx=-Math.cos(a)*speed;p.vy=sign*Math.sin(a)*speed;p.inv=Math.max(p.inv,.3);effect(p.x,p.y,36,"#65c8ff","REBOUND");say(chain+" CHAIN！ 拠点側へ離脱");return}p.vx=incoming[0]*v;p.vy=incoming[1]*v;say(chain+" CHAIN！ 慣性飛翔")}
function nextDash(){let e=choose(false,prev);if(e)dash=makeDash(e,true);else finishChain()}
function impact(e){
if(!alive(e)||!e.stock){nextDash();return}
e.stock--;prev=e;chain++;best=Math.max(best,chain);let n=4+(chain-1)*2;dash=null;
if(e.kind==="enemy"){damage(e,n);effect(e.x,e.y,Math.min(105,35+chain*10),"#f4d276","-"+n)}
else if(e.kind==="bullet"){bs.splice(bs.indexOf(e),1);effect(e.x,e.y,28,"#f4d276","LINK")}
else if(e.kind==="building"){effect(e.x,e.y,40,"#65c8ff","RELAY")}else{effect(e.x,e.y,40,"#65c8ff","ANCHOR");if(grip){hang=e;wait=0;p.x=e.x;p.y=e.y+43;p.vx=p.vy=0;say("アンカー保持！");return}}
if(choose(false,prev))wait=Math.max(.015,.045/mul());else finishChain()
}
function jump(){if(mode!=="play"||p.down||airDash())return;if(hang){hang=null;grip=false;p.vy=-P.jump*.65}else if(onGround())p.vy=-P.jump}
function release(){grip=false;if(hang){hang=null;p.vy=0}}
function spawnEnemy(){let pattern=stage==="elite"?["heavy","flygun","ground","heavy","fly","gun","heavy","flygun","ground","fly","heavy","gun"]:["ground","ground","fly","gun","ground","flygun","heavy","ground","fly","gun","ground","flygun"],type=pattern[spawnID%pattern.length],y=type==="fly"?[225,155,260][spawnID%3]:type==="flygun"?[110,180,240][spawnID%3]:G;es.push(enemy(type,W-20,y));spawnID++}
function onGround(){return p.y>=G-.5||buildings.some(b=>b.type==="platform"&&Math.abs(p.x-b.x)<=55&&Math.abs(p.y-b.y)<=.6)}
function land(oldY){if(p.vy<0)return;let hit=buildings.filter(b=>b.type==="platform"&&Math.abs(p.x-b.x)<=55&&oldY<=b.y+.5&&p.y>=b.y).sort((a,b)=>a.y-b.y)[0];if(hit){p.y=hit.y;p.vy=0}}
function attackShape(e){let heavy=e.type==="heavy",air=e.air,[ux,uy]=unit(p.x-e.x,p.y-e.y);if(!air){ux=Math.sign(p.x-e.x)||-1;uy=0}else if(uy<.35){[ux,uy]=unit(ux,.65)}return{x:e.x,y:e.y,ux,uy,r:heavy?205:air?195:175,half:heavy?Math.PI:air?.75:.67,t:0,hit:false}}
function inAttack(a,q){let dx=q.x-a.x,dy=q.y-a.y,d=Math.hypot(dx,dy);return d<=a.r+12&&(a.half===Math.PI||d<1||(dx*a.ux+dy*a.uy)/d>=Math.cos(a.half))}
function enemyAttack(e,dt){if(e.shoot)return false;e.atkCD=Math.max(0,e.atkCD-dt);if(!e.atk){if(e.atkCD||p.down)return false;let a=attackShape(e);if(!inAttack(a,p))return false;e.atk=a}let a=e.atk;a.t+=dt;if(a.t>=.8&&a.t<1&&!a.hit&&inAttack(a,p)){a.hit=true;hurt()}if(a.t>=1){e.atk=null;e.atkCD=1}return true}
function moveEnemy(e,dt){e.wallCD=Math.max(0,(e.wallCD||0)-dt);if(e.x<=115)return;let nx=Math.max(115,e.x-e.v*dt),wall=null,stop=-Infinity;if(!e.air)for(let b of buildings){if(b.type!=="wall")continue;let edge=b.x+12+e.r;if(e.x>=edge-.01&&nx<=edge&&edge>stop){wall=b;stop=edge}}if(!wall){e.x=nx;return}e.x=stop;if(buffs.wall>0&&e.wallVersion!==wallVersion){e.wallVersion=wallVersion;e.stock++;effect(e.x,e.y,27,"#77c69e","MAG +1")}if(!e.wallCD){e.wallCD=1.2;wall.hp-=1;effect(wall.x,wall.y,22,"#ffb08e","-1",.25);if(wall.hp<=0){buildings.splice(buildings.indexOf(wall),1);broken++;effect(wall.x,wall.y,45,"#ff7777","BREAK");say("防壁が破壊されました")}}}
function updateBuildings(dt){for(let b of buildings){if(b.type!=="soldier")continue;b.cd=Math.max(0,b.cd-dt*(buffs.reload>0?2:1));if(b.cd||airDash())continue;let target=es.filter(e=>!e.stock&&e!==held&&!flying(e)&&dist(b,e)<=260).sort((a,c)=>dist(b,a)-dist(b,c))[0];if(target){target.stock++;b.cd=2.4;b.flash={x:target.x,y:target.y,time:elapsed};effect(target.x,target.y,25,"#77c69e","MAG +1")}}}
function addBuilding(type,x,y){let hp=type==="wall"?12:8;let b={kind:"building",type,x,y:type==="platform"?y:type==="wall"?G-20:G,r:type==="platform"?20:15,hp,max:hp,stock:0,cd:0};buildings.push(b);return b}
function remaining(type){return level===1?limits[type]-buildings.filter(b=>b.type===type).length:buildStock[type]}
function buildPoint(a,type){return{x:clamp(Math.round(a.x/10)*10,165,W-65),y:type==="platform"?clamp(Math.round((a.y-17)/10)*10,60,G-45):type==="wall"?G-20:G}}
function validBuild(type,q){if(mode!=="ready"||!stage||remaining(type)<=0)return false;let wide=type==="platform"?55:20;if(buildings.some(b=>Math.abs(b.x-q.x)<wide+(b.type==="platform"?55:20)+5&&Math.abs(b.y-q.y)<38))return false;if(type!=="platform"&&(pads.some(a=>Math.abs(a.x-q.x)<35)||es.some(e=>!e.air&&Math.abs(e.x-q.x)<30)||Math.abs(p.x-q.x)<28))return false;return true}
function place(a){let q=buildPoint(a,selected);if(!validBuild(selected,q)){say(remaining(selected)<=0?"この設備の配置上限です":"重なっているため配置できません");return}addBuilding(selected,q.x,q.y);if(level>1)buildStock[selected]--;say(names[selected]+"を配置しました");draw()}
function removeAt(a){if(level>1)return;let target=buildings.filter(b=>Math.abs(b.x-a.x)<(b.type==="platform"?60:25)&&Math.abs(b.y-a.y)<50).sort((b,c)=>dist(a,b)-dist(a,c))[0];if(target){buildings.splice(buildings.indexOf(target),1);say(names[target.type]+"を撤去");draw()}}
function selectType(i){if(mode!=="ready"||remaining(types[i])<=0)return;removeMode=false;selected=types[i];say(names[selected]+"を配置する位置を選択");draw();cv.focus({preventScroll:true})}
function preset(){if(mode!=="ready"||level>1)return;buildings=[];addBuilding("platform",270,410);addBuilding("platform",390,310);addBuilding("platform",710,245);addBuilding("wall",330,G);addBuilding("wall",1100,G);addBuilding("soldier",280,G);addBuilding("soldier",1040,G);cam=0;say("お試し配置を適用しました。配置は自由に変更できます");draw()}
function automatic(id){let n=0;if(id==="charge")for(let b of buildings){if(b.stock<3){b.stock++;n++;effect(b.x,b.y,35,"#cbb4ff","MAG +1")}}if(id==="repair")for(let b of buildings){if(b.hp<b.max){b.hp=Math.min(b.max,b.hp+4);n++;effect(b.x,b.y,35,"#77c69e","REPAIR")}}if(id==="reload"){buffs.reload=INTERVAL;for(let b of buildings)if(b.type==="soldier"){n++;effect(b.x,b.y,30,"#77c69e","RAPID")}}if(id==="wall"){buffs.wall=INTERVAL;wallVersion++;for(let b of buildings)if(b.type==="wall"){n++;effect(b.x,b.y,30,"#77c69e","MAG WALL")}}autoLog.push({id,n})}
function redraw(){discard.push(...hand);hand=[];autoLog=[];let drawn=[];for(let i=0;i<4;i++){if(!pile.length)pile=shuffle(discard.splice(0));if(!pile.length)break;drawn.push(pile.pop())}for(let id of drawn){if(defs[id].kind==="auto"){automatic(id);discard.push(id)}else hand.push(id)}hand.sort((a,b)=>Number(defs[a].kind!=="ult")-Number(defs[b].kind!=="ult"));clock=INTERVAL;draws++;renderHand()}
function renderHand(){let area=$("hand");area.replaceChildren();if(!hand.length){let t=document.createElement("small");t.textContent="使用できる技なし — 次のドローを待とう";area.appendChild(t)}for(let i=0;i<hand.length;i++){let id=hand[i],c=defs[id],b=document.createElement("button");b.className="skillcard"+(c.kind==="ult"?" ultimate":"");b.innerHTML='<div class="keynum" style="color:'+(c.kind==="ult"?"#edc277":"#cbb4ff")+'">'+(i+1)+'</div><div style="font-size:21px;line-height:1.2">'+c.icon+'</div><b style="font-size:12px">'+c.name+'</b><small style="margin-top:3px">'+c.desc+'</small>';b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{useCard(i);cv.focus({preventScroll:true})};area.appendChild(b)}let log=$("autolog");log.replaceChildren();for(let c of autoLog){let t=document.createElement("span");t.className="autobuff";t.textContent="AUTO "+defs[c.id].name+(c.n?" ×"+c.n:"（対象なし）");log.appendChild(t)}}
function useCard(i){if(mode!=="play"||p.down||airDash()||!hand[i])return false;let id=hand[i],c=defs[id];if(id==="pulse"||id==="storm"){let radius=id==="storm"?650:240,count=id==="storm"?2:1;let targets=es.filter(e=>e!==held&&!flying(e)&&dist(p,e)<=radius+e.r);if(!targets.length){say("範囲内に敵がいません");return false}for(let e of targets){e.stock+=count;effect(e.x,e.y,26,id==="storm"?"#f4d276":"#cbb4ff","MAG +"+count,.55)}effect(p.x,p.y,radius,id==="storm"?"#f4d276":"#b391ff",c.name,.55);say(c.name+"！ "+targets.length+"体を電磁化")}else if(id==="pierce"){if(held){say("先に保持中の物を投げよう");return false}let[ux,uy]=face(),a={x:p.x,y:p.y},b=pt(p.x+ux*340,p.y+uy*340);if(dist(a,b)<30){say("突進できる方向を選ぼう");return false}release();skill={a,b,t:0,duration:.25,hits:new Set(),ux,uy};p.vx=p.vy=0;trail=[];effect(p.x,p.y,45,"#65c8ff","PIERCE");say("電磁貫通！")}else if(id==="return"){if(held){say("先に保持中の物を投げよう");return false}release();effect(p.x,p.y,60,"#65c8ff","WARP");p.x=170;p.y=G-55;p.vx=p.vy=0;p.inv=Math.max(p.inv,.65);cam=0;effect(p.x,p.y,65,"#65c8ff","RETURN");say("緊急帰還！")}discard.push(hand.splice(i,1)[0]);cardUses++;renderHand();return true}
function updateSkill(dt){let s=skill;s.t+=dt;let t=Math.min(1,s.t/s.duration),nx=s.a.x+(s.b.x-s.a.x)*t,ny=s.a.y+(s.b.y-s.a.y)*t;for(let e of [...es])if(e!==held&&!flying(e)&&!s.hits.has(e)&&hitTime(p.x,p.y,nx,ny,e,e.r+24)!==Infinity){s.hits.add(e);damage(e,2);if(alive(e))e.stock++;effect(e.x,e.y,36,"#65c8ff","PIERCE")}trail.push({x:p.x,y:p.y,life:.55});p.x=nx;p.y=ny;if(t>=1){skill=null;p.vx=s.ux*320;p.vy=p.y>=G-.5?-220:s.uy*180;p.inv=Math.max(p.inv,.3);say("電磁貫通完了！ 連鎖へ繋げよう")}}
function update(dt){buffs.reload=Math.max(0,buffs.reload-dt);buffs.wall=Math.max(0,buffs.wall-dt);clock-=dt;if(clock<=0)redraw();
elapsed+=dt;cool=Math.max(0,cool-dt);scool=Math.max(0,scool-dt);p.inv=Math.max(0,p.inv-dt);msgTime-=dt;baseAlert=Math.max(0,baseAlert-dt);
if(mobile)tickMobile();tickHold(dt);
if(p.down>0){p.down=Math.max(0,p.down-dt);if(!p.down){p.hp=5;p.inv=1.5;say("戦闘復帰！")}}
if(elapsed<LIMIT){spawn-=dt;if(spawn<=0){spawnEnemy();spawn=Math.max(.85,1.8-elapsed*.013)*(stage==="elite"?.85:1)}}
for(let a of pads)if(!a.box){a.timer=Math.max(0,a.timer-dt);if(!a.timer)a.box={kind:"box",x:a.x,y:a.y,r:17}}
if(wait>0){wait-=dt;if(wait<=0){wait=0;nextDash()}}
if(skill){updateSkill(dt)}else if(dash){let d=dash,e=d.target;if(!alive(e)||!e.stock)nextDash();else{d.t+=dt;let t=Math.min(1,d.t/d.duration),q=bez(d.a,d.b,d.c,pt(e.x,e.y),t);trail.push({x:p.x,y:p.y,life:.55});if(dist(p,q)>.001)incoming=unit(q.x-p.x,q.y-p.y);p.x=q.x;p.y=q.y;if(t>=1)impact(e)}}
else if(hang){p.x=hang.x;p.y=hang.y+43}
else if(wait<=0){
let x=p.down?0:Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft")),ground=onGround()&&p.vy>=0;
if(x)lastDir=Math.sign(x);if(ground)p.vx=x*P.move;else p.vx+=(x*P.move-p.vx)*Math.min(1,dt*2.8);
let oldY=p.y;p.vy+=P.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;land(oldY);if(p.x<LEFT||p.x>W-18){p.x=clamp(p.x,LEFT,W-18);p.vx=0}if(p.y<18){p.y=18;p.vy=Math.max(0,p.vy)}if(p.y>=G){p.y=G;p.vy=0}
}
if(held){let[ux,uy]=face();held.x=clamp(p.x+ux*31,18,W-18);held.y=clamp(p.y+uy*31,18,F-5)}
for(let q of [...throws]){let s=segment(q.body,q.x,q.y,q.ux,q.uy,Math.min(q.left,P.throwSpeed*dt));q.x=s.x;q.y=s.y;q.left-=s.d;q.body.x=q.x;q.body.y=q.y;if(s.hit||q.left<=.001){throws.splice(throws.indexOf(q),1);if(q.body.kind==="bullet"){let i=bs.indexOf(q.body);if(i>=0)bs.splice(i,1)}blast(s.x,s.y)}}
for(let e of [...es]){
if(e===held||flying(e))continue;e.cd-=dt;e.hitcd=Math.max(0,e.hitcd-dt);if(!enemyAttack(e,dt))moveEnemy(e,dt);let ty=e.air?(e.x<200?Math.max(e.height,270):e.height):G-(e.r-17);e.y+=(ty-e.y)*Math.min(1,dt*3.8);
if(e.shoot&&e.cd<=0&&dist(e,p)<700){let[ux,uy]=unit(p.x-e.x,p.y-e.y);bs.push({kind:"bullet",x:e.x+ux*22,y:e.y+uy*22,r:7,vx:ux*180,vy:uy*180,stock:0,life:6});e.cd=e.air?2.6:2.9}
if(e.x<=116&&e.hitcd<=0){base=Math.max(0,base-1);e.hitcd=1.2;baseAlert=1.8;effect(74,320,35,"#ff7777","拠点 -1")}

}
updateBuildings(dt);for(let b of [...bs]){if(b===held||flying(b))continue;b.life-=dt;let nx=b.x+b.vx*dt,ny=b.y+b.vy*dt;if(!airDash()&&!p.down&&hitTime(b.x,b.y,nx,ny,p,b.r+15)!==Infinity){hurt();bs.splice(bs.indexOf(b),1);continue}b.x=nx;b.y=ny;if(b.life<=0||b.x<8||b.x>W+8||b.y<0||b.y>F)bs.splice(bs.indexOf(b),1)}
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
function attackArt(a){if(!a)return;let active=a.t>=.8,angle=Math.atan2(a.uy,a.ux),r=a.r+12;ctx.save();ctx.beginPath();if(a.half===Math.PI)ctx.arc(a.x,a.y,r,0,Math.PI*2);else{ctx.moveTo(a.x,a.y);ctx.arc(a.x,a.y,r,angle-a.half,angle+a.half);ctx.closePath()}ctx.fillStyle=active?"#ff575766":"#e36c6c25";ctx.fill();ctx.strokeStyle=active?"#ffb0a0":"#ef7777";ctx.lineWidth=active?5:2.5;ctx.setLineDash(active?[]:[8,5]);ctx.stroke();ctx.setLineDash([]);if(!active){ctx.beginPath();ctx.arc(a.x,a.y,Math.max(1,r*clamp(a.t/.8,0,1)),angle-a.half,angle+a.half);ctx.strokeStyle="#ff9466aa";ctx.lineWidth=3;ctx.stroke();text("!",a.x,a.y-47,"#ff9999",24)}else text("ATTACK",a.x,a.y-45,"#ffc3a8",17);ctx.restore()}
function buildingArt(b,target,ghost=false){let x=b.x,y=b.y;if(b.type==="platform"){ctx.fillStyle="#46636f";ctx.fillRect(x-55,y+17,110,12);ctx.fillStyle="#83b9c3";ctx.fillRect(x-55,y+17,110,4);for(let k=-45;k<=45;k+=30)line(x+k,y+21,x+k+8,y+28,"#abc8d1",2);if(b.stock){ctx.strokeStyle="#cbb4ff";ctx.lineWidth=3;ctx.strokeRect(x-58,y+14,116,18)}}else if(b.type==="wall"){ctx.fillStyle=buffs.wall>0?"#7363a0":"#8798a9";ctx.fillRect(x-12,F-74,24,74);ctx.fillStyle=buffs.wall>0?"#d7c4ff":"#c9d3db";ctx.fillRect(x-16,F-74,32,8);line(x-10,F-64,x+10,F-10,"#4a596a",3);line(x+10,F-64,x-10,F-10,"#4a596a",3);if(buffs.wall>0)ring(x,y,36,"#cbb4ff",2)}else{circle(x,y-22,10,"#77c69e");ctx.fillStyle="#498c74";ctx.fillRect(x-10,y-10,20,25);line(x-6,y+13,x-8,y+16,"#77c69e",5);line(x+6,y+13,x+8,y+16,"#77c69e",5);line(x+3,y-8,x+28,y-9,"#a5e2bd",7);if(buffs.reload>0)ring(x,y,28,"#77c69e",2);if(!ghost&&b.flash&&elapsed-b.flash.time<.28){ctx.save();ctx.globalAlpha=1-(elapsed-b.flash.time)/.28;line(x+22,y-10,b.flash.x,b.flash.y,"#a5e2bd",3);ctx.restore()}}if(ghost)return;let ly=b.type==="wall"?F-93:b.type==="platform"?y-25:y-43;text(names[b.type],x,ly,"#c4dce0",12);ctx.fillStyle="#344150";ctx.fillRect(x-24,ly+5,48,5);ctx.fillStyle="#77c69e";ctx.fillRect(x-24,ly+5,48*b.hp/b.max,5);stock(b);if(b===target)ring(x,y,b.r+13,"#f4d276",3)}
function mini(){
map.fillStyle="#17222e";map.fillRect(0,0,960,45);
let scale=940/W,x=n=>10+n*scale;
map.fillStyle="#b391ff22";map.fillRect(x(cam),2,VW*scale,41);map.strokeStyle="#cbb4ff";map.lineWidth=1;map.strokeRect(x(cam),2,VW*scale,41);
map.fillStyle=baseAlert?"#ff7777":"#77c69e";map.fillRect(x(20),9,30,28);
for(let a of anchors){map.fillStyle="#a7b7c7";map.fillRect(x(a.x)-3,8,6,6)}
for(let b of buildings){map.fillStyle=b.stock?"#cbb4ff":b.type==="soldier"?"#77c69e":"#83b9c3";map.fillRect(x(b.x)-4,b.type==="platform"?10+b.y/G*25:30,8,7)}
for(let e of es){map.fillStyle=e.stock?"#cbb4ff":"#d97575";map.fillRect(x(e.x)-3,e.air?16:29,6,6)}
map.fillStyle="#65c8ff";map.beginPath();map.arc(x(p.x),p.y/G*26+8,6,0,Math.PI*2);map.fill()
}
function draw(){
if(mode==="reward")return;
ctx.globalAlpha=1;ctx.fillStyle="#111923";ctx.fillRect(0,0,VW,H);ctx.save();ctx.translate(-cam,0);
for(let x=Math.floor(cam/40)*40;x<cam+VW;x+=40)line(x,0,x,F,"#20303e",1);for(let y=0;y<F;y+=40)line(cam,y,cam+VW,y,"#20303e",1);
ctx.fillStyle="#263440";ctx.fillRect(0,F,W,H-F);line(0,F,W,F,"#65778b",3);
for(let x of [320,850,1380])text(x===320?"拠点周辺":x===850?"中間戦線":"前線",x,565,"#7f95aa",16);
ctx.fillStyle=baseAlert?"#a55a67":"#617a91";ctx.fillRect(13,210,73,310);for(let x of [9,37,65])ctx.fillRect(x,187,23,32);ctx.fillStyle="#263440";ctx.fillRect(30,455,38,65);ctx.fillStyle="#9edfff";ctx.fillRect(39,245,20,46);ctx.fillStyle="#344150";ctx.fillRect(9,166,80,9);ctx.fillStyle="#77c69e";ctx.fillRect(9,166,80*base/12,9);text("拠点",50,150,"#c6d6e7",17);
for(let e of es)if(e.atk)attackArt(e.atk);
for(let f of fx){let t=f.life/f.max;ctx.globalAlpha=t*.15;circle(f.x,f.y,f.r,f.col);ctx.globalAlpha=t;ring(f.x,f.y,f.r*(1.1-t*.3),f.col,3);if(f.label)text(f.label,f.x,f.y-32-(1-t)*25,f.col,21)}ctx.globalAlpha=1;
for(let i=1;i<trail.length;i++){let a=trail[i-1],b=trail[i];ctx.globalAlpha=b.life/.55*.55;line(a.x,a.y,b.x,b.y,"#b391ff",18);ctx.globalAlpha=b.life/.55*.9;line(a.x,a.y,b.x,b.y,"#f1e7ff",4)}ctx.globalAlpha=1;
if((dash||skill)&&trail.length){let a=trail[trail.length-1];line(a.x,a.y,p.x,p.y,"#e0ccff",7)}
let target=skill?null:dash?.target??(wait>0?choose(false,prev):!held&&!p.down?choose(true):null),grab=mode==="play"&&!held&&!p.down&&!airDash()&&!hang?(mobile?mobileGrab():grabTarget()):null,preview=null;
if(held){let[ux,uy]=face();preview=segment(held,clamp(p.x+ux*27,20,W-20),clamp(p.y+uy*27,18,F-5),ux,uy,P.throwRange);ctx.globalAlpha=.12;circle(preview.x,preview.y,P.blast,"#b391ff");ctx.globalAlpha=1;ctx.save();ctx.setLineDash([7,6]);ring(preview.x,preview.y,P.blast,"#cbb4ff");line(p.x,p.y,preview.x,preview.y,"#f4d276",2);ctx.restore()}
for(let a of anchors){line(a.x,0,a.x,a.y-13,"#46566a",3);ctx.fillStyle="#7b8c9e";ctx.fillRect(a.x-21,a.y-13,42,26);ctx.strokeStyle="#c7d2de";ctx.lineWidth=2;ctx.strokeRect(a.x-21,a.y-13,42,26);circle(a.x,a.y,6,"#243447");stock(a);if(a===target)ring(a.x,a.y,34,"#f4d276",3);text("ANCHOR",a.x,a.y-32,"#a9b8c7",11)}
for(let a of pads){ring(a.x,a.y,24,"#305c72",2);if(a.box){box(a.box);if(a.box===grab)ring(a.x,a.y,26,"#65c8ff",3)}else{ctx.beginPath();ctx.arc(a.x,a.y,24,-Math.PI/2,-Math.PI/2+Math.PI*2*(1-a.timer/4));ctx.strokeStyle="#65c8ff";ctx.lineWidth=3;ctx.stroke();text(a.timer.toFixed(1),a.x,a.y+5,"#a7c6da",14)}}
for(let b of buildings){buildingArt(b,target);if(mode==="ready"&&b.type==="soldier"){ctx.save();ctx.setLineDash([6,8]);ring(b.x,b.y,260,"#77c69e40",1);ctx.restore()}}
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
if(dash||wait>0){ring(p.x,p.y,25,"#e0ccff",3);text(chain+" CHAIN",p.x,p.y-45,"#f4d276",19)}
if(skill){ring(p.x,p.y,27,"#65c8ff",4);text("PIERCE",p.x,p.y-45,"#65c8ff",19)}
if(hang)text("HANG",p.x,p.y+38,"#65c8ff",16);
if(mode==="ready"&&stage&&remaining(selected)>0&&!removeMode&&pointerInside){let q=buildPoint(aim(),selected),ok=validBuild(selected,q);ctx.save();ctx.globalAlpha=.6;buildingArt({type:selected,...q},null,true);ctx.restore();let col=ok?"#a5e2bd":"#ff7777";if(selected==="platform"){ctx.strokeStyle=col;ctx.lineWidth=2;ctx.strokeRect(q.x-57,q.y+15,114,16)}else ring(q.x,q.y-15,30,col);if(selected==="soldier"){ctx.save();ctx.setLineDash([5,6]);ring(q.x,q.y,260,col+"55",1);ctx.restore()}text(ok?"配置可能":"配置不可",q.x,q.y-55,col,14)}
ctx.restore();
if(stage==="elite"){ctx.fillStyle="#443722dd";ctx.fillRect(780,10,170,29);text("ELITE BATTLE",865,30,"#edc277",15)}
if(baseAlert){ctx.fillStyle="#8a3439dd";ctx.fillRect(10,10,260,35);text("◀ 拠点が攻撃されています！",140,33,"#fff",16)}
if(p.down){ctx.fillStyle="#0c1118bb";ctx.fillRect(310,15,340,40);text("戦闘復帰まで "+p.down.toFixed(1)+" 秒",480,42,"#f4d276",19)}
$("level").textContent="Lv."+level;$("hp").textContent=p.down?"気絶":p.hp+"/5";$("base").textContent=base+"/12";$("base").style.color=baseAlert?"#ff7777":"#e8edf4";$("chain").textContent=chain;$("kills").textContent=kills;$("best").textContent="最大 "+best+" CHAIN";$("downs").textContent="気絶 "+downs+"回";
$("grab").textContent=held?"投げる":hang?"保持中":"掴む";$("dash").textContent=airDash()?"連鎖中":"連鎖";$("phase").textContent=mode==="ready"?"戦場構築":skill?"電磁貫通":p.down?"行動不能":hang?"アンカー保持":airDash()?"電磁連鎖中":p.x>1130?"前線":p.x>540?"中間戦線":"拠点周辺";
$("timer").textContent=elapsed<LIMIT?"残り "+Math.ceil(LIMIT-elapsed)+" 秒":"残敵 "+es.length+"体";
if(msgTime<0&&mode==="play")$("msg").textContent=p.down?"敵は気絶中も進行します":held?"紫の円：爆発予測範囲":hang?"右クリックを離して解除／Shiftで再突撃":"地上で仕込み、電磁連鎖で一掃しよう";
$("facility").textContent="設備 "+buildings.length+" / 破壊 "+broken;
for(let i=0;i<3;i++){let type=types[i],button=$("build"+(i+1));button.textContent=(i+1)+" "+names[type]+" ×"+remaining(type);button.classList.toggle("active",!removeMode&&selected===type);button.disabled=!stage||remaining(type)<=0}
$("route").style.display=level>1?"block":"none";$("routeNormal").classList.toggle("active",stage==="normal");$("routeElite").classList.toggle("active",stage==="elite");$("routeNormal").setAttribute("aria-pressed",String(stage==="normal"));$("routeElite").setAttribute("aria-pressed",String(stage==="elite"));$("launch").disabled=!stage;$("stageType").textContent=stage==="elite"?"ELITE 強敵戦闘":stage==="normal"?"NORMAL 通常戦闘":"戦闘を選択";$("stageType").style.color=stage==="elite"?"#edc277":"#a5e2bd";if(mode==="ready"&&level>1)$("prepHelp").textContent="獲得設備のみ追加可能。未配置の報酬は持ち越し。既存設備の撤去・取消は不可。";let repeating=attackHold?.t>=.32,throwReady=!!grab&&!cool&&!repeating;$("smartLabel").textContent=pendingThrow?"投擲中":repeating?"連撃":throwReady?"投擲":"剣";$("smart").classList.toggle("throw",throwReady||!!pendingThrow);$("smart").classList.toggle("holding",!!repeating);$("switch").disabled=mode!=="ready";$("preset").disabled=level>1;$("remove").disabled=level>1;$("remove").textContent=removeMode?"撤去中":"撤去";$("remove").classList.toggle("active",removeMode);$("undo").disabled=level>1||!buildings.length;$("drawtime").textContent="次のドロー "+Math.max(0,clock).toFixed(1)+"秒";$("drawmeter").style.width=(100*(1-clamp(clock/INTERVAL,0,1)))+"%";$("deckcount").textContent="山札 "+pile.length+" / 捨札 "+discard.length;
$("buffs").textContent=[buffs.reload>0?"高速装填 "+buffs.reload.toFixed(1)+"s":"",buffs.wall>0?"電磁防壁 "+buffs.wall.toFixed(1)+"s":""].filter(Boolean).join("　｜　");for(let b of $("hand").querySelectorAll("button"))b.disabled=mode!=="play"||!!p.down||airDash();
mini()
}
function point(e){let r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*VW/r.width,y:(e.clientY-r.top)*H/r.height}}
cv.addEventListener("contextmenu",e=>e.preventDefault());cv.addEventListener("pointerenter",()=>pointerInside=true);cv.addEventListener("pointerleave",()=>pointerInside=false);cv.addEventListener("pointermove",e=>{if(mode==="ready"||!mobile&&(e.pointerType==="mouse"||e.buttons))aimScreen=point(e)});
cv.addEventListener("pointerdown",e=>{if(mode!=="play"&&mode!=="ready")return;aimScreen=point(e);cv.focus({preventScroll:true});if(mode==="ready"){e.preventDefault();if(e.button===2||removeMode)removeAt(aim());else if(stage&&remaining(selected)>0)place(aim());return}if(!mobile&&e.pointerType==="mouse"){if(e.button===0){holdStart(e.pointerId,false);try{cv.setPointerCapture(e.pointerId)}catch(_){}}if(e.button===2){e.preventDefault();grip=true;gripAction();try{cv.setPointerCapture(e.pointerId)}catch(_){}}}});
$("map").addEventListener("pointerdown",e=>{if(mode!=="ready")return;let r=$("map").getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W;cam=clamp(x-VW/2,0,W-VW);cv.focus({preventScroll:true});draw()});
root.addEventListener("pointerup",e=>{if(e.pointerType==="mouse"){if(e.button===0)holdEnd(e.pointerId);if(e.button===2)release()}});for(let v of ["pointercancel","lostpointercapture"])cv.addEventListener(v,e=>{holdEnd(e.pointerId);if(e.pointerType==="mouse")release()});
root.addEventListener("keydown",e=>{if(mode!=="play"&&mode!=="ready")return;let k=e.key.toLowerCase();if(["a","d","arrowleft","arrowright"," ","shift","e","f","r","1","2","3","4"].includes(k))e.preventDefault();keys.add(k);if(e.repeat)return;if(mode==="ready"){if(["1","2","3"].includes(k))selectType(+k-1);return}if(["1","2","3","4"].includes(k))useCard(+k-1);if(k===" ")jump();if(k==="shift"||k==="e")begin();if(k==="f")holdStart("keyboard",mobile);if(k==="r"&&!mobile){grip=true;gripAction()}});
root.addEventListener("keyup",e=>{let k=e.key.toLowerCase();keys.delete(k);if(k==="f")holdEnd("keyboard");if(k==="r")release()});root.addEventListener("focusout",e=>{if(!root.contains(e.relatedTarget)){keys.clear();attackHold=null;release()}});
for(let[id,k]of [["left","a"],["right","d"]]){let b=$(id);b.addEventListener("pointerdown",e=>{e.preventDefault();if(mode!=="play")return;keys.add(k);try{b.setPointerCapture(e.pointerId)}catch(_){}});for(let v of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(v,()=>keys.delete(k))}
for(let[id,fn]of [["jump",jump],["dash",begin]])$(id).addEventListener("pointerdown",e=>{e.preventDefault();fn();cv.focus({preventScroll:true})});
for(let id of ["smart","sword"]){let b=$(id);b.addEventListener("contextmenu",e=>e.preventDefault());b.addEventListener("pointerdown",e=>{e.preventDefault();holdStart(e.pointerId,id==="smart");try{b.setPointerCapture(e.pointerId)}catch(_){}});for(let v of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(v,e=>holdEnd(e.pointerId))}
$("grab").addEventListener("pointerdown",e=>{e.preventDefault();grip=true;try{$("grab").setPointerCapture(e.pointerId)}catch(_){}gripAction()});for(let v of ["pointerup","pointercancel","lostpointercapture"])$("grab").addEventListener(v,release);
for(let i=0;i<3;i++)$("build"+(i+1)).onclick=()=>selectType(i);
$("routeNormal").onclick=()=>setStage("normal");$("routeElite").onclick=()=>setStage("elite");$("preset").onclick=preset;$("remove").onclick=()=>{if(mode==="ready"&&level===1){removeMode=!removeMode;draw()}};$("undo").onclick=()=>{if(mode==="ready"&&level===1){buildings.pop();draw()}};$("launch").onclick=start;
$("switch").onclick=()=>{if(mode==="ready"){mobile=!mobile;pendingThrow=null;attackHold=null;keys.clear();release();controlMode();draw()}};$("deckToggle").onclick=()=>{if(mode==="play"){say("デッキ確認は戦闘前・報酬画面で");return}let panel=$("deckpanel");panel.style.display=panel.style.display==="none"?"block":"none";renderDeck()};$("next").onclick=takeReward;$("start").onclick=start;$("retry").onclick=()=>reset();$("pause").onclick=()=>{if(mode==="play"){mode="pause";keys.clear();attackHold=null;release();overlay("PAUSE","一時停止中","再開")}};
function frame(now){if(!root.isConnected)return;let dt=clamp((now-last)/1000,0,.033);last=now;if(mode==="play"){update(dt);draw()}else if(mode==="ready"){let d=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));cam=clamp(cam+d*600*dt,0,W-VW);draw()}requestAnimationFrame(frame)}
reset();requestAnimationFrame(frame);
})();