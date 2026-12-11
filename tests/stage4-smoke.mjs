import {readFile} from 'node:fs/promises';
const original=await readFile(new URL('../game.js',import.meta.url),'utf8');
const paramsText=await readFile(new URL('../params.json',import.meta.url),'utf8');
const marker="  window.stage4Debug=window.stage2Debug;";
if(!original.includes(marker))throw Error('fixture marker missing');
const gameSource=original.replace(marker,"  window.stage4Debug=window.stage2Debug;\n  window.fixture=(items,playerPos)=>{enemies.splice(0,enemies.length,...items.map(e=>({...e,hp:e.hp??p.enemy.durability,magnetHits:e.magnetized?p.enemy.magnetizeHits:0})));flying.length=0;trail.length=0;spawnTimer=9999;p.enemy.speed=0;if(playerPos)Object.assign(player,playerPos);};");
const results=await (async()=>{const results=[];
function assert(c,label){if(!c)throw Error(label);}
async function launch({isolated=false,touch=false}={}){
  const p=JSON.parse(paramsText);if(isolated)p.enemy.spawnIntervalSeconds=100;
  const events={},canvasEvents={},docEvents={},restartEvents={},activateEvents={};
  let now=0,nextFrame=null,reloaded=false;
  const painted=new Set(),stroked=new Set();
  const ctx={fillStyle:'',strokeStyle:'',fill(){painted.add(this.fillStyle)},stroke(){stroked.add(this.strokeStyle)},fillRect(){},beginPath(){},arc(){},moveTo(){},lineTo(){},save(){},restore(){}};
  const canvas={getContext:()=>ctx,addEventListener:(n,f)=>canvasEvents[n]=f,getBoundingClientRect:()=>({left:0,top:0,width:960,height:600}),setPointerCapture(){}};
  const status={textContent:''},restart={addEventListener:(n,f)=>restartEvents[n]=f},activate={addEventListener:(n,f)=>activateEvents[n]=f},window={};
  const document={querySelector:s=>({'#game':canvas,'#status':status,'#restart':restart,'#activate':activate})[s],addEventListener:(n,f)=>docEvents[n]=f};
  const math=Object.create(Math);math.random=()=>480/3120;
  const env={document,window,fetch:async()=>({ok:true,json:async()=>p}),matchMedia:()=>({matches:touch}),performance:{now:()=>now},addEventListener:(n,f)=>events[n]=f,requestAnimationFrame:f=>nextFrame=f,location:{reload:()=>reloaded=true},Math:math,console:{error(e){throw e}}};
  const keys=Object.keys(env);
  await new Function(...keys,'return (async()=>{'+gameSource+'})()')(...keys.map(k=>env[k]));
  assert(status.textContent==='動作中','startup '+status.textContent);
  const tick=(ms=16)=>{now+=ms;const f=nextFrame;nextFrame=null;assert(f,'scheduled frame');f(now);};
  const step=n=>{for(let i=0;i<n;i++)tick()};
  const ptr=(x,y,id=1,type='mouse')=>({clientX:x,clientY:y,pointerId:id,pointerType:type,button:0,preventDefault(){}});
  return {p,events,canvasEvents,docEvents,restartEvents,activateEvents,window,painted,stroked,tick,step,ptr,snap:()=>window.stage2Debug.snapshot(),reloaded:()=>reloaded};
}


const a=await launch({isolated:true});
const key=()=>a.events.keydown({key:' ',code:'Space',repeat:false,preventDefault(){}});
a.window.fixture([{x:800,y:390,magnetized:true},{x:550,y:390,magnetized:false},{x:650,y:390,magnetized:false}],{x:600,y:390});
key();a.step(20);assert(a.snap().ball.combo>=1,'direct hit');assert(a.snap().ball.multiplier>1&&a.snap().ball.power>1,'growth');assert(a.snap().player.hp===2,'self hit');assert(a.snap().player.invincible>0,'invulnerability');a.step(100);assert(!a.snap().ball.active&&a.snap().ball.x===800,'stop');assert(a.snap().ball.combo===3,'three direct hits');assert(a.snap().player.hp===2,'no repeated damage');results.push('sweep direct chain, speed power, self hit, stop');
a.window.fixture([{x:700,y:390,magnetized:true}],{x:480,y:300});a.activateEvents.click();assert(a.snap().ball.multiplier===1&&a.snap().ball.power===1,'reset on new activation');a.step(30);assert(a.snap().ball.x===700&&!a.snap().ball.active,'restart');results.push('restart and reset growth');
const b=await launch({isolated:true});b.window.fixture([{x:850,y:390,magnetized:true},{x:550,y:390,magnetized:false},{x:550,y:480,magnetized:false}],{x:480,y:300});
b.activateEvents.click();b.step(40);assert(!b.snap().enemies.some(e=>e.x===550&&e.y===480),'secondary hit');results.push('secondary collision');
const c=await launch({isolated:true});c.window.fixture([{x:900,y:390,magnetized:true},...Array.from({length:30},()=>({x:510,y:390,magnetized:false}))],{x:480,y:300});c.activateEvents.click();c.tick();assert(c.snap().ball.multiplier===3,'speed cap');assert(c.snap().ball.combo===30,'30 direct hits');assert(c.snap().trail>0,'trail');c.step(100);assert(c.snap().ball.combo===31&&!c.snap().ball.active,'final direct hit');results.push('speed cap, trail and many direct hits');
const d=await launch({isolated:true});d.window.fixture([{x:480,y:390,magnetized:true},{x:480,y:390,magnetized:true}],{x:480,y:300});d.activateEvents.click();d.tick();assert(!d.snap().ball.active&&d.snap().magnetizedCount===0,'overlap');results.push('overlap safety');
return results;
})();
for(const r of results)console.log('PASS '+r);
