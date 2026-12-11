import {readFile} from 'node:fs/promises';
const original=await readFile(new URL('../game.js',import.meta.url),'utf8');
const paramsText=await readFile(new URL('../params.json',import.meta.url),'utf8');
const marker="  window.stage3Debug=window.stage2Debug;";
if(!original.includes(marker))throw Error('fixture marker missing');
const gameSource=original.replace(marker,"  window.stage3Debug=window.stage2Debug;\n  window.fixture=(items)=>{enemies.splice(0,enemies.length,...items.map(e=>({...e,magnetHits:e.magnetized?p.enemy.magnetizeHits:0})));spawnTimer=9999;p.enemy.speed=0;};");
const results=await (async()=>{
const results=[];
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
const fixture=items=>a.window.fixture(items);
const key=()=>a.events.keydown({key:' ',code:'Space',repeat:false,preventDefault(){}});
const b0=a.snap().ball;
fixture([{x:480,y:420,magnetized:false}]);key();a.step(10);assert(!a.snap().ball.active&&a.snap().ball.y===b0.y,'no targets no movement');results.push('empty activation');
fixture([{x:480,y:440,magnetized:true},{x:600,y:440,magnetized:true},{x:800,y:440,magnetized:true},{x:540,y:440,magnetized:false}]);
key();assert(a.snap().ball.active&&a.snap().ballTarget.y===440&&a.snap().ballTarget.x===480,'nearest');
a.step(10);assert(a.snap().magnetizedCount===2&&a.snap().ballTarget.x===600,'first pass and next');
a.step(20);assert(a.snap().magnetizedCount===1&&a.snap().ballTarget.x===800,'second pass and next');
a.step(100);assert(a.snap().magnetizedCount===0&&!a.snap().ball.active&&a.snap().ball.x===800&&a.snap().ball.y===440,'third pass stop');assert(a.snap().enemies.length===1&&!a.snap().enemies[0].magnetized,'ordinary enemy retained');
a.step(20);assert(a.snap().ball.x===800,'stationary');results.push('three ordered targets, no ordinary damage, final stop');
fixture([{x:760,y:440,magnetized:true}]);a.canvasEvents.pointerdown({...a.ptr(0,0),button:2});a.tick();assert(a.snap().ball.x<800&&a.snap().ball.x>760,'right click restart from stop');a.step(20);assert(a.snap().ball.x===760&&!a.snap().ball.active,'second stop');results.push('right click restart');
fixture([{x:760,y:470,magnetized:true}]);a.activateEvents.click();a.step(20);assert(a.snap().ball.y===470&&!a.snap().ball.active,'button restart');results.push('activation button');
fixture([{x:760,y:470,magnetized:true},{x:760,y:470,magnetized:true}]);key();a.tick();assert(a.snap().magnetizedCount===0&&!a.snap().ball.active,'zero distance overlapping targets');results.push('overlap safety');
return results;
})();
for(const result of results)console.log('PASS '+result);
