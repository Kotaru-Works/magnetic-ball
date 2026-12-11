import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const source=await readFile(new URL('../game.js',import.meta.url),'utf8');
const marker='reset();requestAnimationFrame(frame);';
assert(source.includes(marker),'instrumentation marker');
const instrument=source.replace(marker,`reset();globalThis.test={reset,start,update,draw,begin,impact,hurt,sword,gripAction,blast,release,choose,jump,keys,snapshot:()=>({p,es,bs,anchors,pads,held,dash,hang,chain,best,kills,downs,base,cam,elapsed,mode}),aim:(x,y)=>{aimScreen={x:x-cam,y}},grip:v=>{grip=v}};requestAnimationFrame(frame);`);
const ctx=new Proxy({},{get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>{t[k]=v;return true}});
const els=new Map();
function el(id){if(!els.has(id))els.set(id,{style:{},textContent:"",addEventListener(){},focus(){},getContext(){return ctx},querySelector(s){return el(s.slice(1))},contains(){return true},isConnected:true});return els.get(id)}
const sandbox={};
new Function("document","requestAnimationFrame","globalThis","performance",instrument)({getElementById:el},()=>{},sandbox,{now:()=>0});
const t=sandbox.test,step=s=>{for(let i=0;i<Math.ceil(s*60);i++)t.update(1/60)};
t.start();t.keys.add("d");step(3);t.keys.delete("d");assert(t.snapshot().cam>0,"scroll");
t.reset();t.start();let a=t.snapshot();a.p.x=200;a.p.y=503;a.es[0].x=260;t.aim(260,503);t.sword();assert(a.es[0].stock===1&&a.es[0].hp===6,"sword");t.begin();step(.4);assert(t.snapshot().chain>=1,"chain");
t.reset();t.start();a=t.snapshot();a.p.x=310;a.anchors[0].stock=1;t.aim(310,185);t.grip(true);t.begin();step(.5);assert(t.snapshot().hang===a.anchors[0],"hang");t.release();assert(!t.snapshot().hang,"release");
t.reset();t.start();a=t.snapshot();let bullet={kind:"bullet",x:210,y:450,r:7,vx:0,vy:0,stock:0,life:6};a.bs.push(bullet);t.blast(210,450);assert(bullet.stock===1,"bullet magnetize");t.aim(210,450);t.begin();step(.3);assert(!t.snapshot().bs.includes(bullet),"bullet link");
t.reset();t.start();a=t.snapshot();a.p.hp=1;t.hurt();assert(t.snapshot().p.down===3,"down");let x=a.es[0].x;step(1);assert(t.snapshot().es[0].x<x,"enemies advance while down");step(2.1);assert(t.snapshot().p.hp===5&&t.snapshot().p.down===0,"recover");t.draw();
console.log("PASS: scroll, sword, chain, anchor hold/release, bullet magnetization/link, knockout, enemy movement, recovery, mock draw");
