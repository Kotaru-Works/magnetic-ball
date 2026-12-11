import {readFile} from 'node:fs/promises';
const gameSource=await readFile(new URL('../game.js',import.meta.url),'utf8');
const paramsText=await readFile(new URL('../params.json',import.meta.url),'utf8');
const results=await (async()=>{
const results=[];
function assert(c,label){if(!c)throw Error(label);}
async function launch({isolated=false,touch=false}={}){
  const p=JSON.parse(paramsText);if(isolated)p.enemy.spawnIntervalSeconds=100;
  const events={},canvasEvents={},docEvents={},restartEvents={};
  let now=0,nextFrame=null,reloaded=false;
  const painted=new Set(),stroked=new Set();
  const ctx={fillStyle:'',strokeStyle:'',fill(){painted.add(this.fillStyle)},stroke(){stroked.add(this.strokeStyle)},fillRect(){},beginPath(){},arc(){},moveTo(){},lineTo(){},save(){},restore(){}};
  const canvas={getContext:()=>ctx,addEventListener:(n,f)=>canvasEvents[n]=f,getBoundingClientRect:()=>({left:0,top:0,width:960,height:600}),setPointerCapture(){}};
  const status={textContent:''},restart={addEventListener:(n,f)=>restartEvents[n]=f},activate={addEventListener(){}},window={};
  const document={querySelector:s=>({'#game':canvas,'#status':status,'#restart':restart,'#activate':activate})[s],addEventListener:(n,f)=>docEvents[n]=f};
  const math=Object.create(Math);math.random=()=>480/3120;
  const env={document,window,fetch:async()=>({ok:true,json:async()=>p}),matchMedia:()=>({matches:touch}),performance:{now:()=>now},addEventListener:(n,f)=>events[n]=f,requestAnimationFrame:f=>nextFrame=f,location:{reload:()=>reloaded=true},Math:math,console:{error(e){throw e}}};
  const keys=Object.keys(env);
  await new Function(...keys,'return (async()=>{'+gameSource+'})()')(...keys.map(k=>env[k]));
  assert(status.textContent==='動作中','startup '+status.textContent);
  const tick=(ms=16)=>{now+=ms;const f=nextFrame;nextFrame=null;assert(f,'scheduled frame');f(now);};
  const step=n=>{for(let i=0;i<n;i++)tick()};
  const ptr=(x,y,id=1,type='mouse')=>({clientX:x,clientY:y,pointerId:id,pointerType:type,button:0,preventDefault(){}});
  return {p,events,canvasEvents,docEvents,restartEvents,window,painted,stroked,tick,step,ptr,snap:()=>window.stage2Debug.snapshot(),reloaded:()=>reloaded};
}
const a=await launch({isolated:true});
a.tick();assert(a.snap().enemies.length===1,'spawn');assert(a.snap().enemies[0].magnetHits===0&&!a.snap().enemies[0].magnetized,'initial enemy');
const x=a.snap().player.x;
a.events.keydown({key:'d',preventDefault(){}});a.step(10);assert(a.snap().player.x>x,'WASD');a.events.keyup({key:'d'});
a.events.keydown({key:'a',preventDefault(){}});a.step(10);a.events.keyup({key:'a'});assert(Math.abs(a.snap().player.x-x)<1e-6,'return origin');
results.push('PC startup, spawn, WASD');
function fireOnce(t){t.canvasEvents.pointerdown(t.ptr(480,0));t.tick();t.events.pointerup(t.ptr(480,0));t.step(40);}
for(let i=1;i<=3;i++){
  fireOnce(a);const e=a.snap().enemies[0];assert(a.snap().enemies.length===1,'enemy retained '+i);assert(e.magnetHits===i,'hit count '+i+': '+e.magnetHits);assert(e.magnetized===(i===3),'magnet flag '+i);
}
assert(a.snap().magnetizedCount===1,'count');assert(a.painted.has(a.p.visual.enemyMagnetized)&&a.stroked.has(a.p.visual.magnetRing),'magnet draw calls');
results.push('1/2/3 hits, enemy retained, color and ring draw calls');
fireOnce(a);assert(a.snap().enemies[0].magnetHits===3&&a.snap().enemies[0].magnetized&&a.snap().bullets.length===0,'fourth shot consumed');
a.step(625);assert(a.snap().enemies[0].magnetized,'10 seconds retained');
a.restartEvents.click();assert(a.reloaded(),'reload handler');results.push('extra shot, 10 seconds persistence, reset handler');
assert(a.window.stage2Debug.hitTime(0,0,100,0,{x:50,y:0},5)===0.45,'swept hit');assert(a.window.stage2Debug.hitTime(0,0,100,0,{x:50,y:10},5)===Infinity,'swept miss');results.push('collision sweep');
const t=await launch({touch:true});t.tick();const tx=t.snap().player.x;
t.canvasEvents.pointerdown(t.ptr(100,300,10,'touch'));t.canvasEvents.pointermove(t.ptr(165,300,10,'touch'));
t.canvasEvents.pointerdown(t.ptr(700,300,11,'touch'));t.canvasEvents.pointermove(t.ptr(700,235,11,'touch'));
t.step(5);assert(t.snap().player.x>tx&&t.snap().bullets.length>0,'touch move shoot');
t.events.pointerup(t.ptr(165,300,10,'touch'));t.events.pointerup(t.ptr(700,235,11,'touch'));const endX=t.snap().player.x;t.step(20);assert(t.snap().player.x===endX,'touch release move');t.step(100);assert(t.snap().bullets.length===0,'touch release fire');results.push('simulated simultaneous touch and release');
return results;
})();
for(const result of results)console.log('PASS '+result);
