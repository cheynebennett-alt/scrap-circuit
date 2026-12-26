// Check crossing in the real movement paths. Test the shield boundary
// separately so AI movement cannot disguise a missed separation.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,bodyGap,phasesThrough}=require('./sim.js');
const pt=(x,y=120)=>({x,y});
const d=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
function arena(door=false){
  const b=new Battle(0,false,{},54,true);
  const wall='############',lane='#..........#';
  b.f=new Field(door?[wall,'#...#......#','#...D......#','#...#......#',wall]:[wall,lane,lane,lane,wall]);
  b.units=[];b.refresh();b.started=true;b.next=Infinity;
  function merc(x,wave=0){
    const m=b.spawn(pt(x),1,wave,'scout');b.refresh();return m;
  }
  function zombie(x,fresh=false){
    const z=merc(x);z.hp=0;b.turn(z);
    if(!fresh)z.protection=0;
    b.refresh();return z;
  }
  return {b,merc,zombie};
}
function clear(b){
  for(const [i,u] of b.units.entries()){
    assert.ok(b.f.clear(u.x,u.y),'No wall clipping');
    for(const v of b.units.slice(0,i)){
      if(u.dead||v.dead||phasesThrough(u,v))continue;
      assert.ok(d(u,v)+1e-5>=bodyGap(u,v),'Overlapping solid bodies');
    }
  }
}
// A reinforcement walking to a pack can pass a stationary zombie, and
// a new zombie can reach essence beyond an enemy during its three seconds.
for(const arriving of [true,false]){
  const {b,merc,zombie}=arena();
  const u=arriving?merc(120,1):zombie(120,true);
  const v=arriving?zombie(168):merc(168);
  assert.equal(u.protection,3);assert.equal(v.protection,0);
  assert.ok(phasesThrough(u,v)&&phasesThrough(v,u));
  const goal={...pt(244),life:12,ready:0,rank:1};
  if(arriving){b.packs=[goal];u.loot=goal}
  else{b.stance='feed';b.pools=[goal]}
  // Only the incoming NPC moves; step handles timers, contacts and cleanup.
  if(arriving)b.zombie=()=>{};else b.merc=()=>{};
  let overlap=false,crossed=false;
  for(let i=0;i<89;i++){
    b.step();while(b.offer)b.chooseEvolution(b.offer.ids[0]);clear(b);
    if(d(u,v)<5)overlap=true;
    if(u.x>v.x+bodyGap(u,v))crossed=true;
  }
  assert.ok(overlap&&crossed&&goal.used,'Shielded passage to loot');
  assert.equal(v.hp,v.max);
  assert.equal(u.protection,STEP);
  b.step();assert.equal(u.protection,0);assert.ok(!phasesThrough(u,v));clear(b);
  assert.ok(b.travelFraction(u,v.x-u.x,0)<1);
}
// Crowd contact during the shield cannot pull friendly units through
// each other. Closed doors block a protected zombie as usual.
for(const arriving of [true,false]){
  const {b,merc,zombie}=arena(true);
  const u=arriving?merc(120,1):zombie(120,true);
  const v=arriving?merc(150,1):zombie(150,true);
  assert.ok(!phasesThrough(u,v));assert.ok(b.travelFraction(u,99,0)<.03);
  Object.assign(v,pt(120));b.separate();clear(b);
  if(!arriving){
    b.units=[u];b.refresh();
    for(let i=0;i<80;i++)b.walk(u,pt(310),96);
    assert.ok(u.x<192&&b.f.doors.size===1);clear(b);
  }
}
// At the final frame of protection, preserve the existing enemy and
// separate the arriving fighter even at identical positions by a wall.
for(const arriving of [true,false]){
  const {b,merc,zombie}=arena(true);
  const u=arriving?merc(180,1):zombie(180,true);
  const v=arriving?zombie(180):merc(180);
  u.protection=2*STEP;
  b.zombie=b.merc=()=>{};
  b.step();assert.equal(d(u,v),0);assert.ok(phasesThrough(u,v));
  b.step();assert.equal(u.protection,0);assert.equal(v.x,180);assert.equal(v.y,120);
  assert.ok(u.x<192);clear(b);
  assert.ok(b.travelFraction(u,v.x-u.x,v.y-u.y)<.001);
}
// No spawn shield from a mech grants it phasing. A newly converted
// opponent still passes it during the opponent's own shield.
{
  const {b,zombie}=arena();
  b.wave=5;const boss=b.spawnMech(),z=zombie(boss.x-64);
  assert.equal(boss.protection,5);assert.ok(!phasesThrough(z,boss));
  assert.ok(b.travelFraction(z,100,0)<1);
  z.protection=3;assert.ok(phasesThrough(z,boss));assert.equal(b.travelFraction(z,100,0),1);
  z.summoned=true;assert.ok(!phasesThrough(z,boss));
}
// A turning merc becomes a teammate during another zombie's phase.
{
  const {b,zombie,merc}=arena();
  zombie(156,true);const host=merc(156);host.hp=0;host.incubate=STEP;
  b.refresh();b.step();
  assert.equal(host.team,'zombie');assert.equal(host.protection,3);clear(b);
}
console.log('PASS: 90-tick enemy phasing, allies, loot routes, doors, mech, conversion and safe expiry.');
