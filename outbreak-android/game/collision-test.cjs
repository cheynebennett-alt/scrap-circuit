// Deterministic body contact checks. Exercise the real movement and combat loop.
const assert=require('node:assert/strict');
const {Battle,Field,STEP}=require('./sim.js');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const position=u=>({x:u.x,y:u.y});
const radius=u=>u.boss?19:14;
const tolerance=1e-5;
function arena(door=false){
  const b=new Battle(0,false,{},8153,true);
  b.f=new Field(Array.from({length:7},(_,y)=>Array.from({length:25},(_,x)=>
    x===0||x===24||y===0||y===6?'#':door&&x===6?(y===3?'D':'#'):'.').join('')));
  b.units=[];b.refresh();b.started=true;b.next=Infinity;
  function unit(x,y=168,infected=false,slot=0){
    const u=b.spawn({x,y},slot);
    if(infected){b.hurtMerc(u,2*u.max);b.turn(u);u.protection=0;b.packs=[]}
    b.refresh();return u;
  }
  return {b,unit};
}
function clear(b){
  const active=b.units.filter(u=>!u.dead);
  for(const [i,u] of active.entries()){
    assert.ok(Number.isFinite(u.x)&&Number.isFinite(u.y)&&b.f.clear(u.x,u.y),'Invalid body position');
    for(let j=0;j<i;j++){
      const v=active[j],d=distance(u,v);
      assert.ok(d+tolerance>=radius(u)+radius(v),
        'Overlap at tick '+b.tick+' between '+u.id+' and '+v.id+' at distance '+d);
    }
  }
}
function move(b,ticks){
  clear(b);
  for(let i=0;i<ticks;i++){
    const before=b.zeds.map(position),tick=b.tick;
    b.step();b.events=[];
    assert.equal(b.tick,tick+1,'Crowd simulation should keep running');
    clear(b);
    b.zeds.forEach((u,j)=>assert.ok(distance(before[j],u)<=31.5*STEP+tolerance,
      'Crowd motion must respect the Walker speed limit'));
  }
}

// Resolve exact coincidences even when no direction can be inferred.
{
  const {b,unit}=arena();
  for(let i=0;i<6;i++)Object.assign(unit(300,168,i%2===0),{x:300,y:168});
  b.separate();clear(b);
  const still=b.units.map(position);
  b.separate();clear(b);
  b.units.forEach((u,i)=>assert.ok(distance(still[i],u)<tolerance,'Resting bodies should settle'));
}
// Conversion and mech deployment occupy space even while untargetable.
{
  const {b,unit}=arena(),turning=unit(180),walker=unit(230,168,true);
  b.hurtMerc(turning,2*turning.max);b.refresh();
  assert.ok(turning.incubate>0);
  Object.assign(walker,position(turning));
  const centre=b.mechPoint();
  unit(centre.x,centre.y);b.wave=5;
  const mech=b.spawnMech();b.refresh();b.separate();
  assert.ok(mech.protection>0);clear(b);
  assert.deepEqual(position(turning),{x:180,y:168});assert.deepEqual(position(mech),centre);
}
// Opponents cannot pass through each other during the spawn shield.
{
  const {b,unit}=arena(),walker=unit(120,168,true),merc=unit(210);
  walker.protection=3;move(b,80);
  assert.ok(distance(walker,merc)<=34,'A zombie must get close enough to bite');
  walker.protection=0;walker.cd=0;b.step();clear(b);
  assert.ok(merc.hp<merc.max,'Body contact must still allow melee');
}
// Several walkers converge on one point and hold separate positions.
{
  const {b,unit}=arena();unit(1056);
  for(const x of [146,182])for(const y of [130,168,206])unit(x,y,true);
  const point={x:286,y:168};
  assert.ok(b.ability('rally',point));move(b,145);
  assert.ok(b.zeds.some(z=>distance(z,point)<=29),'Rally should reach its destination');
}
// Three abreast at a closed, one-tile doorway. All must pass through it.
{
  const {b,unit}=arena(true);unit(1056);
  for(const y of [130,168,206])unit(190,y,true);
  move(b,420);
  assert.equal(b.breaches,1);
  assert.ok(b.zeds.every(z=>z.x>350),'The group failed to clear the doorway');
}
// The intended endpoint just clears a crate corner. A teammate cuts the
// step short, so the actual endpoint also needs a wall check.
{
  const {b,unit}=arena();
  const wall='########',lane='#......#';
  b.f=new Field([wall,lane,lane,'#..X...#',lane,lane,wall]);
  const m=unit(201.8,133.8);unit(202.25,162.5);
  clear(b);b.walk(m,{x:204.8,y:148.8},42);clear(b);
}
// Leapers may cross a live blocker and an unopened door. The landing
// reserves floor space. No attacks, loot or second jump while airborne.
for(const door of [false,true]){
  const {b,unit}=arena(door),z=unit(225,168,true,1),target=unit(376),blocker=unit(264);
  assert.ok(!z.traits.spring,'The leap is innate');
  assert.ok(b.pounce(z,target));clear(b);
  const dest=position(z),hp=target.hp;
  assert.ok(dest.x>blocker.x&&z.leap&&distance(target,z)<=34);
  assert.ok(!b.pounce(z,target));
  if(door)assert.equal(b.f.doors.size,1);
  z.cd=0;b.zombie(z);
  assert.equal(target.hp,hp);
  for(let n=0;n<16&&z.leap;n++)b.zombie(z);
  assert.ok(!z.leap&&target.hp<hp);clear(b);
  z.springCD=0;z.slow=1;Object.assign(z,{x:225,y:168});
  assert.ok(!b.pounce(z,target));
}
// A scout can dash around an ally without crossing its body.
{
  const {b,unit}=arena(),scout=unit(224,168,false,1),walker=unit(164,168,true),ally=unit(260);
  const start=position(scout);scout.skills.dash=1;
  assert.ok(b.dash(scout,walker),'An open diagonal dash should be available');
  clear(b);
  const dx=scout.x-start.x,dy=scout.y-start.y;
  const t=Math.max(0,Math.min(1,((ally.x-start.x)*dx+(ally.y-start.y)*dy)/(dx*dx+dy*dy)));
  assert.ok(distance({x:start.x+t*dx,y:start.y+t*dy},ally)>=28-tolerance,'Dash crossed a teammate');
}
console.log('PASS: NPC spacing, turning bodies, mech spawn, melee, rally, doors, pounces and dashes.');
