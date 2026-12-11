import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../game.js',import.meta.url),'utf8');
const marker="reset();requestAnimationFrame(frame);";
const instrument=source.replace(marker,"window.debug={reset,toggle,begin,update,draw,snapshot:()=>({player:{...player},enemies:enemies.map(e=>({...e})),chain,best,totalDamage,previous:previous?.type,dash:dash?{target:dash.target.type,a:dash.a,b:dash.b,c:dash.c,elapsed:dash.elapsed,duration:dash.duration}:null,wait,mode,trail:trail.length})};"+marker);
function run(source){
const nodes={},ctx=new Proxy({}, {get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
const document={getElementById(id){return nodes[id]??(nodes[id]={style:{},getContext:()=>ctx,addEventListener(){},focus(){},setPointerCapture(){}})}};
const window={};new Function("document","window","matchMedia","performance","addEventListener","requestAnimationFrame",source)(document,window,()=>({matches:false}),{now:()=>0},()=>{},()=>{});
const d=window.debug;function assert(x,m){if(!x)throw Error(m);}
d.reset(true);d.toggle();d.begin();let old=0,hits=[],arc=false,trail=false,peak=0;for(let i=0;i<600;i++){d.update(.016);d.draw();const s=d.snapshot();assert(Number.isFinite(s.player.x)&&s.player.x>=22&&s.player.x<=938&&s.player.y>=22&&s.player.y<=578,"bounds");if(s.chain>old){hits.push(s.previous);old=s.chain;}if(s.chain>0&&s.dash){const a=s.dash.a,b=s.dash.b;if(Math.hypot(b.x-a.x,b.y-a.y)>60)arc=true;}if(s.trail>10)trail=true;peak=Math.max(peak,s.chain);if(!s.dash&&!s.wait&&s.chain>0)break;}
assert(peak>=5,"chain length "+peak);assert(hits.filter(x=>x==="boss").length>=2,"boss revisit "+hits);assert(arc&&trail,"arc trail");assert(d.snapshot().player.hp===5,"hp");assert(!d.snapshot().dash&&!d.snapshot().wait,"finish");d.reset(false);d.toggle();d.update(.016);d.draw();assert(d.snapshot().enemies.length===10,"normal reset");return{hits,peak,arc,trail};}
console.log(run(instrument));
