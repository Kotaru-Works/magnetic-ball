const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const status = document.querySelector('#status');
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const unit = (x,y) => {const d = Math.hypot(x,y); return d ? [x/d,y/d] : [0,0];};
// Segment-circle intersection prevents a fast projectile skipping an enemy.
function hitTime(x,y,nx,ny,e,r){
  const dx=nx-x,dy=ny-y,ox=x-e.x,oy=y-e.y;
  const a=dx*dx+dy*dy,b=ox*dx+oy*dy,c=ox*ox+oy*oy-r*r;
  if(c<=0)return 0;
  if(!a)return Infinity;
  const disc=b*b-a*c;
  if(disc<0)return Infinity;
  const t=(-b-Math.sqrt(disc))/a;
  return t>=0&&t<=1?t:Infinity;
}
try {
  const response=await fetch('./params.json',{cache:'no-cache'});
  if(!response.ok) throw new Error('params.json: '+response.status);
  const p=await response.json(), f=p.field, v=p.visual;
  canvas.width=f.width;canvas.height=f.height;
  const player={x:f.width/2,y:f.height/2,hp:p.player.hp,invincible:0};
  const aim={x:player.x+p.player.radius,y:player.y};
  const ball={x:f.width/2,y:f.height/2+p.ball.initialOffsetY,active:false,multiplier:1,power:p.ball.initialPower,combo:0};
  const flying=[],trail=[];
  let ballTarget=null;
  const activateButton=document.querySelector('#activate');
  const keys=new Set(), bullets=[], enemies=[];
  let shooting=false, mouseId=null, touchMode=matchMedia("(pointer: coarse)").matches, moveStick=null, aimStick=null, aimDirection=[1,0],spawnTimer=0,fireTimer=0,last=performance.now();
  function nearestMagnet(){
    let best=Infinity,target=null;
    for(const e of enemies){if(!e.magnetized)continue;const d=(e.x-ball.x)**2+(e.y-ball.y)**2;if(d<best){best=d;target=e;}}
    return target;
  }
  function activateBall(){
    if(ball.active)return;ballTarget=nearestMagnet();if(!ballTarget)return;
    ball.active=true;ball.multiplier=1;ball.power=p.ball.initialPower;ball.combo=0;trail.length=0;
  }
  function launchEnemy(e,ux,uy,damage,direct){
    if(!enemies.includes(e))return;
    e.hp=(e.hp??p.enemy.durability)-damage;if(e.hp>0)return;
    enemies.splice(enemies.indexOf(e),1);
    if(direct){ball.combo++;ball.multiplier=Math.min(p.ball.maxMultiplier,ball.multiplier*(1+p.ball.speedGain));ball.power+=p.ball.powerGain;}
    const side=(e.x-ball.x)*(-uy)+(e.y-ball.y)*ux>=0?1:-1;
    const speed=p.chain.launchSpeed*(1+Math.min(p.chain.maxLaunchBoost,damage*p.chain.launchBoost));
    if(flying.length<p.chain.maxFlying)flying.push({x:e.x,y:e.y,vx:-uy*side*speed,vy:ux*side*speed,life:p.chain.flightSeconds,damage:damage*p.chain.secondaryFactor,magnetized:e.magnetized,hit:new Set()});
  }
  function sweepBall(nx,ny,ux,uy){
    const hits=enemies.filter(e=>e!==ballTarget).map(e=>({e,t:hitTime(ball.x,ball.y,nx,ny,e,p.ball.radius+p.enemy.radius)})).filter(h=>h.t!==Infinity).sort((a,b)=>a.t-b.t);
    for(const h of hits)launchEnemy(h.e,ux,uy,ball.power,true);
    if(player.invincible<=0&&hitTime(ball.x,ball.y,nx,ny,player,p.ball.radius+p.player.radius)!==Infinity){
      player.hp=Math.max(0,player.hp-p.player.ballDamage);player.invincible=p.player.invincibleSeconds;
    }
  }
  function updateBall(dt){
    if(!ball.active)return;
    let remaining=dt;
    while(ball.active){
      if(!ballTarget||!enemies.includes(ballTarget))ballTarget=nearestMagnet();
      if(!ballTarget){ball.active=false;break;}
      const dx=ballTarget.x-ball.x,dy=ballTarget.y-ball.y,d=Math.hypot(dx,dy),speed=p.ball.speed*ball.multiplier;
      const ux=d?dx/d:1,uy=d?dy/d:0,dist=Math.min(d,speed*remaining),nx=ball.x+ux*dist,ny=ball.y+uy*dist;
      sweepBall(nx,ny,ux,uy);
      ball.x=nx;ball.y=ny;remaining=Math.max(0,remaining-dist/speed);
      if(dist<d)break;
      launchEnemy(ballTarget,ux,uy,ball.power,true);
      ballTarget=nearestMagnet();if(!ballTarget){ball.active=false;break;}
      if(remaining<=0)break;
    }
  }
  function updateFlying(dt){
    for(const a of [...flying]){
      const nx=a.x+a.vx*dt,ny=a.y+a.vy*dt,[ux,uy]=unit(a.vx,a.vy);
      for(const e of [...enemies]){
        if(a.hit.has(e)||hitTime(a.x,a.y,nx,ny,e,p.enemy.radius*2)===Infinity)continue;
        a.hit.add(e);launchEnemy(e,ux,uy,a.damage,false);
      }
      a.x=nx;a.y=ny;a.life-=dt;
      if(a.life<=0||nx<-p.enemy.radius||nx>f.width+p.enemy.radius||ny<-p.enemy.radius||ny>f.height+p.enemy.radius)flying.splice(flying.indexOf(a),1);
    }
    if(ball.active&&ballTarget&&!enemies.includes(ballTarget)){ballTarget=nearestMagnet();if(!ballTarget)ball.active=false;}
  }
  activateButton.addEventListener('click',()=>{activateBall();canvas.focus?.({preventScroll:true});});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  const moveKeys=['w','a','s','d'];
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(e.code==='Space'||k===' '){e.preventDefault();if(!e.repeat)activateBall();return;}if(moveKeys.includes(k)){e.preventDefault();keys.add(k);}});
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  function resetInput(){keys.clear();shooting=false;mouseId=null;moveStick=null;aimStick=null;}
  addEventListener('blur',resetInput);
  document.addEventListener('visibilitychange',resetInput);
  document.querySelector('#restart').addEventListener('click',()=>location.reload());
  function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*f.width/r.width,y:(e.clientY-r.top)*f.height/r.height};}
  function stickVector(stick){
    if(!stick)return [0,0];
    const x=stick.x-stick.ox,y=stick.y-stick.oy,d=Math.hypot(x,y),r=p.touch.stickRadius;
    if(d<=r*p.touch.deadZone)return [0,0];
    const strength=clamp((d/r-p.touch.deadZone)/(1-p.touch.deadZone),0,1);
    return [x/d*strength,y/d*strength];
  }
  function updateAimStick(){const [x,y]=stickVector(aimStick);if(x||y)aimDirection=unit(x,y);}
  function isTouch(e){return e.pointerType==='touch'||e.pointerType==='pen';}
  canvas.addEventListener('pointerdown',e=>{
    if(isTouch(e)){
      e.preventDefault();touchMode=true;shooting=false;mouseId=null;
      const {x,y}=point(e),stick={id:e.pointerId,ox:x,oy:y,x,y};
      if(x<f.width/2){if(moveStick)return;moveStick=stick;}
      else {if(aimStick)return;aimStick=stick;}
      canvas.setPointerCapture(e.pointerId);return;
    }
    if(e.button===2){e.preventDefault();activateBall();return;}
    if(e.button!==0)return;touchMode=false;Object.assign(aim,point(e));shooting=true;mouseId=e.pointerId;canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(isTouch(e)){
      const stick=moveStick?.id===e.pointerId?moveStick:aimStick?.id===e.pointerId?aimStick:null;
      if(stick){Object.assign(stick,point(e));if(stick===aimStick)updateAimStick();}return;
    }
    if(!moveStick&&!aimStick){touchMode=false;Object.assign(aim,point(e));}
  });
  function endPointer(e){
    if(moveStick?.id===e.pointerId)moveStick=null;
    if(aimStick?.id===e.pointerId)aimStick=null;
    if(mouseId===e.pointerId){shooting=false;mouseId=null;}
  }
  addEventListener('pointerup',endPointer);canvas.addEventListener('pointercancel',endPointer);canvas.addEventListener('lostpointercapture',endPointer);
  function currentAim(){return touchMode?aimDirection:unit(aim.x-player.x,aim.y-player.y);}
  function spawn(){
    if(enemies.length>=p.enemy.maxCount)return;
    const perimeter=2*(f.width+f.height),s=Math.random()*perimeter,m=p.enemy.spawnMargin;
    let x,y;
    if(s<f.width){x=s;y=-m;}else if(s<f.width+f.height){x=f.width+m;y=s-f.width;}else if(s<2*f.width+f.height){x=2*f.width+f.height-s;y=f.height+m;}else{x=-m;y=perimeter-s;}
    enemies.push({x,y,magnetHits:0,magnetized:false,hp:p.enemy.durability});
  }
  function update(dt){
    const keyboard=unit(Number(keys.has('d'))-Number(keys.has('a')),Number(keys.has('s'))-Number(keys.has('w')));
    const [dx,dy]=moveStick?stickVector(moveStick):keyboard;
    const r=p.player.radius;
    player.x=clamp(player.x+dx*p.player.speed*dt,r,f.width-r);
    player.y=clamp(player.y+dy*p.player.speed*dt,r,f.height-r);
    fireTimer=Math.max(0,fireTimer-dt);
    if((shooting||stickVector(aimStick).some(Boolean))&&fireTimer<=0&&bullets.length<p.bullet.maxCount){
      const [ux,uy]=currentAim();
      if(ux||uy){bullets.push({x:player.x+ux*r,y:player.y+uy*r,vx:ux*p.bullet.speed,vy:uy*p.bullet.speed});fireTimer=p.bullet.intervalSeconds;}
    }
    spawnTimer-=dt;
    if(spawnTimer<=0){spawn();spawnTimer=p.enemy.spawnIntervalSeconds;}
    for(const e of enemies){const [x,y]=unit(player.x-e.x,player.y-e.y),d=Math.min(p.enemy.speed*dt,Math.max(0,Math.hypot(player.x-e.x,player.y-e.y)-p.player.radius-p.enemy.radius));e.x+=x*d;e.y+=y*d;}
    for(let i=bullets.length-1;i>=0;i--){
      const b=bullets[i],nx=b.x+b.vx*dt,ny=b.y+b.vy*dt;
      let best=Infinity,target=null;
      for(const e of enemies){const t=hitTime(b.x,b.y,nx,ny,e,p.enemy.radius+p.bullet.radius);if(t<best){best=t;target=e;}}
      if(target){
        // Already magnetized enemies still block shots (provisional).
        if(!target.magnetized){
          target.magnetHits=Math.min(p.enemy.magnetizeHits,target.magnetHits+1);
          target.magnetized=target.magnetHits>=p.enemy.magnetizeHits;
        }
        bullets.splice(i,1);continue;
      }
      b.x=nx;b.y=ny;
      if(nx<-p.bullet.radius||nx>f.width+p.bullet.radius||ny<-p.bullet.radius||ny>f.height+p.bullet.radius)bullets.splice(i,1);
    }
    player.invincible=Math.max(0,player.invincible-dt);
    updateBall(dt);updateFlying(dt);
    for(const t of trail)t.life-=dt;
    while(trail.length&&(trail[0].life<=0||trail.length>=p.visual.trailMax))trail.shift();
    if(ball.active&&ball.multiplier>=p.visual.trailThreshold)trail.push({x:ball.x,y:ball.y,life:p.visual.trailSeconds});
  }
  function circle(x,y,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();}
  function drawStick(stick,x,y){
    const t=p.touch;const ox=stick?stick.ox:x,oy=stick?stick.oy:y;
    const [dx,dy]=stickVector(stick);
    ctx.save();ctx.globalAlpha=stick?t.activeOpacity:t.guideOpacity;
    ctx.strokeStyle=t.color;ctx.lineWidth=v.lineWidth;ctx.beginPath();ctx.arc(ox,oy,t.stickRadius,0,Math.PI*2);ctx.stroke();
    circle(ox+dx*t.stickRadius,oy+dy*t.stickRadius,t.knobRadius,t.color);ctx.restore();
  }
  function draw(){
    ctx.fillStyle=v.background;ctx.fillRect(0,0,f.width,f.height);
    ctx.strokeStyle=v.grid;ctx.lineWidth=v.lineWidth;ctx.beginPath();
    for(let x=v.gridSpacing;x<f.width;x+=v.gridSpacing){ctx.moveTo(x,0);ctx.lineTo(x,f.height);}
    for(let y=v.gridSpacing;y<f.height;y+=v.gridSpacing){ctx.moveTo(0,y);ctx.lineTo(f.width,y);}ctx.stroke();
    for(const e of enemies){
      circle(e.x,e.y,p.enemy.radius,e.magnetized?v.enemyMagnetized:e.magnetHits>0?v.enemyHit:v.enemy);
      if(e.magnetized){
        ctx.strokeStyle=v.magnetRing;ctx.lineWidth=v.lineWidth;ctx.beginPath();ctx.arc(e.x,e.y,p.enemy.radius+v.magnetRingGap,0,Math.PI*2);ctx.stroke();
      }
      const w=p.enemy.magnetizeHits*(v.magnetPipWidth+v.magnetPipGap)-v.magnetPipGap;
      for(let i=0;i<p.enemy.magnetizeHits;i++){
        ctx.fillStyle=i<e.magnetHits?v.enemyMagnetized:v.magnetEmpty;
        ctx.fillRect(e.x-w/2+i*(v.magnetPipWidth+v.magnetPipGap),e.y-p.enemy.radius-v.magnetPipOffset,v.magnetPipWidth,v.magnetPipHeight);
      }
    }
    for(const t of trail){ctx.save();ctx.globalAlpha=t.life/v.trailSeconds*0.65;circle(t.x,t.y,p.ball.radius,v.ballActive);ctx.restore();}
    for(const a of flying){ctx.save();ctx.globalAlpha=Math.min(1,a.life/p.chain.flightSeconds+0.2);circle(a.x,a.y,p.enemy.radius,a.magnetized?v.enemyMagnetized:v.enemy);ctx.restore();}
    circle(ball.x,ball.y,p.ball.radius,ball.active?v.ballActive:v.ballIdle);
    ctx.strokeStyle=v.ballOutline;ctx.lineWidth=v.lineWidth;ctx.beginPath();ctx.arc(ball.x,ball.y,p.ball.radius,0,Math.PI*2);ctx.stroke();
    activateButton.textContent=ball.active?'鉄球：起動中':'鉄球起動';
    for(const b of bullets)circle(b.x,b.y,p.bullet.radius,v.bullet);
    circle(player.x,player.y,p.player.radius,player.invincible>0?v.playerHit:v.player);
    status.textContent='HP '+player.hp+'/'+p.player.hp+' ｜ 巻き込み '+ball.combo+' ｜ '+ball.multiplier.toFixed(2)+'倍 ｜ 火力 '+ball.power.toFixed(1);
    const [ux,uy]=currentAim();ctx.strokeStyle=v.player;ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(player.x+ux*v.aimLength,player.y+uy*v.aimLength);ctx.stroke();
    if(touchMode){const i=p.touch.guideInset;drawStick(moveStick,i,f.height-i);drawStick(aimStick,f.width-i,f.height-i);}
  }
  function frame(now){const dt=clamp((now-last)/1000,0,f.maxDeltaSeconds);last=now;update(dt);draw();requestAnimationFrame(frame);}
  // Read-only snapshot and pure collision function for automated verification.
  window.stage2Debug={snapshot:()=>({player:{...player},enemies:enemies.map(e=>({...e})),bullets:bullets.map(b=>({...b})),magnetizedCount:enemies.filter(e=>e.magnetized).length,ball:{...ball},ballTarget:ballTarget?{...ballTarget}:null,flying:flying.map(a=>({x:a.x,y:a.y,vx:a.vx,vy:a.vy,life:a.life,damage:a.damage})),trail:trail.length}),hitTime};
  window.stage3Debug=window.stage2Debug;
  window.stage4Debug=window.stage2Debug;
  status.textContent='動作中';requestAnimationFrame(frame);
} catch(e){status.textContent=`起動できません：${e.message}（HTTPサーバーから開いてください）`;console.error(e);}

