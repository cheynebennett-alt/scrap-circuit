const TAU=Math.PI*2;
const hackPink='#ff77dc';
const reactionLife={
  slash:.25,tentacle:.53,swipe:.24,tracer:.18,ascend:.72,blast:.55,
  triage:.7,frostTrap:.58,summon:.85,
  transfuse:.57,golem:.85,frenzy:.66,wither:.6,virusJump:.62,multishot:.18,
  evoPulse:.46,arc:.32,spring:.36,scrap:.48,medic:.6,ricochet:.22,penetration:.19,dash:.5,frost:.34,
  cinder:.44,howl:.62,steam:.58,block:.34,shatter:.45,overcharge:.56,
  plague:.72,smash:.47,sprint:.38,rend:.33,miasma:.75,entry:1.1,
  signature:.62,chain:.98,mech:1.18,wreck:.85,claw:.23,
  packShot:.26,packCast:.56,mastery:.69
};
// Keep area effects on the visible side of cover. Use the same occlusion
// mask for the Witch aura, Brute shockwave and Plague Bomber detonation.
const auraRays=Array.from({length:64},(_,i)=>[Math.cos(i*TAU/64),Math.sin(i*TAU/64)]);
function fieldMask(u,r,f){
  const path=new Path2D();
  for(const [dx,dy] of auraRays){
    let d=0;
    while(d<r&&!f.blocked(u.x+dx*d,u.y+dy*d))d+=5;
    d=Math.min(d,r);
    path.lineTo(dx*d,dy*d);
  }
  path.closePath();
  return path;
}
function witchField(u,b,cache,r=u.aura){
  const last=cache.get(u);
  if(last&&last.r===r&&last.breaches===b.breaches&&Math.abs(last.x-u.x)+Math.abs(last.y-u.y)<4)return last;
  const field={x:u.x,y:u.y,path:fieldMask(u,r,b.f),r,breaches:b.breaches};
  cache.set(u,field);return field;
}
// Rotate a south-facing gate towards the floor, also on rotated maps.
function gateFacing(p,f){
  const sides=[p.y,f.W-p.x,f.H-p.y,p.x];
  return sides.indexOf(Math.min(...sides))*TAU/4;
}
// A bolt retains its silhouette for its whole lifetime, even at a slow frame rate.
function arcBolt(length){
  const path=new Path2D(),w=Math.min(14,length*.19),n=4+Math.min(5,Math.floor(length/25));
  path.moveTo(0,0);
  for(let i=1;i<n;i++){
    const x=length*(i+(Math.random()-.5)*.65)/n,y=(i%2?1:-1)*w*(.3+Math.random()*.7);
    path.lineTo(x,y);
    if(i===2||i===5){
      path.lineTo(x+w*.8,y*1.9);path.lineTo(x+w*1.6,y*1.7);
      path.moveTo(x,y);
    }
  }
  path.lineTo(length,0);
  return path;
}
const guardHex=new Path2D('M-20 -11L0 -21L20 -11V10L0 21L-20 10Z');
const salvageCase=new Path2D('M-25 -12L-16 -21H16L25 -12V13L18 20H-18L-25 13Z');
const salvageHelm=new Path2D('M-11 -5L-7 -9H7L11 -5V5H7L4 9H-4L-7 5H-11ZM-7 -3L-4 2H4L7 -3L0 -1Z');
const salvageStar=new Path2D('M0 -10L3 -3L10 -3L5 2L6 9L0 5L-6 9L-5 2L-10 -3L-3 -3Z');
// Reuse artwork, never the position or state of a drop. These six small
// tiles are shared by every pickup for the entire run.
const pickupTiles=[];
function pickupTile(frame){
  if(pickupTiles[frame])return pickupTiles[frame];
  const tile=document.createElement('canvas'),pool=frame<4;
  tile.width=tile.height=112;
  const g=tile.getContext('2d');
  g.translate(56,56);g.scale(2,2);
  const glow=g.createRadialGradient(0,0,1,0,0,28),color=pool?GREEN:GOLD;
  glow.addColorStop(0,color+'c0');glow.addColorStop(1,color+'00');
  g.fillStyle=glow;g.fillRect(-28,-28,56,56);
  if(pool){
    const dot=(x,y,r,c)=>{
      g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();
    };
    for(let k=0;k<6;k++){
      const a=k*TAU/6;
      dot(Math.sin(a)*9,Math.cos(a)*8,7+Math.cos(k+frame*TAU/4)*1.7,'#93e12787');
    }
    dot(0,0,7,'#48642e');dot(0,0,6,'#d6f65f');dot(-1,-1,2,'#ffffff');
  }else if(frame===4)drawActor.pack(g,{},0,0);
  else{
    g.lineJoin='round';g.lineWidth=4;g.strokeStyle='#882f0c';g.stroke(salvageStar);
    g.fillStyle='#fff5ae';g.fill(salvageStar);
  }
  return pickupTiles[frame]=tile;
}
function drawGoldPack(g,p){
  if(!p.weapon){
    g.save();g.scale(1.42,1.42);g.fillStyle='#ffe778';g.fill(salvageStar);g.restore();
    return;
  }
  drawActor.pack(g,p,0,1);
  if(p.kits?.length>1){
    g.save();g.font='bold 15px sans-serif';g.textAlign='center';g.textBaseline='middle';
    const count='×'+p.kits.length,w=g.measureText(count).width+7;
    g.fillStyle='#402808';g.fillRect(16-w/2,4,w,18);
    g.fillStyle='#fff1af';g.fillText(count,16,13);g.restore();
  }
}
// Stagger the pull from the actual pickup coordinates. Draw the curved
// wakes in one batch. Large collections still only use one effect slot.
function pullPacks(g,e,age,reduce){
  const count=e.packs.length,busy=count>36;
  const tile=pickupTile(busy||reduce?5:4);
  const span=reduce?32:busy?Math.max(17,36*Math.sqrt(64/Math.max(64,count))):56;
  g.beginPath();
  for(let i=0;i<count;i++){
    const p=e.packs[i],dx=p.x-e.x,dy=p.y-e.y;
    const tick=reduce?0:clamp((age-(i*7%11)*.019)/.63,0,1);
    if(tick>=1)continue;
    const k=tick*tick,arc=.6*k*(1-k);
    const x=dx*(1-k)-dy*arc,y=dy*(1-k)+dx*arc;
    const size=span*(1-.58*k);
    if(p.mechPack){
      // Match the actual weapon glyph and the share, rather than the
      // original boss level. Keep the batched wakes in the current path.
      const scale=size/46;
      g.save();g.translate(x,y);g.scale(scale,scale);
      g.fillStyle='#281e09';g.fill(salvageCase);
      g.strokeStyle='#ffd85b';g.lineWidth=3.5;g.stroke(salvageCase);
      drawGoldPack(g,p);
      if(!busy&&tick<.64){
        const text=p.rank+'★';
        g.font='bold 17px sans-serif';g.textAlign='center';
        g.textBaseline='middle';g.fillStyle='#171406';
        const w=g.measureText(text).width/2+5;
        g.fillRect(-w,-41,2*w,21);g.fillStyle='#ffea86';g.fillText(text,0,-30);
      }
      g.restore();
    }else g.drawImage(tile,x-size/2,y-size/2,size,size);
    if(tick<=0)continue;
    const tail=Math.max(0,tick-(busy?.09:.16))**2,bend=.6*tail*(1-tail);
    g.moveTo(dx*(1-tail)-dy*bend,dy*(1-tail)+dx*bend);
    const q=(tail+k)/2,w=.6*(q-tail*k);
    g.quadraticCurveTo(dx*(1-q)-dy*w,dy*(1-q)+dx*w,x,y);
  }
  g.lineWidth=busy?2:8;g.strokeStyle=count>140?'#ffbb4c36':busy?'#ffbb4c86':'#f478244b';g.stroke();
  if(!busy){g.lineWidth=2.8;g.strokeStyle='#ffe991d9';g.stroke()}
}
const spawnShield=new Path2D('M0 -11L10 -8V0Q10 7 0 12Q-10 7 -10 0V-8Z');
// Prefer the lower right edge of the ring. At a busy entry choose an
// unobstructed side, keeping the last choice until the group shifts.
const shieldSpots=[[.82,.57],[-.82,.57],[1.05,.14],[-1.05,.14],[0,1.08]];
function shieldSpot(u,r,units,placed,prev){
  let lowest=Infinity,best;
  for(const slot of shieldSpots){
    const x=u.x+slot[0]*r,y=u.y+slot[1]*r;
    let cost=slot===prev?-7:0;
    for(const v of units){
      const dx=Math.abs(x-v.x),dy=y-v.y;
      if(v===u||dx>47||Math.abs(dy)>64)continue;
      const scale=fieldBodyScale(v);
      cost+=Math.max(0,14*scale+10-Math.hypot(dx,dy));
      if(v.star&&dx<31)cost+=Math.max(0,18-Math.abs(dy-fieldRankY(v)));
    }
    for(const p of placed)cost+=Math.max(0,22-Math.hypot(x-p.x,y-p.y));
    if(cost<lowest){lowest=cost;best={slot,x,y}}
    if(cost<=0&&(!prev||slot===prev))break;
  }
  return best;
}
const flank=new Path2D('M-22 6L-28 -2L-24 -10M-17 5L-22 -2L-18 -9');
const iceMark=new Path2D('M0 -8V8M-7 -4L7 4M-7 4L7 -4');
const weakenMark=new Path2D('M-7 -7L0 -2L7 -7M-7 1L0 6L7 1');
const blades=new Path2D('M-14 -14Q-1 -8 14 14Q-3 -2 -14 -7Z');
const swipeMark=new Path2D('M-14 9Q-4 -7 16 -9Q-2 -3 -8 8Z');
const iceShard=new Path2D('M0 -3L11 -5L24 0L9 4L-3 2Z');
const upgradeMarks={
  blood:new Path2D('M0 -9Q14 7 0 8Q-14 7 0 -9'),
  unholy:new Path2D('M-8 5L-6 -7L0 0L6 -7L8 5L0 8Z'),
  frost:new Path2D('M-5 0L0 -10L5 0L0 8Z'),
  merc:new Path2D('M-9 -1L0 -7L9 -1L9 5L0 0L-9 5Z')
};
// Small, reusable silhouettes on the edge of an impact ring. Merc effects
// use straight, engineered shapes and their infected forms have curved tips.
const signatureMarks={
  rifle:[new Path2D('M-5 -6L0 0L-5 6M2 -6L7 0L2 6'),new Path2D('M-7 -7Q-2 -2 6 -3L-4 1M-4 1Q-1 5 7 4L-5 8')],
  heavy:[new Path2D('M-6 -7L4 -6L8 0L4 6L-6 7Z'),new Path2D('M-9 0L-3 -4L-4 2L6 -3L4 1L9 0')],
  scout:[new Path2D('M-6 -7H4V-3M-6 7H4V3'),new Path2D('M-7 -7Q4 -5 8 4M-8 -1Q2 1 4 8')],
  grenadier:[new Path2D('M-6 0L3 -4L7 0L3 4Z'),new Path2D('M-3 -4a4 4 0 1 1 0 8a4 4 0 1 1 0 -8M5 -5h1M4 6h1')],
  medic:[new Path2D('M-6 0H6M0 -6V6'),new Path2D('M-8 0Q0 -10 8 0Q0 10 -8 0ZM0 -1V1')],
  sniper:[new Path2D('M-11 0H8M0 -5V5'),new Path2D('M-9 3L1 -5L-1 3L9 -3')],
  flame:[new Path2D('M-7 -5Q3 -7 8 0Q1 -2 2 5Q-6 6 -7 -5Z'),new Path2D('M-9 4Q-1 -12 6 -2Q9 5 0 4')]
};
const rankChevron=new Path2D('M-8 2L0 -2L8 2');
// Above 10 stars the body has reached the field display limit. Paired
// crescents widen with the remaining growth and split at each power of ten.
// Use a fixed stroke budget irrespective of how many stars a unit inherits.
function veteranRim(g,u){
  const growth=Math.log10(u.scale/2);
  const r=fieldBodyScale(u)*(20+6*growth/(1+growth));
  const n=Math.min(4,Math.floor(Math.log10(u.star)));
  const span=1.28/n;
  g.beginPath();
  for(const side of [0,Math.PI])for(let i=0;i<n;i++){
    const a=side-.64+i*span+.06;
    g.moveTo(u.x+r*Math.cos(a),u.y+r*Math.sin(a));
    g.arc(u.x,u.y,r,a,a+span-.12);
  }
  g.lineWidth=6;g.strokeStyle='#071317ce';g.stroke();
  g.lineWidth=3;g.strokeStyle=u.team==='merc'?'#ffbd5d':'#c3ff41';g.stroke();
}
const chainBolt=new Path2D('M-1 -9H6L1 -2H6L-4 10L-1 2H-6Z');
class View{
  constructor(canvas,b){
    this.cv=canvas;this.ctx=canvas.getContext('2d');this.b=b;
    this.terrain=new Terrain(b.f.map,b.info[3],b.seed);this.zoom=1;this.dx=this.dy=0;
    this.milestones=new WeakMap();
    this.fx=[];this.auras=new WeakMap();this.badges=new WeakMap();this.hit=0;this.clock=0;this.resize();
  }
  resize(){
    const c=this.cv,f=this.b.f;
    this.dpr=Math.min(devicePixelRatio||1,2.5);
    this.w=c.clientWidth;this.h=c.clientHeight;
    c.width=Math.round(this.w*this.dpr);c.height=Math.round(this.h*this.dpr);
    this.fit=Math.max(.01,Math.min(this.w/f.W,(this.h-25)/f.H));this.place();
  }
  place(){
    this.s=this.fit*this.zoom;
    const l=this.b.f.W*this.s,h=this.b.f.H*this.s,clip=(v,r)=>clamp(v,-Math.max(0,r),Math.max(0,r));
    this.dx=clip(this.dx,(l-this.w)/2);this.dy=clip(this.dy,(h-this.h+25)/2);
    this.ox=(this.w-l)/2+this.dx;this.oy=(this.h+25-h)/2+this.dy;
  }
  scaleAt(z,x,y){
    const k=clamp(z,1,3)/this.zoom;
    this.dx=(x-this.w*.5)*(1-k)+this.dx*k;
    this.dy=(y-(this.h+25)*.5)*(1-k)+this.dy*k;
    this.zoom=clamp(z,1,3);this.place();
  }
  world(x,y){return {x:(x-this.ox)/this.s,y:(y-this.oy)/this.s}}
  push(e){
    const shot=e.tx!==undefined;
    // Project the trail from the barrel rather than across the shooter's
    // face. The short tracer is only a cue for an instantaneous hit.
    if(e.from!=null&&e.key!=='slash'&&e.key!=='tentacle'){
      if(e.key==='hit')e={...e,key:'swipe'};
      else if(shot&&!e.boss){
        const k=e.key,dx=e.tx-e.x,dy=e.ty-e.y,len=Math.hypot(dx,dy)||1;
        const s=fieldBodyScale({kind:k,scale:e.scale})*Math.min(1,len/58);
        const forward=(k==='heavy'?30:k==='sniper'?36:23)*s/len;
        const side=(dx<0?-8:8)*s/len;
        e={...e,key:'tracer',gun:k,x:e.x+dx*forward-dy*side,y:e.y+dy*forward+dx*side};
      }
      // Collapse sub-frame volleys on a single lane. Keep progress on a
      // live tracer so even continuous fire reaches the point of impact.
      for(let i=this.fx.length-1;i>=0;i--){
        const old=this.fx[i];
        if(old.key===e.key&&old.from===e.from&&old.max-old.life<.076&&
          Math.abs((old.tx??old.x)-(e.tx??e.x))+Math.abs((old.ty??old.y)-(e.ty??e.y))<12)return;
      }
    }
    if(e.key==='grenade'||e.key==='trap'||e.key==='ignite'||e.key==='hex')return; // State is drawn directly.
    // Merge successive hits into a single pulse instead of hiding the field.
    if(e.key==='transfuse'&&this.fx.some(v=>v.key==='transfuse'&&v.life>.31))return;
    // Conversions on a single gas pulse can share a frame. Keep only the
    // latest count so the horde isn't covered in overlapping numbers.
    if(e.key==='chain'){
      if(e.n<3)return;
      this.fx=this.fx.filter(old=>old.key!=='chain');
    }
    // Several kills in one blast share a single, readable star total.
    if(e.key==='promote'&&e.earned){
      for(let i=this.fx.length-1;i>=0;i--){
        const old=this.fx[i];
        if(old.key!=='promote'||old.unitId!==e.unitId||!old.earned||old.max-old.life>.24)continue;
        const earned=old.earned+e.earned;
        e={...e,earned,msg:'KILLS +'+earned+'★'};
        this.fx.splice(i,1);break;
      }
    }
    if(e.key==='pickup'&&e.r===15){
      // The item label and promotion arrive on the same tick. The slot
      // beside the star shows the promotion, so keep the item name here.
      const prior=this.fx[this.fx.length-1];
      if(prior?.key==='promote'&&!prior.earned&&prior.x===e.x&&prior.y===e.y)this.fx.pop();
    }
    if(e.key==='packShot'||e.key==='packCast'||e.key==='mastery'){
      // An overclocked weapon can fire several times in one render frame.
      // Merge only its visual trail, never its damage or cooldown.
      for(let i=this.fx.length-1;i>=0;i--){
        const old=this.fx[i];
        if(old.key===e.key&&old.id===e.id&&Math.abs(old.x-e.x)<9&&Math.abs(old.y-e.y)<9){
          if(e.id==='scatter'&&Math.hypot(old.tx-e.tx,old.ty-e.ty)>14)continue;
          this.fx.splice(i,1);break;
        }
      }
    }
    if(e.key==='mech'||e.key==='wreck'||e.key==='breach'||e.key==='golem'||e.key==='wave'||e.key==='blast')this.hit=.23;
    e.life=e.max=reactionLife[e.key]||(e.msg?1:e.key==='flame'?.29:shot?.14:e.key==='gas'?.72:.45);
    if(e.key==='tentacle')e.life=e.max=e.duration+.16;
    if(reactionLife[e.key]){
      const dx=shot?e.tx-e.x:0,dy=shot?e.ty-e.y:0;
      e.length=Math.hypot(dx,dy);e.direction=shot?Math.atan2(dy,dx):e.angle||0;
      e.floor=['blast','packCast','mastery','mech','wreck','smash','plague','miasma','sprint','entry','signature','frostTrap','triage','summon','transfuse','golem','frenzy'].includes(e.key);
      if(e.key==='signature'){
        // Keep big, multi-target casts compact and clip from the impact,
        // not the caster. Build one occlusion path for the whole effect.
        e.radius=clamp(e.r||40,31,64);
        e.impact=fieldMask({x:e.tx??e.x,y:e.ty??e.y},e.radius+10,this.b.f);
      }
      if(['blast','smash','plague','evoPulse','frostTrap','triage','transfuse','golem','howl'].includes(e.key))e.mask=fieldMask(e,e.r+3,this.b.f);
      if(e.key==='arc'||(e.key==='packShot'&&e.id==='tesla'))e.bolt=arcBolt(e.length);
    }else if(!shot&&!e.msg){
      e.color=e.hacked?hackPink:e.key==='snare'?ICE:['death','breach','hit','wave','radio'].includes(e.key)?GOLD:GREEN;
      e.dots=Array.from({length:e.key==='gas'?36:10},()=>[Math.random()*TAU,20+Math.random()*(e.r||50),2+Math.random()*4]);
    }
    this.fx.push(e);
    if(this.fx.length>140){
      // A burst of shots must not cut off an incoming mech's collection.
      const first=this.fx.findIndex(v=>v.key!=='mech'&&v.key!=='wreck');
      this.fx.splice(Math.max(0,first),1);
    }
  }
  draw(dt,aim,target,reduce){
    const g=this.ctx,b=this.b,scale=this.dpr*this.s,f=b.f;
    this.clock+=dt;this.hit=Math.max(0,this.hit-dt);const t=reduce?0:this.clock;
    const shake=reduce?0:this.hit*9;
    g.resetTransform();g.clearRect(0,0,this.cv.width,this.cv.height);
    const ox=this.dpr*(this.ox+shake*Math.sin(t*71)),oy=this.dpr*(this.oy+shake*Math.cos(t*87));
    g.setTransform(scale,0,0,scale,ox,oy);
    g.lineCap='round';g.lineJoin='round';
    const disk=(p,r,fill,stroke,w=2)=>{
      g.beginPath();g.arc(p.x,p.y,r,0,TAU);
      if(fill){g.fillStyle=fill;g.fill()}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
    };
    const line=(x,y,x1,y1,c,w)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=c;g.lineWidth=w;g.stroke()};
    const stroke=(path,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.stroke(path)};
    const glow=(p,r,c)=>{
      const gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      gr.addColorStop(0,c+'a0');gr.addColorStop(1,c+'00');disk(p,r,gr);
    };
    const label=(p,s,c,size=20)=>{
      g.font=size+'px Bar, sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.lineWidth=6;g.strokeStyle='#071213';g.strokeText(s,p.x,p.y);g.fillStyle=c;g.fillText(s,p.x,p.y);
    };
    const ring=(p,r,c)=>{
      disk(p,r,c+'24',c,2);g.save();g.setLineDash([6,9]);g.lineDashOffset=-t*16;disk(p,r-6,null,c,2);g.restore();
      for(let i=0;i<4;i++){
        let a=i*TAU/4, x=Math.cos(a),y=Math.sin(a);
        line(p.x+x*(r-12),p.y+y*(r-12),p.x+x*(r+5),p.y+y*(r+5),c,4);
      }
    };
    // Paint in local space along the origin-to-target axis. Motion reduction
    // preserves the gameplay cues as briefly held shapes with a soft fade.
    const reaction=(e,age)=>{
      const a=reduce?.35:age,l=e.length,r=e.r||44,cx={x:0,y:0},end={x:l,y:0};
      const width=clamp(e.amp||1,1,2.4);
      g.save();g.translate(e.x,e.y);
      if(e.mask)g.clip(e.mask);
      g.rotate(e.direction);
      switch(e.key){
        case 'slash':{
          const d=Math.max(22,l+3),theta=-.88+2.14*Math.sqrt(a);
          const edge=new Path2D();
          edge.arc(0,0,d,-1.02,theta);edge.arc(0,0,d-8,theta,-1.02,true);edge.closePath();
          const glint=g.createLinearGradient(0,-d,0,d);
          glint.addColorStop(0,'#7898a400');glint.addColorStop(.61,'#cffcff99');glint.addColorStop(1,'#ffffff25');
          g.fillStyle=glint;g.fill(edge);
          g.beginPath();g.arc(0,0,d,theta-1,theta);g.strokeStyle='#ecfbff';g.lineWidth=2.2;g.stroke();
          line(Math.cos(theta)*11,Math.sin(theta)*11,d*Math.cos(theta),d*Math.sin(theta),'#fff7dd',2.4);
          for(let j=0;j<5;j++){
            const h=j*.58-1.14,q=a*(20+(j%2)*15);
            line(l+q*Math.cos(h),q*Math.sin(h),l+(q+5)*Math.cos(h),(q+5)*Math.sin(h),j%2?'#ffb470':'#fff4c9',1.7);
          }
          break;
        }
        case 'tentacle':{
          // Follow both bodies during the pull. Retract when the link ends.
          const victim=b.units.find(m=>m.id===e.to),source=b.units.find(m=>m.id===e.from);
          const dx=(source?.x??e.x)-e.x,dy=(source?.y??e.y)-e.y,
            vx=(victim?.x??e.endX)-e.x-dx,vy=(victim?.y??e.endY)-e.y-dy;
          g.rotate(-e.direction);g.translate(dx,dy);g.rotate(Math.atan2(vy,vx));
          const d=Math.hypot(vx,vy)*Math.min(1,(1-a)*e.max/.16);
          if(d<4)break;
          const bend=Math.min(d*.11,13),at=n=>bend*Math.sin(n*Math.PI)*Math.cos(n*5-a*7);
          for(const [color,w,offset] of [['#230f18',12,1],['#853235',10,0],['#ce6551',6,-1],['#ffc698',1.6,-2.5]]){
            let x=0,y=offset;
            for(let j=1;j<=15;j++){
              const n=j/15,h=1-.62*n,Y=at(n)+offset*h;
              line(x,y,n*d,Y,color,w*h);x=n*d;y=Y;
            }
          }
          for(let j=2;j<13;j+=2){
            const n=j/15;
            disk({x:n*d,y:at(n)+2.1},1.75-n*.65,'#f9c486','#49211c',.8);
          }
          for(const sign of [-1,1]){
            g.beginPath();g.moveTo(d-5,0);g.quadraticCurveTo(d-1,sign*11,d+6,sign*4);
            g.quadraticCurveTo(d,sign*7,d-2,0);g.fillStyle='#ead8bf';g.fill();
            g.strokeStyle='#461e19';g.lineWidth=.8;g.stroke();
          }
          break;
        }
        case 'ascend':{
          const d=r*(1-.42*(1-a)**3),c=e.color;
          g.rotate((e.school==='merc'?0:a*.9)+TAU/4);
          for(let i=0;i<4;i++){
            g.rotate(TAU/4);
            g.beginPath();g.arc(0,0,d,-.48,.48);
            g.strokeStyle=c;g.lineWidth=3;g.stroke();
            g.save();g.translate(d,0);g.rotate(TAU/4);
            const mark=upgradeMarks[e.school];
            stroke(mark,'#071218',4);g.fillStyle=c;g.fill(mark);
            line(-2,-2,0,-4,'#fffbe7',2);g.restore();
          }
          break;
        }
        case 'swipe':{
          g.rotate(e.from%2?.75:-.75);
          const p=1-(1-a)**4;
          g.translate((p-.7)*17,0);g.scale(.35+p*.65,1-.4*a);
          for(let j=-1;j<=1;j++){
            g.save();g.translate(-Math.abs(j)*4,j*7);
            stroke(swipeMark,'#221527',3.5);
            g.fillStyle=j?'#ff6c56':'#fff19a';g.fill(swipeMark);g.restore();
          }
          break;
        }
        case 'tracer':{
          const rail=e.gun==='sniper',c=rail?ICE:e.gun==='heavy'?GOLD:'#83ffcf';
          const head=reduce?l:l*Math.min(1,.5+2.4*a),tail=reduce?0:l*Math.max(0,(a-.18)*1.1);
          line(0,0,l,0,c+'55',rail?9:6);
          line(tail,0,head,0,c,rail?5:3.5);
          line(Math.max(tail,head-42),0,head,0,'#ffffee',rail?3:2);
          if(rail)for(const s of [-1,1]){
            const x=Math.max(tail,head-25);
            line(x,6*s,head,0,'#ddfcff',2);
          }
          disk({x:head,y:0},rail?4.6:3.2,'#fffbd7',c,1.7);
          if(head>=l&&this.fx.length<58){
            const d=1-(1-a)**2;
            g.translate(l,0);g.rotate(a*.47);
            for(let i=0;i<5;i++){
              g.rotate(TAU/5);
              const j=(i%2?9:16)*d;
              line(j,0,j+10*(1-a),0,i%2?c:'#fffed5',2.6);
            }
          }
          break;
        }
        case 'golem':
        case 'transfuse':
        case 'triage':{
          const d=r*(1-(1-a)**3);
          const red=e.key!=='triage';
          disk(cx,r,red?'#ed11400e':'#44ffb61c',red?'#ff617380':'#70ffce99',1.7);
          disk(cx,d,null,red?'#ff6675':'#98ffdb',3);
          if(red){
            // Six blood vessels diverge from the guardian's heart. Their
            // bright pulse travels with the shock front and stays in sight.
            g.save();
            for(let i=0;i<6;i++){
              g.rotate(TAU/6);
              const y=(i%2?1:-1)*d*.12;
              g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(d*.27,y,d*.47,0);
              g.quadraticCurveTo(d*.77,-y,d,0);
              g.strokeStyle='#8d1631af';g.lineWidth=6;g.stroke();
              g.strokeStyle='#ff8a95';g.lineWidth=2;g.stroke();
              disk({x:d,y:0},4,'#fff1de','#ff305a',2);
            }
            g.restore();
          }
          for(let i=0;i<6;i++){
            const x=.72*r*Math.cos(i*TAU/6),y=.72*r*Math.sin(i*TAU/6)+9-20*a;
            disk({x,y},9,red?'#891733':'#0a5045',red?'#ff929c':'#44ffb6',1.5);
            line(x-5,y,x+5,y,'#edffff',3.5);line(x,y-5,x,y+5,'#edffff',3.5);
          }
          break;
        }
        case 'wither':
          disk(cx,48-18*a,null,'#abff34',4);
          for(let i=0;i<5;i++){
            g.rotate(TAU/5);
            const x=48-18*a;
            line(x,0,x+12*(1-a),6,'#e5ff99',3);
            disk({x:x+12*(1-a),y:6},5,'#bfed25','#36114d',2.3);
          }
          break;
        case 'virusJump':{
          const f=reduce?1:Math.min(1,a*1.45);
          line(0,0,l,0,'#53175bb5',9);
          // Twisted strands cross at both host positions, with a moving
          // nucleus travelling from the fallen host to the next victim.
          for(let i=-1;i<=1;i+=2){
            const h=i*Math.min(20,l*.22)*(1+Math.sin(a*TAU)*.32);
            g.beginPath();g.moveTo(0,0);g.bezierCurveTo(l*.21,h,l*.28,-h,l*.5,0);
            g.bezierCurveTo(l*.71,h,l*.78,-h,l,0);
            g.strokeStyle=i<0?'#c1f931':'#ce75ff';g.lineWidth=3;g.stroke();
          }
          disk({x:l*f,y:0},7,'#c6ff39','#48104b',2);
          disk({x:l*f-1,y:-1},3,'#fffed4');
          break;
        }
        case 'multishot':
          line(0,0,l,0,'#ff535977',6*width);
          line(a*l,0,Math.min(l,(a+.38)*l),0,'#ffdfaa',3*width);
          disk({x:Math.min(l,(a+.38)*l),y:0},4*width,'#fff','#ff8242',2);
          break;
        case 'frostTrap':{
          const d=r*(reduce?1:Math.min(1,.25+2*a));
          disk(cx,d,'#3bc9ff44','#98fdff',3);
          for(let i=0;i<12;i++){
            g.rotate(TAU/12);
            const h=d*(i%2?.57:.85);
            line(h*.26,0,h,0,'#35b7ff',6);
            line(h*.4,0,h,0,'#eaffff',2.6);
            for(const s of [-1,1])line(h*.61,0,h*.85,s*h*.23,'#b6ffff',3);
            g.save();g.translate(h*.8,0);g.scale(Math.min(1.2,h/55),1-.55*a);
            stroke(iceShard,'#24649c',3);g.fillStyle='#6addff';g.fill(iceShard);
            line(1,0,19,0,'#f2ffff',2.7);g.restore();
          }
          break;
        }
        case 'summon':{
          const d=r*(.68+.32*a);
          disk(cx,d,'#5725977a','#dfacff',2.5);
          g.rotate(a*1.5);
          for(let i=0;i<3;i++){
            g.rotate(TAU/3);
            line(0,d,-.866*d,-.5*d,'#cafc6c',2.7);
            disk({x:0,y:d},3.5,'#feffff','#a83fff',1.5);
          }
          break;
        }
        case 'evoPulse':{
          const radius=r*(reduce?1:.2+.8*Math.sin(a*Math.PI*.5));
          disk(cx,radius,e.color+'18',e.color,2.5);
          g.rotate(a*.75);
          for(let i=0;i<6;i++){
            g.rotate(TAU/6);
            g.beginPath();g.arc(0,0,radius*.85,0,.62);
            g.strokeStyle=e.color+'cd';g.lineWidth=3.5;g.stroke();
            disk({x:radius*.85,y:0},3,'#edffff',e.color,2);
          }
          break;
        }
        case 'packShot':{
          const c=e.color||GOLD,start=Math.min(22,l*.42);
          const lead=reduce?l:start+(l-start)*Math.min(1,.36+a*3);
          const spark=(radius,n)=>{
            g.translate(l,0);
            for(let i=0;i<n;i++){
              g.rotate(TAU/n);
              const d=radius*(.34+a*.75);
              line(d,0,d+(1-a)*11,0,c,3.5);
            }
          };
          if(e.id==='scatter'){
            for(let i=-2;i<=2;i++){
              const spread=i*Math.min(11,l*.09);
              line(start,0,lead,spread,c+'88',3);
              line(lead-(lead-start)*.23,.77*spread,lead,spread,'#fff5cf',3);
              disk({x:lead,y:spread},3.8,c);
            }
          }else if(e.id==='tesla'){
            stroke(e.bolt,'#100e38bb',12);stroke(e.bolt,c,7);stroke(e.bolt,'#fffaff',2.5);
            spark(24,6);
          }else if(e.id==='mortar'){
            const lift=Math.min(59,l*.28);
            g.beginPath();g.moveTo(start,0);g.quadraticCurveTo((start+l)/2,-lift*2,l,0);
            g.setLineDash([8,9]);g.strokeStyle=c;g.lineWidth=3;g.stroke();g.setLineDash([]);
            const k=reduce?1:Math.min(1,a*3);
            disk({x:start+(l-start)*k,y:-4*k*(1-k)*lift},7,'#281019',c,3);
            if(k>=1){
              disk(end,8+35*a,c+'33',c,3);
              disk(end,Math.max(1,18*(1-a)),'#fff7b7');spark(34,8);
            }
          }else if(e.id==='cryo'){
            line(start,0,lead,0,c+'96',9);line(start,0,lead,0,'#edffff',3);
            g.translate(l,0);g.rotate(-e.direction);
            for(let i=0;i<6;i++){
              g.rotate(TAU/6);g.save();g.translate(13+a*13,0);
              g.beginPath();g.moveTo(-8,0);g.lineTo(7,-5);g.lineTo(13,0);g.lineTo(5,4);g.closePath();
              g.fillStyle=c;g.fill();line(0,0,10,0,'#edffff',2);g.restore();
            }
          }else if(e.id==='laser'){
            line(start,0,l,0,c+'66',15);line(start,0,l,0,c,7);line(start,0,l,0,'#fff',2.7);
            for(const s of [-1,1])line(l,0,l+7*s,18*s,c,5);
            disk(end,6,'#fff7de');
          }else{
            for(const s of [-1,1])line(start,5*s,lead,5*s,c,2.8);
            line(start,0,lead,0,'#f8fdff',3.5);
            for(let i=0;i<2;i++){
              const x=lead-13*i;
              if(x>start){line(x-6,-10,x,0,c,4);line(x-6,10,x,0,c,4)}
            }
            spark(19,4);
          }
          break;
        }
        case 'packCast':{
          const c=e.color||ICE,rad=reduce?38:30+15*(1-(1-a)**3);
          if(l>10){
            const k=e.id==='siphon'?1-a:a;
            line(0,0,l,0,c+'80',7);
            for(let i=0;i<3;i++)disk({x:((k+i/3)%1)*l,y:0},4,'#fff',c,2.5);
          }
          g.translate(l,0);g.rotate(-e.direction);
          disk(cx,rad,c+'21',c,2);
          if(e.id==='barrier'){
            g.scale(rad/20,rad/20);
            stroke(guardHex,'#0a1725',5);stroke(guardHex,c,2.9);
          }else if(e.id==='repair'){
            for(const s of [-1,1]){
              const x=s*rad*.86,y=-a*15;
              line(x-8,y,x+8,y,'#112c23',9);line(x,y-8,x,y+8,'#112c23',9);
              line(x-8,y,x+8,y,c,5);line(x,y-8,x,y+8,c,5);
            }
          }else if(e.id==='haste'){
            g.rotate(e.direction);
            for(const s of [-1,1])for(let i=0;i<2;i++){
              const x=-16+23*a+i*13,y=s*rad*.8;
              line(x-6,y-8,x,y,c,4);line(x-6,y+8,x,y,c,4);
            }
          }else if(e.id==='disrupt'){
            for(let i=0;i<6;i++){
              g.rotate(TAU/6);line(rad-8,-8,rad+5,-3,c,4);line(rad+5,-3,rad-5,3,c,4);line(rad-5,3,rad+6,8,c,4);
            }
          }else if(e.id==='siphon'){
            g.rotate(1.8*a);
            for(let i=0;i<3;i++){
              g.rotate(TAU/3);
              g.beginPath();g.arc(0,0,rad+3,0,1.1);
              g.strokeStyle=c;g.lineWidth=5;g.stroke();disk({x:rad+3,y:0},5,'#fff',c,3);
            }
          }else{
            disk(cx,rad+10+11*a,null,c,4);
            disk(cx,rad-8,null,'#fffad4',2);
          }
          break;
        }
        case 'mastery':{
          const c=e.color||(e.side==='zombie'?GREEN:GOLD),d=32+13*a;
          if(l>25){
            line(0,0,l,0,c+'90',6);
            disk(end,26+6*a,c+'23',c,3);
          }
          g.rotate(-e.direction+TAU/8);disk(cx,d,c+'2a');
          for(let i=0;i<8;i++){
            g.rotate(TAU/8);g.beginPath();g.moveTo(d-6,-8);
            g.lineTo(d+(i%2?7:15)*(1-a),0);g.lineTo(d-6,8);g.closePath();
            g.fillStyle=i%2?'#fff1bd':c;g.fill();g.strokeStyle='#18212a';g.lineWidth=2;g.stroke();
          }
          break;
        }
        case 'claw':{
          // A tapered sickle follows the strike, then splits into three
          // scratches. Its curve stays distinct from a straight gun tracer.
          const reach=l*(reduce?1:Math.min(1,.65+a*2));
          const bow=Math.min(35,reach*.34),start=Math.min(22,reach*.22);
          g.beginPath();g.moveTo(start,0);
          g.quadraticCurveTo(reach*.56,-bow,reach,0);
          g.quadraticCurveTo(reach*.65,-bow+14,start,0);
          g.closePath();g.strokeStyle='#142c1d';g.lineWidth=3;g.stroke();
          g.fillStyle='#bcff34';g.fill();
          g.translate(reach,0);g.rotate(1.42);
          for(let i=-1;i<=1;i++){
            g.save();g.translate(-i*4,i*6);g.scale(.81,.74);
            stroke(blades,'#092115',4);g.fillStyle='#edff98';g.fill(blades);
            g.restore();
          }
          break;
        }
        case 'blast':{
          // Keep the full blast footprint. Limit only the hot centre so
          // a veteran grenade cannot wash out every fighter on the map.
          const front=r*(reduce?1:Math.min(1,.28+a*2.5));
          const core=Math.min(112,front),c=e.hacked?hackPink:'#ff7033';
          disk(cx,front,c+'32',e.hacked?hackPink:'#ffbb62',3.5);
          glow(cx,core,c);
          for(let i=0;i<14;i++){
            g.rotate(TAU/14);
            const reach=core*(.35+i*7%11*.057);
            const d=reach*(1-(1-a)**4),w=(i%2?9:14)*(1-a);
            line(d,0,d+w,0,i%2?c:'#fff09c',w*.37);
            if(i%2){
              disk({x:d*.52,y:0},w*1.9,e.hacked?'#a92665b8':'#da3310c9');
              disk({x:d*.42,y:0},w*1.44,e.hacked?'#ff78bf':'#ffae31');
            }
          }
          disk(cx,Math.max(0,1-a*1.8)*core*.52,'#fff7b3');
          break;
        }
        case 'mech':{
          const pulling=e.packs?.length;
          if(pulling){
            pullPacks(g,e,age,reduce);
            const ring=84+55*(1-(a*2%1));
            disk(cx,ring,null,'#ffc15e88',3);
          }
          const radius=70+72*(1-(1-a)**3);
          disk(cx,radius,'#ff5c1915','#ff7940',4);
          for(let i=0;i<8;i++){
            g.rotate(TAU/8);
            const tip=pulling?radius-14:radius,back=pulling?radius:radius-14;
            line(back,-9,tip,0,'#ffce74',4);
            line(tip,0,back,9,'#ffce74',4);
          }
          if(pulling)label({x:0,y:-108},'+'+(e.rank??e.n??pulling)+'★  ABSORBED','#ffe798',24);
          break;
        }
        case 'wreck':{
          // The five launch flares follow the actual scatter directions,
          // including sites near a wall or at the edge of the arena.
          if(e.packs?.length)for(const p of e.packs){
            const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1;
            const reach=Math.min(d,147)*(1-(1-a)**3),k=reach/d;
            line(0,0,dx*k,dy*k,'#ff8d2e77',10*(1-a));
            line(0,0,dx*k,dy*k,'#fff6c6',3);
          }
          // Fling out the broken plates separately from the bright core.
          const k=1-(1-a)**3;
          disk(cx,38+72*k,'#e3471822','#ff6538',4);
          glow(cx,116-a*40,'#ff5519');
          disk(cx,44*(1-a),'#ffd069','#ff9241',6);
          disk(cx,27*(1-a),'#fffac9');
          for(let i=0;i<14;i++){
            g.rotate(TAU/14);
            const d=28+k*(34+(i*17)%63);
            line(d*.52,0,d,0,i%2?'#ff8b32':'#ffdf84',3);
            g.save();g.translate(d,0);g.rotate(i+4*a);
            g.fillStyle='#08101a';g.fillRect(-6,-5,12,10);
            g.fillStyle=i%2?'#ec4430':'#aac8ce';g.fillRect(-4,-3,8,5);
            g.restore();
          }
          break;
        }
        case 'signature':{
          const infected=e.side==='zombie',color=e.color||(infected?GREEN:GOLD);
          const mark=(signatureMarks[e.kind]||signatureMarks.rifle)[infected?1:0];
          if(l>12){
            line(0,0,l,0,'#05151dba',8);
            line(0,0,l,0,color,3);
            if(!reduce){
              const head=Math.min(1,.3+1.8*a);
              line(l*(head-.3),0,l*head,0,'#ffffed',3.5);
            }
          }
          g.translate(l,0);g.rotate(-e.direction);g.clip(e.impact);
          const k=e.radius*(reduce?1:1-.53*(1-a)**3);
          disk(cx,k,color+'20',color,e.elite?3.5:2.5);
          if(e.elite)disk(cx,k-6,null,'#fffdcfcc',2);
          // Fixed mark budget, even at 10,000 stars. No particle simulation.
          const count=infected?3:4;
          g.rotate(infected?-.55-a:.78);
          for(let i=0;i<count;i++){
            g.rotate(TAU/count);
            g.save();g.translate(k,0);
            stroke(mark,'#071418',7);
            stroke(mark,e.elite?'#fffdd4':color,3.5);
            g.restore();
          }
          break;
        }
        case 'chain':{
          const s=clamp(.59/this.s,.75,1.6),bonus=e.bonus>0;
          const color=e.color||GREEN,text='×'+e.n;
          g.font='bold 24px Bar, sans-serif';
          const w=Math.ceil(g.measureText(text).width/2)+16;
          const rise=41+s*(15+20*a);
          const above=oy+(e.y-rise-15*s)*scale>25*this.dpr;
          g.translate(clamp(e.x,w*s+6,f.W-w*s-6)-e.x,above?-rise:rise);
          g.scale(s,s);
          g.beginPath();g.moveTo(-w+5,-14);g.lineTo(w,-14);
          g.lineTo(w-5,14);g.lineTo(-w,14);g.closePath();
          g.fillStyle='#061419f5';g.fill();g.strokeStyle=color;g.lineWidth=2;g.stroke();
          g.textAlign='center';g.textBaseline='middle';
          g.fillStyle='#faffea';g.fillText(text,7,0);
          g.translate(-w+13,0);g.fillStyle=bonus?GOLD:color;g.fill(chainBolt);
          break;
        }
        case 'entry':
          // Spent smoke trails the team onto the striped threshold.
          g.rotate(gateFacing(e,f));
          for(let i=0;i<6;i++){
            const sign=i%2?1:-1;
            disk({x:sign*(13+i+a*12),y:-26+a*(28+i*6)},6+i+6*a,'#ffcf9157');
          }
          for(const sign of [-1,1])line(18*sign,-32+38*a,22*sign,-12+45*a,'#ffb45a',3);
          break;
        case 'plague':{
          const k=r*(reduce?1:Math.min(1,.18+2.1*a));
          disk(cx,k,'#d3ff2728','#e4ff49',3);
          for(let i=0;i<13;i++){
            g.rotate(TAU/13);
            const dist=k*(.63+.1*(i*7%5)),s=3+(i%4)*1.5;
            line(dist*.44,0,dist,0,'#89d92b7a',s);
            disk({x:dist,y:0},s,'#9de82c','#4f8126',2);
            disk({x:dist-1,y:-1},s*.45,'#f7ffac');
            if(i%2)disk({x:dist-8,y:10},3,'#eaff64');
          }
          break;
        }
        case 'smash':{
          const k=r*(reduce?1:Math.min(1,.34+2*a));
          disk(cx,k,'#ffaf3019','#ffbc6d',3);
          for(let i=0;i<7;i++){
            g.rotate(TAU/7);
            const d=k*(i%2?.8:1);
            g.beginPath();g.moveTo(12,0);g.lineTo(d*.64,-6);g.lineTo(d*.6,2);g.lineTo(d,0);
            g.strokeStyle='#301e17';g.lineWidth=6;g.stroke();
            g.strokeStyle='#ffdc8c';g.lineWidth=2;g.stroke();
            g.fillStyle=i%2?'#ffc18b':'#bf7049';g.fillRect(d-8,-11,7,5);
          }
          break;
        }
        case 'sprint':
          for(let i=-1;i<=1;i++){
            const tip=3+55*a-12*Math.abs(i);
            line(tip-35,i*10,tip,i*10,'#0d5c659a',7);
            line(tip-35,i*10,tip,i*10,'#86ffee',3);
          }
          g.translate(8+55*a,0);g.rotate(-TAU/4);
          stroke(weakenMark,'#0e3439',7);stroke(weakenMark,'#c8fff2',3);
          break;
        case 'rend':
          g.translate(l+10*a-5,8*a-4);
          for(let i=-1;i<=1;i++){
            g.save();g.translate(-i*7,i*6);
            stroke(blades,'#43182a',4);g.fillStyle='#ff658f';g.fill(blades);
            line(-10,-10,4,2,'#ffecc9',2);g.restore();
          }
          break;
        case 'miasma':
          for(let i=0;i<6;i++){
            g.rotate(TAU/6);
            for(let j=0;j<3;j++){
              const p=(a+j*.1)*1.8,k=r*(.28+a*.4+j*.08);
              disk({x:k*Math.cos(p),y:k*Math.sin(p)},(4+j*3)*(1+.4*a),'#7cdd8c60','#a2ffcea0',2);
            }
          }
          break;
        case 'arc':
          stroke(e.bolt,'#173271c4',12);
          stroke(e.bolt,'#529cff',7-a*3);
          stroke(e.bolt,'#dffbff',2.8);
          disk(end,6,'#efffff','#77aeff',3);break;
        case 'penetration':{
          const tip=Math.min(l,9+l*a*1.5);
          g.scale(1,width);
          line(-5,0,l,0,'#149ac178',9);
          line(-5,0,l,0,'#6fe4ff',3);
          line(Math.max(-5,tip-25),0,tip,0,'#efffff',3.5);
          for(const d of [-1,1])line(tip-7,5*d,tip,0,'#affaff',2);
          break;
        }
        case 'ricochet':
          g.scale(1,width);
          line(0,0,l,0,'#ff9b2969',9);
          line(0,0,l,0,'#ffbe40',3.8);
          line(l*a*.72,0,l*(.28+a*.72),0,'#ffffcd',3);
          for(const d of [-1,1])line(-8,12*d,6,-3*d,'#ffef95',3);
          break;
        case 'medic':{
          line(0,0,l,0,'#143c34d9',8);
          g.setLineDash([7,9]);g.lineDashOffset=-32*a;
          line(0,0,l,0,'#6affb7',4);g.setLineDash([]);
          g.translate(l,0);g.rotate(-e.direction);g.translate(11,-13-a*14);
          disk(cx,11,'#094437','#70ffd2',2);
          line(-5,0,5,0,'#e1ffef',4);line(0,-5,0,5,'#e1ffef',4);break;
        }
        case 'scrap':
          line(0,0,l,0,'#671154ae',10);line(0,0,l,0,hackPink,3);
          for(let i=0;i<2;i++){
            const x=l*(.28+a*.4)+i*11;
            line(x-7,-8,x,0,'#ffccff',4);line(x-7,8,x,0,'#ffccff',4);
          }
          disk(end,12+a*12,null,hackPink,3);break;
        case 'spring':{
          // Sharp taper at the two take-off points, with a curved centre trail.
          g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.44,-Math.min(40,l*.46),l,0);
          g.lineWidth=10;g.strokeStyle='#6dc42868';g.stroke();
          g.lineWidth=3;g.strokeStyle='#e4ff91';g.stroke();
          for(const d of [-1,1])line(l*a*.6,8*d,l-10,13*d,'#afff59',3);
          break;
        }
        case 'dash':
          for(let i=0;i<4;i++)disk({x:l*i*.18,y:(i%2-.5)*(9+18*a)},(16-i*2)*(1+a*.45),'#9c58bb90','#dfa0ff80',2);
          for(let d=-1;d<=1;d++)line(l*(.18+a*.25),10*d,l-6-Math.abs(d)*12,9*d,'#efc4ff',3);
          break;
        case 'frost':
          line(0,0,l,0,'#a1fcff90',7);
          g.translate(l,0);
          for(let i=0;i<6;i++){
            g.rotate(TAU/6);
            line(6+8*a,0,17+8*a,0,'#88ffff',4);
            line(12+8*a,0,16+8*a,-5,'#eeffff',2.5);
          }
          break;
        case 'block':{
          const size=(1+.4*a)*clamp(r/32,1,2.4);
          g.scale(size,size);
          g.fillStyle='#52cfff55';g.fill(guardHex);
          stroke(guardHex,'#135486',7);stroke(guardHex,'#a9efff',3.5);
          line(-12,9,2,-13,'#faffff',3);line(0,10,8,-4,'#aff5ff',2);break;
        }
        case 'steam':
          for(let i=0;i<6;i++){
            const s=i%2?1:-1;
            disk({x:s*(4+i*2+a*10),y:-i*4-a*(12+i*4)},(8+i)*(1+.5*a),'#e2fcff98','#ffffff7a',2);
          }
          break;
        case 'frenzy':
        case 'howl':
        case 'overcharge':{
          const electric=e.key==='overcharge',hot=e.key==='frenzy',radius=r*(reduce?1:.23+.77*(1-(1-a)**2));
          disk(cx,radius,electric?'#579bff14':hot?'#ff640e26':'#bc70ff14',electric?'#8fd9ff':hot?'#ff9425':'#c291ff',3);
          g.setLineDash([radius*.35,radius*.08]);g.lineDashOffset=radius*a;
          disk(cx,radius*.83,null,electric?'#dbffff':hot?'#ffedce':'#eddaff',2.5);
          if(!electric)disk(cx,radius*.62,null,hot?'#ff6532':'#be87ff',2);
          g.setLineDash([]);
          if(electric)for(let i=0;i<6;i++){
            g.rotate(TAU/6);
            g.beginPath();g.moveTo(radius-17,-5);g.lineTo(radius,2);g.lineTo(radius-3,-4);g.lineTo(radius+10,5);
            g.strokeStyle='#e1ffff';g.lineWidth=3;g.stroke();
          }
          break;
        }
        case 'cinder':
        case 'shatter':{
          const fire=e.key==='cinder',radius=r*(reduce?1:Math.min(1,.34+1.5*a));
          disk(cx,radius,fire?'#ff7c222e':'#469dff33',fire?'#ff783d':'#8efaff',2.5);
          for(let i=0;i<10;i++){
            g.rotate(TAU/10);
            const k=radius*(i%2?.82:1.03),half=(fire?6:4)*(1-.6*a);
            g.beginPath();g.moveTo(k-11,-half);g.lineTo(k+(i%3)*4,fire?4:0);
            g.lineTo(k-8,half);g.lineTo(k*(.26+.39*a),-1);g.closePath();
            g.fillStyle=fire?(i%2?'#ffaf31':'#ff6f1f'):(i%2?'#67c7ff':'#bdffff');g.fill();
            line(k-9,0,k,0,fire?'#fff39c':'#f5ffff',2);
          }
          break;
        }
      }
      g.restore();
    };
    this.terrain.draw(g,t);
    // The four exterior hatches sit behind the striped entry pads. Only the
    // shutters move, so the warning never covers a playable tile or a unit.
    const inbound=b.call?.entries||[];
    const until=b.call?Math.max(0,b.call.arrival-b.time):0;
    for(const p of f.exits){
      const called=inbound.some(e=>e.pad.x===p.x&&e.pad.y===p.y&&e.amount);
      const entry=this.fx.find(e=>e.key==='entry'&&e.x===p.x&&e.y===p.y);
      const open=entry?(reduce?1:clamp(entry.life/.5,0,1)):called?(reduce?1:clamp(1-until,.04,1)):0;
      const active=called||entry;
      g.save();g.translate(p.x,p.y);g.rotate(gateFacing(p,f));
      g.fillStyle='#081015';g.fillRect(-24,-70,48,46);
      if(active){
        glow({x:0,y:-22},46,'#ff8627');
        g.fillStyle='#692812';g.fillRect(-17,-66,34,42);
        g.fillStyle='#ffbb63';g.fillRect(-17,-27,34,3);
      }
      for(const d of [-1,1]){
        line(21*d,-66,21*d,-27,'#49535a',5);
        line(21*d,-60,21*d,-46,active?'#ff6b32':'#c97c32',4);
        if(open<1){
          g.save();g.scale(d,1);
          g.fillStyle='#3b4549';g.fillRect(17*open,-65,17*(1-open),40);
          for(let y=-61;y<-27;y+=8)line(17*open,y,17,y,'#1e272b',3);
          line(17*open,-65,17*open,-27,active?'#ffce74':'#a3885d',2);
          g.restore();
        }
      }
      if(active){
        g.translate(0,reduce?0:-8+16*(t*2%1));g.scale(1.6,1.6);
        stroke(weakenMark,'#391810',6);stroke(weakenMark,'#ffbd50',3);
      }
      g.restore();
    }
    for(let p of f.doors.values()){
      g.save();g.translate(p.x,p.y);if(p.vertical)g.rotate(TAU/4);
      g.fillStyle='#091318';g.fillRect(-25,-10,50,23);
      g.fillStyle='#865434';g.fillRect(-23,-8,46,13);
      for(let x=-22;x<22;x+=11)line(x,-7,x+6,4,'#e5a950',4);
      for(let x=-1;x<=1;x++)line(x*12-3,9,x*12+3,9,x+1<p.hp?'#ff6939':'#293339',3);
      g.restore();
    }
    for(const p of b.necrotic||[]){
      if(p.life<=0)continue;
      const {x,y,path,r}=witchField(p,b,this.auras,p.r),o={x:0,y:0};
      g.save();g.translate(x,y);
      g.globalAlpha=Math.min(1,p.life*2);
      g.fillStyle='#2a0b3db8';g.fill(path);
      stroke(path,'#c679fa',2.5);g.clip(path);
      const swirl=reduce?0:t*.65;
      for(let i=0;i<12;i++){
        const a=i*2.4+swirl,d=r*(.23+.5*i/12);
        const mote={x:d*Math.cos(a),y:d*Math.sin(a)};
        disk(mote,r*.24,'#9b3ec335');
        disk(mote,2.8+Math.sin(3*a),'#cafa64','#548930',1.1);
      }
      g.beginPath();g.arc(0,0,Math.max(1,r-5),-TAU/4,TAU*(p.life/p.max-.25));
      g.strokeStyle='#bcff68';g.lineWidth=3;g.stroke();
      disk(o,13,'#270d3d','#d696ff',2);
      line(-6,0,6,0,GREEN,4);line(0,-6,0,6,GREEN,4);
      for(const s of [-1,1]){
        g.save();g.translate(s*r*.55,0);
        stroke(weakenMark,'#26133d',6);stroke(weakenMark,'#e2a7ff',3);g.restore();
      }
      g.restore();
    }
    // Permanent pickups are painted until spent. Culling uses the current
    // viewport, never the age or lifetime of an item.
    const left=-ox/scale-32,right=(this.cv.width-ox)/scale+32;
    const top=-oy/scale-32,bottom=(this.cv.height-oy)/scale+32;
    const onScreen=p=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom;
    const pulse=Math.floor(t*4),densePools=b.pools.length>96,densePacks=b.packs.length>96;
    // A crowded kill zone can contain many drops at exactly the same
    // pixel. Paint each occupied point once per type, without changing
    // the tracked drops, their availability, or the collection animation.
    const painted=densePools||densePacks?new Set():null;
    const stacked=p=>{
      const key=Math.floor(p.y)*f.W+Math.floor(p.x);
      if(painted.has(key))return true;
      painted.add(key);return false;
    };
    for(const p of b.pools)if(!p.used&&onScreen(p)&&!(densePools&&stacked(p))){
      const tile=pickupTile((pulse+Math.floor(p.x/24))&3);
      const d=densePools?18:28;
      g.drawImage(tile,p.x-d,p.y-d,2*d,2*d);
    }
    if(painted)painted.clear();
    const salvage=[],airborne=[];
    for(const p of b.packs)if(!p.used){
      if(p.mechPack){
        const launch=p.launch;
        if(!reduce&&launch&&b.time<launch.time+launch.duration){
          airborne.push(p);
          const k=clamp((b.time-launch.time)/launch.duration,0,1);
          disk(p,23+9*(1-k),'#fcbc2619','#ffd264aa',2);
          disk({x:launch.x+(p.x-launch.x)*k,y:launch.y+(p.y-launch.y)*k},13,'#0609048f');
        }else if(onScreen(p))salvage.push(p);
        continue;
      }
      if(!onScreen(p)||densePacks&&stacked(p))continue;
      const ready=p.ready==null||p.ready<=b.time;
      if(ready){
        const d=densePacks?21:28;
        g.drawImage(pickupTile(4),p.x-d,p.y-d+(densePacks?0:Math.sin(t*3+p.x*.025)*2),2*d,2*d);
      }
      else drawActor.pack(g,p,p.x,p.y);
    }
    for(const p of b.traps){
      if(p.life<=0)continue;
      const armed=p.arm<=0,edge=p.hacked?hackPink:armed?ICE:'#8c9fa4';
      if(armed)glow(p,26,edge);
      disk(p,13,'#09191e',edge,2.5);
      if(p.frost){
        g.save();g.translate(p.x,p.y);
        for(let i=0;i<6;i++){
          g.rotate(TAU/6);line(0,0,10,0,edge,2.8);
          for(const s of [-1,1])line(5,0,8,3*s,armed?'#dcffff':edge,1.7);
        }
        g.restore();
      }else for(const d of [-1,1])line(p.x-6,p.y-6*d,p.x+6,p.y+6*d,edge,3.5);
      if(armed){
        disk(p,2.6,'#efffff');
        g.save();g.setLineDash([5,9]);g.lineDashOffset=-t*11;
        disk(p,p.radius||26,null,edge+'ab',2);g.restore();
      }
    }
    for(let p of b.gas){
      // Show the visible part of the full hazard, even at very high ranks.
      // Cache the footprint until a door opens. Limit the inner vapour
      // and bright motes so overlapping clouds leave battle lanes visible.
      const {path}=witchField(p,b,this.auras,p.radius),edge=p.cold?ICE:GREEN;
      const radius=Math.min(260,p.radius),o={x:0,y:0};
      const count=b.gas.length>6?12:24;
      g.save();g.translate(p.x,p.y);
      g.globalAlpha=Math.min(1,p.life*1.3)*Math.min(1,2/Math.sqrt(b.gas.length));
      g.fillStyle=p.cold?'#73f2ff21':'#b0ff231d';g.fill(path);
      stroke(path,edge+'9d',2);g.clip(path);
      glow(o,radius,edge);
      for(let j=0;j<count;j++){
        const a=j*2.39996+t*.27,d=radius*(.12+.7*Math.sqrt(j/count));
        const rise=reduce?.45:(j*.618+t*.43)%1;
        const dot={x:Math.cos(a)*d,y:Math.sin(a)*d+8-20*rise};
        const r=radius*(.18+.063*Math.sin(j+t*1.85));
        disk(dot,r,p.cold?(j%3?'#81ffff33':'#46bbff48'):(j%3?'#beff3334':'#54d81258'));
        if(j%3===0){
          g.beginPath();g.arc(dot.x,dot.y,r,-2.6,-1);
          g.strokeStyle=edge+'85';g.lineWidth=2;g.stroke();
        }else if(p.cold&&j%5===0){
          g.save();g.translate(dot.x,dot.y);g.rotate(a);stroke(iceMark,'#d3ffff',2.2);g.restore();
        }else{
          const s=1+4*Math.sin(Math.PI*rise);
          disk(dot,s,p.cold?'#edffff':'#efff82',edge+'88',2);
        }
      }
      g.restore();
    }
    for(const u of b.mercs)if(u.commandRange>0&&!u.dead&&!u.incubate){
      const {x,y,path}=witchField(u,b,this.auras,u.commandRange);
      g.save();g.translate(x,y);g.fillStyle='#ffc6580b';g.fill(path);
      g.setLineDash([12,6,2,6]);g.lineDashOffset=reduce?0:-7*t;stroke(path,'#ffcd648a',1.65);g.restore();
    }
    for(const p of b.brood||[]){
      disk(p,11,'#58293a','#eea469',2);
      disk(p,5,'#ffac74');
    }
    for(const z of b.zeds)if(z.aura>0&&!z.dead&&!z.protection){
      const {x,y,r,path}=witchField(z,b,this.auras);
      g.save();g.translate(x,y);
      g.fillStyle='#a34ffe20';g.fill(path);
      stroke(path,'#d193ff80',2);
      g.clip(path);
      const center={x:0,y:0};
      g.setLineDash([r*.21,r*.1]);g.lineDashOffset=-t*19;
      disk(center,r-5,null,'#da97ffb0',2.5);g.setLineDash([]);
      for(let i=0;i<6;i++){
        const a=i*TAU/6+t*.37,d=r*(.73+Math.sin(a*3+t)*.08);
        const mote={x:Math.cos(a)*d,y:Math.sin(a)*d};
        disk(mote,5,'#d264ff70');disk(mote,2.4,'#eed6ff');
      }
      g.restore();
    }
    for(const {pad,amount} of inbound)if(amount)ring(pad,32+2*Math.cos(t*6),'#ff8752');
    if(b.endless&&b.call&&(b.wave+1)%5===0){
      const p=b.mechPoint(),remaining=clamp(until/3,0,1);
      const r=76+(reduce?0:remaining*30);
      g.save();g.translate(p.x,p.y);
      const centre={x:0,y:0};
      disk(centre,r,'#fb33161f','#4b171b',7);
      disk(centre,r,null,'#ff653e',3);
      g.beginPath();g.arc(0,0,r-9,-TAU/4,(remaining-.25)*TAU);
      g.lineWidth=5;g.strokeStyle='#ffdb7c';g.stroke();
      for(let i=0;i<4;i++){
        g.rotate(TAU/4);g.save();g.translate(r+5,0);
        for(const color of ['#140e12','#ff573d']){
          g.beginPath();g.moveTo(10,-12);g.lineTo(-1,0);g.lineTo(10,12);
          g.lineWidth=color==='#140e12'?10:5;g.strokeStyle=color;g.stroke();
        }
        g.restore();
      }
      g.restore();
      label({x:p.x,y:p.y-r-22},'MECH IN '+Math.ceil(until)+'s','#ffb385',22);
    }
    for(const u of b.zeds)if(u.golem&&!u.dead){
      this.tauntMasks??=new WeakMap();
      const outer=witchField(u,b,this.tauntMasks,TAUNT_RADIUS);
      g.save();g.translate(outer.x,outer.y);g.setLineDash([6,8]);g.lineDashOffset=14*t;
      stroke(outer.path,'#ff654fb5',1.8);g.restore();
      const {x,y,path}=witchField(u,b,this.auras,145);
      g.save();g.translate(x,y);g.fillStyle='#ff345212';g.fill(path);
      g.setLineDash([12,9]);g.lineDashOffset=-12*t;stroke(path,'#ff748e9f',2.5);g.restore();
    }
    const grenades=b.grenades||[];
    for(const p of grenades){
      const r=p.radius;
      disk(p,r,p.hacked?'#ef39c530':'#ff301438','#260e13',6);
      disk(p,r,null,p.hacked?hackPink:'#ff543d',3);
      g.save();g.setLineDash([8,8]);g.lineDashOffset=-t*12;
      disk(p,r-6,null,p.hacked?'#ffcbff':'#ffb992',2.5);g.restore();
      // A shrinking arc always shows time remaining, even with motion reduced.
      g.beginPath();g.arc(p.x,p.y,r,-TAU/4,TAU*(p.life/p.max-.25));g.strokeStyle='#fff2be';g.lineWidth=4;g.stroke();
    }
    let targets;
    if(aim){
      const p=b.started?b.witherTarget(aim):null;
      targets=b.started?(p?[p]:[]):b.valid(aim)?b.covers(aim,b.startRadius):[];
      const col=targets.some(u=>b.started||b.willTurn(u))?GREEN:GOLD;
      ring(p||aim,p?29*fieldBodyScale(p):b.started?b.witherRadius:b.startRadius,col);
      for(let v of targets)disk(v,23*fieldBodyScale(v),b.started||b.willTurn(v)?'#d5ff423b':'#ffab342e');
      for(let d of [-1,1]){line(aim.x+4*d,aim.y,aim.x+13*d,aim.y,col,3);line(aim.x,aim.y+4*d,aim.x,aim.y+13*d,col,3)}
    }
    // Ground impacts stay below actors so that bites, HP and aiming remain
    // readable when several class abilities fire at once.
    for(const e of this.fx)if(e.floor){
      g.globalAlpha=Math.min(1,e.life/e.max*1.75);
      reaction(e,1-e.life/e.max);g.globalAlpha=1;e.life-=dt;
    }
    const wounded=[],visible=[],protectedUnits=[],leapers=[];
    for(const u of b.units){
      // One crest, even when a kill crosses multiple milestones. Read
      // the fighter's own unlocked ranks, never a higher teammate's list.
      const z=u.team==='zombie',n=z?u.evolvedThrough:u.upgrades?.length;
      const learned=z?-n:n,old=this.milestones.get(u);
      if(learned!==old){
        this.milestones.set(u,learned);
        if(learned&&old!==undefined&&!u.dead&&!u.incubate){
          const school=z?schoolOf(b.evolutionPath[n-1]):'merc';
          const color=z?evolutionSchools[school]?.color:specialties[u.upgrades[n-1]]?.[1];
          if(color)this.push({key:'ascend',school,color,x:u.x,y:u.y,r:fieldBodyScale(u)*28+10});
        }
      }
      // Combat reserves the destination at takeoff. Project the whole body,
      // including its health bar, above the floor until the feet touch down.
      if(u.leap&&!reduce){
        const q=u.leap,k=clamp(1-q.life/q.duration,0,1);
        const dx=q.toX-q.fromX,dy=q.toY-q.fromY;
        const x=q.fromX+dx*k,y=q.fromY+dy*k;
        const height=Math.min(56,Math.hypot(dx,dy)*.43,y-23),h=4*k*(1-k)*height;
        const s=fieldBodyScale(u);
        const span=s*(1-h*.006);
        g.beginPath();g.ellipse(x,y+6,15*span,8*span,0,0,TAU);g.fillStyle='#020b10a6';g.fill();
        // Paired streaks ride the same parabola as the leaper.
        for(const sign of [-1,1]){
          const tail=Math.max(0,k-.35+sign*.056),mid=(tail+k)/2,off=sign*6*s;
          g.beginPath();g.moveTo(q.fromX+dx*tail,q.fromY+dy*tail-4*tail*(1-tail)*height+off);
          g.quadraticCurveTo(q.fromX+dx*mid,q.fromY+dy*mid-2*height*(k+tail-2*k*tail)+off,x,y-h+off);
          g.strokeStyle='#143421b0';g.lineWidth=7;g.stroke();
          g.strokeStyle=sign>0?'#caff5a':'#87ffcf';g.lineWidth=3.2;g.stroke();
        }
        disk({x:q.toX,y:q.toY},15,null,'#bdf75d99',2);
        leapers.push({...u,x,y:y-h,airHeight:h,angle:Math.atan2(dy,dx)});
        continue;
      }
      // Mark each new arrival at its own contact position. A common
      // entrance tween made the whole squad look like a single fighter.
      if(!reduce&&u.entry){
        const k=(b.time-u.entry.at-u.entry.delay)/.28;
        if(k>=0&&k<1){
          g.save();g.globalAlpha=.8*(1-k);
          disk(u,14+10*k,null,'#90edf5',2);g.restore();
        }
      }
      visible.push(u);
    }
    // Warnings stay on the ground, so a unit's health and rank always win
    // draw order. Traces use the same cover test as the attack itself.
    for(const u of b.units)if(u.boss&&!u.dead&&u.modules){
      g.save();
      const c=u.cast;
      if(c){
        const k=clamp(1-c.life/c.max,0,1),ink=c.taunted?'#ffd474':'#ff5a41';
        if(c.end){
          g.save();g.translate(u.x,u.y);g.rotate(c.angle);
          const length=c.end.r,rail=c.name==='Rail cannon',w=rail?20:36;
          g.fillStyle=ink+'30';g.fillRect(0,-w,length,w*2);
          for(const sign of [-1,1])line(0,sign*w,length,sign*w,ink,2.5);
          g.setLineDash([9,7]);g.lineDashOffset=-22*t;
          line(0,0,length,0,'#ffdb94',4);
          g.setLineDash([]);
          const head=k*length;
          for(const side of [-1,1])line(Math.max(0,head-11),side*w*.7,head,0,'#fff7cd',3);
          g.restore();
        }else{
          const locations=barrageNames.includes(c.name)||c.name==='Minefield'?c.points:[u];
          for(const p of locations){
            const r=c.r;
            ring(p,r,ink);
            g.save();g.translate(p.x,p.y);
            g.beginPath();g.arc(0,0,r-4,-TAU/4,-TAU/4+TAU*k);
            g.strokeStyle='#ffdc89';g.lineWidth=4;g.stroke();
            if(c.name==='Magnetic crush')g.rotate(t*.75);
            for(let j=0;j<4;j++){
              g.rotate(TAU/4);
              const x=r*(1-.69*k);
              line(x+10,-6,x,0,'#ffb57a',2);line(x,0,x+10,6,'#ffb57a',2);
            }
            g.restore();
          }
        }
      }
      if(u.rail){
        const r=u.rail,p=r.origin;
        g.save();g.globalAlpha=Math.min(1,r.life*5);
        line(p.x,p.y,r.x,r.y,'#ff3a313a',35);line(p.x,p.y,r.x,r.y,'#ff5f56',11);
        line(p.x,p.y,r.x,r.y,'#fffce5',5);glow(r,62,'#ff4031');g.restore();
      }
      for(const p of u.ordnance){
        g.save();g.translate(p.x,p.y);
        if(p.type==='mine'){
          const origin={x:0,y:0};
          disk(origin,p.r,'#ef572119','#ff633688',2);
          disk(origin,12,'#301c1b','#ffa660',2);
          for(let j=0;j<4;j++){g.rotate(TAU/4);line(7,0,12,0,'#cc9d79',4)}
          disk(origin,4,'#ff4d25');glow(origin,12+3*Math.sin(t*8),'#ff350c');
        }else{
          if(!p.mask||p.breaks!==b.breaches){p.mask=fieldMask(p,p.r,b.f);p.breaks=b.breaches}
          g.clip(p.mask);
          if(p.type==='ice'){
            g.fillStyle='#53d8ff47';g.fill(p.mask);
            g.strokeStyle='#a6efff';g.lineWidth=4;g.stroke(p.mask);
            for(let j=0;j<6;j++){
              g.rotate(TAU/6);
              line(7,0,p.r-6,0,'#cbf8ffbb',2);
              for(const s of [-1,1])line(25,0,38,s*10,'#cbf8ffbb',2.5);
            }
          }else{
            g.rotate(p.angle);
            for(let j=0;j<2;j++){
              g.rotate(Math.PI);
              g.beginPath();g.moveTo(0,0);g.arc(0,0,p.r,-.305,.305);g.closePath();g.fillStyle='#ff742051';g.fill();
              for(let i=1;i<9;i++){
                const x=i*p.r/9,y=4*Math.cos(3*i+t*18),r=6+1.6*i;
                disk({x,y},r+3,'#fb421c7d');disk({x,y},r,'#ff861cdf');disk({x,y},r*.54,'#ffe590');
              }
              line(2,0,p.r*.56,0,'#fff9cb',7);
            }
          }
        }
        g.restore();
      }
      g.restore();
    }
    // Draw oversized fighters before tactical indicators and small enemies.
    // Sort only this frame's visible list, never the simulation update order.
    if(b.trueSize){
      visible.sort((a,c)=>c.scale-a.scale);
      for(const u of visible)if(u.scale>2)drawActor(g,u,t,true,true);
    }
    visible.push(...leapers);
    // A gold rim separates mech loot from ordinary gear. The original
    // weapon glyph and ability stripe identify the first kit in the pack.
    const compact=salvage.length>12;
    for(const p of salvage){
      const ready=p.ready==null||p.ready<=b.time;
      if(ready&&!compact)glow(p,49+3*Math.sin(t*4),'#ffbf26');
      else if(!reduce&&p.launch){
        const age=b.time-p.launch.time-p.launch.duration;
        if(age>=0&&age<.3){
          g.save();g.globalAlpha=1-age/.3;
          disk(p,25+age*84,null,'#ffdf77',4);g.restore();
        }
      }
      g.save();g.translate(p.x,p.y);
      g.fillStyle='#201706';g.fill(salvageCase);
      stroke(salvageCase,'#0d1214',8);stroke(salvageCase,ready?'#ffe16d':'#e6a733',4);
      drawGoldPack(g,p);
      g.restore();
    }
    for(const u of visible){
      if(!u.boss&&u.scale>(b.trueSize?4:2)&&!u.incubate&&!u.protection)veteranRim(g,u);
      if(u.protection>0){
        // Timers use simulation seconds. The ring stays behind the squad so
        // that overlapping shields never cover neighbouring faces or ranks.
        const r=23*fieldBodyScale(u);
        const seconds=Math.ceil(u.protection);
        const fraction=clamp((reduce?seconds:u.protection)/(u.boss?5:3),0,1);
        if(u.boss){
          g.save();g.setLineDash([r*.34,r*.18]);g.lineDashOffset=-t*18;
          disk(u,r+6,'#32d9ff18','#8bf5ffac',3);g.restore();
        }
        disk(u,r,'#49edff18','#031d28',5.5);
        disk(u,r,null,'#276174',2);
        g.beginPath();g.arc(u.x,u.y,r,-TAU/4,TAU*(fraction-.25));
        g.strokeStyle='#5cf5ff';g.lineWidth=3;g.stroke();
        protectedUnits.push({u,r,seconds});
      }
    }
    // Draw every readiness marker underneath the fighters. In a crowded lane
    // a chevron may disappear, but never another unit's rank or health bar.
    for(const u of visible)if(!u.boss&&!u.summoned&&u.star>=2&&!u.incubate&&!u.protection&&!u.dead){
      const zombie=u.team==='zombie',ready=!(u.signatureCD>0);
      const offset=fieldBarY(u)+10;
      g.save();g.translate(u.x,u.y+offset);
      for(let i=0;i<(u.star>=(zombie?5:4)?2:1);i++){
        stroke(rankChevron,'#081116',6);
        stroke(rankChevron,ready?(zombie?GREEN:GOLD):'#82939a',3);
        g.translate(0,6);
      }
      g.restore();
    }
    for(const u of visible){
      const size=fieldBodyScale(u);
      if(u.hp>0&&(u.hp<u.max||u.boss))wounded.push(u);
      if(u.team==='zombie'&&b.frenzy)glow(u,36*size,'#ff512e');
      if(u.order==='salvage'&&u.loot&&!u.loot.used){g.save();g.setLineDash([4,8]);g.lineDashOffset=-20*t;line(u.x,u.y,u.loot.x,u.loot.y,'#ffdd8299',2);g.restore()}
      if(!u.boss&&u.team==='merc'&&!u.incubate&&u.guardCD<=0&&u.specs?.includes('shield')){
        const r=size*Math.min(2.3,abilityWeight(u,u.skills.shield));
        g.save();g.translate(u.x,u.y);g.scale(r,r);
        stroke(guardHex,'#0a274a',5);stroke(guardHex,'#73cfff',2.5);g.restore();
      }
      if(u.leap&&!reduce)drawActor(g,u,t,true,b.trueSize);
      else if(!(b.trueSize&&u.scale>2))drawActor(g,u,t,true);
      if(u.boss&&u.modules){
        const hot=u.overheat>0,ink=hot?'#fff8b2':u.mechColor;
        g.save();g.translate(u.x,u.y);
        // Each installed module adds its own mechanical attachment. A
        // broken Titan barrel stays missing, even after drone repairs.
        if(!b.trueSize||u.scale<=2){
          const s=fieldBodyScale(u,b.trueSize);
          g.save();g.scale(s,s);
          for(const side of [-1,1]){
            g.save();g.scale(side,1);
            line(3,-12,10,-11,'#07131b',3.8);line(3,-12,10,-11,ink,1.8);
            const base='#08101c';
            const frame=(x,y,w,h,paint)=>{
              g.fillStyle=base;g.fillRect(x-1,y-1,w+2,h+2);
              g.fillStyle=paint;g.fillRect(x,y,w,h);
            };
            if(u.modules.includes('Siege')){
              frame(13,-14,5,6,'#756153');
              for(let i=0;i<4;i++)disk({x:14.2+i%2*2.6,y:-12.4+(i>>1)*2.6},1,'#ffe898',base,.6);
            }
            if(u.modules.includes('Cryo')){
              for(let i=0;i<3;i++){
                const x=9+2.4*i;
                line(x,-11,x+1,-18+i,base,3);
                line(x,-11,x+1,-18+i,i%2?'#95f7ff':'#20ccea',1.65);
              }
            }
            if(u.modules.includes('Inferno')){
              frame(16,-8,4,9,'#7a4132');
              for(let j=0;j<3;j++)line(16.5,-6+j*2.6,19.5,-6+j*2.6,'#ffb22a',1.25);
            }
            if(u.modules.includes('Harvester')){
              for(const c of [base,'#c996ff']){
                g.beginPath();g.arc(18,4,4,-Math.PI/2,Math.PI/2);
                g.strokeStyle=c;g.lineWidth=c===base?4:2;g.stroke();
              }
            }
            if(u.modules.includes('Titan')&&u.armourBroken<(side<0?1:2)){
              g.translate(12,4);g.rotate(side>0?u.angle:Math.PI-u.angle);
              frame(-2,-1.65,11,3.3,'#c1b370');frame(8,-2.1,3,4.2,'#ffb14d');
            }
            g.restore();
          }
          if(hot){
            for(const side of [-1,1])for(let j=0;j<3;j++){
              const x=side*(5+j*2.6),y=3+Math.sin(t*9+j)*.55;
              line(x,y-2,x,y+2,'#511916',3);line(x,y-2,x,y+2,'#fff48b',1.6);
            }
          }
          disk({x:0,y:3},3.2,ink,'#0b1218',1);
          disk({x:0,y:3},1.5,'#fffcea');
          g.restore();
        }
        const zero={x:0,y:0},r=17*size;
        if(u.adapt&&!hot){
          g.save();g.setLineDash([9,7]);g.lineDashOffset=t*14;
          disk(zero,r+7,null,'#6cd3ec',2.2);g.restore();
        }
        if(hot||u.cast){
          const tint=hot?'#fff27a':u.cast.taunted?'#ffc15a':'#ff6d44';
          if(hot)glow(zero,r*1.5,'#ff7e19');
          g.beginPath();g.arc(0,0,r+4,-TAU/4,TAU*((hot?u.overheat/3:u.cast.life/u.cast.max)-.25));
          g.strokeStyle=tint;g.lineWidth=4;g.stroke();
          label({x:0,y:r+23},hot?'VENTS OPEN':u.cast.name.toUpperCase(),tint,16);
        }
        for(const drone of u.drones){
          const x=drone.side*(r+19)*Math.cos(.86*t+.48),y=drone.side*(r+13)*Math.sin(.86*t+.48)-10;
          if(!hot){line(x,y,0,0,'#62f9cf63',6);line(x,y,0,0,'#a6ffe1',1.5)}
          const p={x,y};
          line(x-10,y,x+10,y,'#101d29',10);
          line(x-9,y,x+9,y,'#7b9db6',5);
          disk(p,8,'#21474b','#90ffde',1.7);
          line(x-4,y,x+4,y,'#d9ffee',2.5);line(x,y-4,x,y+4,'#d9ffee',2.5);
          line(x-10,y-13,x+10,y-13,'#0c161d',5);line(x-10,y-13,x-10+20*drone.hp/drone.max,y-13,'#4dffd0',3);
        }
        g.restore();
      }
      if(u.stun>0){
        g.save();g.translate(u.x,u.y-size*21);
        g.scale(1,.44);g.rotate(reduce?0:7*t);
        for(let j=0;j<3;j++){
          g.rotate(TAU/3);g.beginPath();g.arc(0,0,10,0,1.3);
          g.strokeStyle='#fff3ab';g.lineWidth=3;g.stroke();
          disk({x:10,y:0},3,'#ffbd58','#603115',1);
        }
        g.restore();
      }else if(u.team==='merc'&&b.tauntTarget(u)){
        const x=u.x,y=u.y-size*24;
        for(const [c,w] of [['#390e16',5],['#ff8d6b',2.5]]){
          line(x-6,y-3,x,y+1,c,w);line(x+6,y-3,x,y+1,c,w);
        }
      }
      if(u.protection>0&&!u.boss){
        g.save();g.translate(u.x,u.y);g.rotate(u.angle||0);g.scale(size,size);
        disk({x:0,y:0},18,'#78eeff40');
        for(const k of [-1,1]){
          const x=reduce?0:10*Math.sin(t*7+k);
          line(x-17,k*9,x-7,k*9,'#c9ffff',2.4);
        }
        g.restore();
      }
      if(u.boneHP>0){
        const r=size*21*Math.min(2.3,effect(u,'bone'));
        disk(u,r,null,'#1a3c50',3.5);
        g.beginPath();g.arc(u.x,u.y,r,-Math.PI/2,-Math.PI/2+TAU*clamp(u.boneHP/boneMax(u),0,1));
        g.strokeStyle='#9eeaff';g.lineWidth=2.6;g.stroke();
      }
      if(u.virus&&!u.incubate){
        const r=23*size;
        disk(u,r,'#aaff2514','#371341',6);
        g.beginPath();g.arc(u.x,u.y,r,-TAU/4,TAU*(clamp(u.virus.life/5,0,1)-.25));
        g.strokeStyle='#bdff26';g.lineWidth=3;g.stroke();
        for(let k=0;k<5;k++){
          const a=t*1.8+k*TAU/5;
          disk({x:u.x+r*Math.cos(a),y:u.y+r*Math.sin(a)},4,'#ddff54','#441351',1.5);
        }
      }
      if(u.toxin&&!u.incubate)for(let j=0;j<3;j++){
        const rise=reduce?.5:(t*1.2+j/3)%1;
        const amp=u.toxin.owner?Math.min(2.3,effect(u.toxin.owner,'venom')):1;
        disk({x:u.x+(j-1)*8*amp,y:u.y-size*(7+rise*13)},3.3*amp,'#a2ff41','#27402b',1.3);
      }
      if(u.slow>0)disk(u,20*size,'#81edff55',ICE,3);
      if(u.team==='merc'&&!u.incubate&&u.weak>0){
        g.save();g.translate(u.x-17*size,u.y-4*size+Math.sin(5*t)*1.5);
        stroke(weakenMark,'#281337',7);stroke(weakenMark,'#e6a3ff',3.5);g.restore();
      }
      if(u.team==='merc'&&!u.incubate&&u.chill>0){
        disk(u,18*size,'#61dfff44');
        g.save();g.translate(u.x+15*size,u.y-7*size);
        stroke(iceMark,'#103a58',6);stroke(iceMark,'#acffff',3);g.restore();
      }
      if(u.team==='zombie'&&(b.frenzy>0||u.frenzy>0)){
        g.save();g.translate(u.x,u.y);g.rotate(u.angle);
        g.scale(size,size);g.translate(-2*Math.sin(t*9),0);
        stroke(flank,'#241644',6);stroke(flank,b.frenzy?'#ffad47':'#d9a0ff',3);g.restore();
      }
    }
    for(let e of this.fx){
      if(e.floor)continue;
      const age=1-e.life/e.max;
      g.globalAlpha=Math.min(1,e.life/e.max*1.75);
      if(reactionLife[e.key]){
        reaction(e,age);
      }else if(e.key==='flame'&&e.tx!==undefined){
        // A narrow white core at the muzzle widens into rolling orange flame.
        const dx=e.tx-e.x,dy=e.ty-e.y,len=Math.hypot(dx,dy),start=Math.min(20,len*.45);
        const front=start+(len-start)*(reduce?1:Math.min(1,.5+age*2));
        g.save();g.translate(e.x,e.y);g.rotate(Math.atan2(dy,dx));
        line(start,0,front,0,'#ff53257d',22);
        for(let j=7;j>=0;j--){
          const k=j/7,wobble=Math.sin(k*15-t*33)*k,pt={x:start+k*(front-start),y:wobble*5};
          if(!reduce&&j%2===1){
            const yy=pt.y+(j%4===1?1:-1)*(8+k*13);
            line(pt.x-5,yy*.73,pt.x+1,yy,'#ff9e39',3);
          }
          disk(pt,5+10*k+2*wobble,'#ff521cda');
          disk(pt,3+7*k,'#ffae1e');
        }
        line(start,0,start+(front-start)*.74,0,'#fff69d',5);
        g.restore();
      }else if(e.boss&&e.tx!==undefined){
        const angle=e.angle??Math.atan2(e.ty-e.y,e.tx-e.x);
        const side=e.barrel||1;
        const body=fieldBodyScale(e,b.trueSize&&e.scale<=6);
        const mount=mechMuzzle(side,angle,1-age);
        const x=e.x+mount.x*body,y=e.y+mount.y*body;
        line(x,y,e.tx,e.ty,'#ff3a1966',10);
        line(x,y,e.tx,e.ty,'#ff8134',5);
        line(x,y,e.tx,e.ty,'#fff9cc',2);
        disk({x:e.tx,y:e.ty},5+age*7,'#fff2b5','#ff5439',2);
        if(!reduce){
          glow({x,y},25,'#ff700e');
          g.save();g.translate(x,y);g.rotate(angle);
          const s=1-age;
          for(const d of [-1,1])line(0,0,12*s,13*s*d,'#ffb94d',5*s);
          line(0,0,s*30,0,'#fff5c7',7*s);
          g.restore();
        }
      }else if(e.tx!==undefined){
        const c=e.key==='sniper'||e.key==='scout'?ICE:'#ffce67';
        const w=clamp(e.amp||1,1,2.4);
        line(e.x,e.y,e.tx,e.ty,c+'56',7*w);line(e.x,e.y,e.tx,e.ty,c,2.7*w);
        disk({x:e.tx,y:e.ty},(3+(reduce?.45:age)*6)*w,'#fff5a7');
      }else if(e.msg){
        if(e.key!=='pickup'||e.r!==15)label({x:e.x,y:e.y-25-(reduce?18:age*34)},e.msg,e.color);
      }
      else if(!reduce){
        disk(e,8+age*(e.r||37),null,e.color,2.5);
        for(let [a,v,r] of e.dots){
          g.fillStyle=e.color;g.fillRect(e.x+Math.cos(a)*v*age,e.y+Math.sin(a)*v*age,r*(1-age),r*(1-age));
        }
      }
      g.globalAlpha=1;e.life-=dt;
    }
    this.fx=this.fx.filter(e=>e.life>0);
    // Prioritise item names over frequently triggered masteries. Keep text
    // inside the current zoom and avoid stacking labels over each other.
    const notices=[];
    for(const key of ['pickup','mastery'])for(let i=this.fx.length-1;i>=0&&notices.length<3;i--){
      const e=this.fx[i],gear=key==='pickup';
      if(e.key!==key||!e.msg||(gear&&e.r!==15))continue;
      const c=e.color||GOLD,msg=e.msg.toUpperCase(),height=gear?21:18;
      const left=-this.ox/this.s,right=left+this.w/this.s,top=(25-this.oy)/this.s,bottom=(this.h-this.oy)/this.s;
      if(e.x<left||e.x>right||e.y<top||e.y>bottom)continue;
      g.font=height+'px Bar, sans-serif';
      const w=Math.min((right-left)*.46,Math.ceil(g.measureText(msg).width*.5)+12);
      const x=clamp(e.x,left+w+4,right-w-4),rise=(e.mechCollector?108:66)+(reduce?0:16*(1-e.life/e.max));
      let y=e.y-rise;
      const busy=()=>y<top+17||y>bottom-17||notices.some(n=>Math.abs(n.x-x)<w+n.w+4&&Math.abs(n.y-y)<32);
      if(busy()){y=e.y+rise;if(busy())continue}
      notices.push({x,y,w});
      g.save();g.translate(x,y);g.globalAlpha=Math.min(1,e.life*4);
      g.fillStyle='#071116ed';g.fillRect(-w,-14,2*w,28);
      g.fillStyle=c;g.fillRect(-w,-14,4,28);
      g.textAlign='center';g.textBaseline='middle';
      g.fillText(msg,2,0,2*w-15);
      g.restore();
    }
    // A numbered shield below the face distinguishes spawn protection
    // from the hexagonal Bulwark charge above the merc's armour.
    const placed=[];
    for(const {u,r,seconds} of protectedUnits){
      const size=u.boss?1.62:clamp(.47/this.s,.85,1.18);
      const spot=shieldSpot(u,r,visible,placed,this.badges.get(u));
      this.badges.set(u,spot.slot);placed.push(spot);
      g.save();g.translate(spot.x,spot.y);g.scale(size,size);
      stroke(spawnShield,'#03141d',5);
      g.fillStyle='#6af6ff';g.fill(spawnShield);
      g.fillStyle='#021a26';g.font='bold 16px sans-serif';
      g.textAlign='center';g.textBaseline='middle';g.fillText(seconds,0,0);
      g.restore();
    }
    for(const p of grenades){
      const k=reduce?1:clamp((p.max-p.life)/Math.min(.52,p.max),0,1),h=4*k*(1-k);
      const x=p.sx+(p.x-p.sx)*k,y=p.sy+(p.y-p.sy)*k;
      // As with fighter sprites, keep the icon readable while the warning
      // circle always shows the full, uncapped blast radius.
      const size=Math.min(2,p.fireScale||1);
      disk({x,y},9*size,'#08101488');
      if(k<1)for(let j=1;j<4;j++){
        const q=Math.max(0,k-j*.045);
        disk({x:p.sx+(p.x-p.sx)*q,y:p.sy+(p.y-p.sy)*q-q*(1-q)*216},5-j,p.hacked?'#ff98e6dd':'#ffcb77cc');
      }
      g.save();g.translate(x,y-h*54);g.rotate(k*TAU);g.scale(size,size);
      g.fillStyle=p.hacked?'#ffd5ff':'#ffb244';g.fillRect(-4,-13,9,7);
      disk({x:0,y:0},9,p.hacked?hackPink:'#f74329','#140c12',3);
      line(-4,-3,4,-3,'#ffed94',3);g.restore();
      const s=clamp(.54/this.s,1,1.65);
      const above=p.y-p.radius-14*s,below=p.y+p.radius+14*s;
      const top=(25*this.dpr-oy)/scale+14*s,bottom=(this.h*this.dpr-oy)/scale-14*s;
      // At high ranks both edges can be off-screen. Keep the timer near
      // the grenade instead of losing it below the viewport.
      const labelY=above>=top?above:below<=bottom?below:clamp(p.y-42*s,top,bottom);
      const width=p.hacked?41:27;
      const labelX=clamp(p.x,-ox/scale+width*s,(this.w*this.dpr-ox)/scale-width*s);
      g.save();g.translate(labelX,labelY);g.scale(s,s);
      g.fillStyle='#210f15';g.fillRect(-width,-13,width*2,26);
      g.fillStyle=p.hacked?hackPink:'#ff503a';g.fillRect(-width,-13,5,26);
      if(p.hacked){
        // Use a drawn return arrow so the device's emoji font never changes this badge.
        g.beginPath();g.moveTo(-26,6);g.lineTo(-19,6);g.quadraticCurveTo(-9,-4,-20,-4);g.lineTo(-30,-4);
        g.moveTo(-25,-9);g.lineTo(-30,-4);g.lineTo(-25,1);
        g.strokeStyle=hackPink;g.lineWidth=3;g.stroke();
      }
      label({x:p.hacked?14:2,y:0},(Math.ceil(p.life*10)/10).toFixed(1)+'s',p.hacked?'#ffd3f8':'#fff2cf',22);
      g.restore();
    }
    if(targets){
      // Only unprotected mercs in the opening cloud can turn.
      g.save();
      for(const p of targets){
        const survives=!b.started&&!b.willTurn(p);
        g.setLineDash(survives?[8,10]:[]);
        const gap=p.star ? .87 : 0;
        g.beginPath();g.arc(p.x,p.y,23*fieldBodyScale(p),-TAU/4+gap,TAU*.75-gap);
        g.strokeStyle='#051416df';g.lineWidth=5;g.stroke();
        g.strokeStyle=survives?GOLD:GREEN;g.lineWidth=3;g.stroke();
      }
      g.restore();
    }
    if(b.call){
      const u=b.call.caller;
      if(u){
        ring(u,Math.max(33,23*fieldBodyScale(u)),'#ff9054');
        label({x:clamp(u.x,58,f.W-58),y:u.y+fieldRankY(u)-21},'CALLER +'+b.call.amount,'#ffbd53',20);
      }
      for(const {pad:p,amount} of inbound)if(amount){
        const vertical=p.x<96||p.x>f.W-96;
        const x=vertical?(p.x<96?24:f.W-24):p.x-76;
        const y=vertical?p.y-76:(p.y<96?24:f.H-24);
        const w=vertical?21:46,h=vertical?46:20;
        g.save();g.translate(x,y);
        g.fillStyle='#20140f';g.fillRect(-w,-h,w*2,h*2);
        g.lineWidth=2.5;g.strokeStyle='#ff9049';g.strokeRect(-w,-h,w*2,h*2);
        label({x:vertical?0:-20,y:vertical?-20:0},'+'+amount,'#ffd784',26);
        label({x:vertical?0:22,y:vertical?20:0},Math.ceil(until)+'s','#fff2d7',25);
        const remaining=clamp(until/3,0,1);
        if(vertical)line(w-3,h,w-3,h-2*h*remaining,'#ffaf53',3);
        else line(-w,h-3,-w+2*w*remaining,h-3,'#ffaf53',3);
        g.restore();
      }
    }
    // Draw rank and HP last. Neither a bigger neighbour nor a point-blank
    // explosion should conceal the difference between 3 and 200 stars.
    const occupied=wounded.map(u=>({x:u.x,y:u.y+fieldBarY(u)+2,h:u.boss?9:5,w:u.boss?44:21}));
    if(b.trueSize)for(const u of visible)if(u.scale>6)drawActor.marker(g,u);
    for(const u of visible)if(u.incubate>0){
      drawActor.countdown(g,u);
      occupied.push({x:u.x,y:u.y-20*fieldBodyScale(u),h:9});
    }
    for(const u of visible)if((u.boss||u.star>0||u.gear>0)&&!u.incubate&&!u.dead){
      const base=u.y+fieldRankY(u)-(u.boss?4:0),w=(u.boss?62:21)+(u.gear>0?11:0);
      let y=base;
      for(let i=0;i<2;i++){
        if(!occupied.some(p=>Math.abs(p.x-u.x)<(p.w||21)+w&&Math.abs(p.y-y)<p.h+8))break;
        if(oy+(y-24)*scale<25*this.dpr)break;
        y-=16;
      }
      occupied.push({x:u.x,y,h:u.boss?10:8,w});
      drawActor.rank(g,u,y);
    }
    // Keep the star value attached to the moving case and use the same
    // compact badge on crowded maps, avoiding pairwise label placement.
    const goldValue=(x,y,amount)=>{
      const text=String(amount),w=14+text.length*5;
      g.save();g.translate(x,y);
      g.fillStyle='#181406';g.fillRect(-w,-11,w*2,22);
      g.strokeStyle='#ffcf38';g.lineWidth=2;g.strokeRect(-w,-11,w*2,22);
      g.translate(-w+11,0);g.fillStyle='#ffcf38';g.fill(salvageStar);
      g.font='bold 17px sans-serif';g.textAlign='left';g.textBaseline='middle';
      g.fillStyle='#fffbd9';g.fillText(text,11,1);g.restore();
    };
    // Project short ballistic arcs above the fighters. Positions used
    // for pathfinding and collection never move during the animation.
    for(const p of airborne){
      const o=p.launch,k=clamp((b.time-o.time)/o.duration,0,1);
      const dx=p.x-o.x,dy=p.y-o.y,h=Math.min(100*o.duration**2,Math.min(p.y,o.y)-26);
      const y=q=>o.y+dy*q-4*h*q*(1-q),x=o.x+dx*k;
      for(let i=1;i<=4;i++){
        const a=Math.max(0,k-.032*i),c=Math.max(0,k-.032*(i-1));
        line(o.x+dx*a,y(a),o.x+dx*c,y(c),['','#fff6b7','#ffcf54db','#fc8e2799','#f983212f'][i],10-2*i);
      }
      g.save();g.translate(x,y(k));g.rotate((dx<0?-1:1)*TAU*k);
      g.fillStyle='#201706';g.fill(salvageCase);stroke(salvageCase,'#ffe16d',4);
      drawGoldPack(g,p);g.restore();
      goldValue(x,y(k)-26,p.rank);
    }
    // Show each share's exact star count separately from the fighter badges.
    for(const p of salvage){
      if(compact){goldValue(p.x,p.y-21,p.rank);continue}
      const value=String(p.rank),h=14;
      g.save();g.font='bold 20px sans-serif';
      const w=29+Math.ceil(g.measureText(value).width/2),x=clamp(p.x,w+5,f.W-w-5);
      const free=y=>y>h&&y<f.H-h&&!occupied.some(v=>Math.abs(x-v.x)<w+(v.w||21)&&Math.abs(y-v.y)<h+v.h);
      const y=[p.y-40,p.y+39,p.y-69,p.y+68].find(free)??p.y-40;
      occupied.push({x,y,w,h});
      g.translate(x,y);
      g.fillStyle='#181406';g.fillRect(-w,-h,w*2,h*2);
      g.strokeStyle='#ffcf38';g.lineWidth=2.5;g.strokeRect(-w,-h,w*2,h*2);
      g.translate(-w+15,0);g.fillStyle='#ffcf38';g.fill(salvageHelm,'evenodd');
      g.translate(24,0);g.fill(salvageStar);
      g.fillStyle='#fffbd9';g.textAlign='left';g.textBaseline='middle';g.fillText(value,12,1);
      g.restore();
    }
    g.resetTransform();
    for(const u of wounded)drawMercHealth(g,u,scale,ox,oy);
  }
}
