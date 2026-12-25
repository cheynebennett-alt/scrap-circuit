// Incubation is a movement hazard, never an attack target.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,TURNING_CLEARANCE}=require('./sim.js');
assert.equal(TURNING_CLEARANCE,82);
const at=x=>({x,y:120}),distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const wall='#'.repeat(17),open='#'+'.'.repeat(15)+'#';
function arena(mid=open,narrow=false){
  const b=new Battle(0,false,{},771);
  const side=narrow?wall:open;
  b.f=new Field([wall,side,mid,side,wall]);
  b.units=[];b.refresh();b.next=Infinity;b.started=true;
  return b;
}
function fall(b,x){
  const m=b.spawn(at(x),0,0,'medic');
  b.hurtMerc(m,101*m.max);b.refresh();
  assert.equal(m.incubate,5);
  return m;
}
// No attacking zombie is needed to trigger retreat. An arriving merc waits
// for its animation, then moves away even under its three-second shield.
for(const arriving of [false,true]){
  const b=arena(),m=b.spawn(at(240),0,0,'medic'),ally=fall(b,280);
  if(arriving){
    m.protection=3;m.entry={...at(240),at:0,delay:0};
    for(let n=0;n<6;n++)b.step();
    assert.ok(m.entry);assert.equal(m.x,240);assert.equal(m.y,120);
  }
  for(let n=0;n<65;n++)b.step();
  assert.ok(!m.entry&&ally.incubate>0&&distance(m,ally)>=TURNING_CLEARANCE);
  assert.ok(!b.events.some(e=>e.key==='rifle'));
  if(arriving)assert.ok(m.protection>0);
}
// Recover a veteran's star after incubation. Even a 200-star carrier
// leaves only one star for the next survivor.
{
  const b=arena(),ally=b.spawn(at(280),0,0,'medic');
  const share=b.rollPack({...at(280),ready:0,life:44,rank:200,mechPack:true});
  b.packs=[share];b.collectPack(ally);assert.equal(ally.star,1);
  b.promote(ally,199);assert.equal(ally.star,200);
  b.packs=[];
  const m=b.spawn(at(260),0,0,'medic');b.promote(m,3);
  b.hurtMerc(ally,101*ally.max);b.refresh();
  const p=b.packs[0];assert.ok(!p.mechPack&&p.rank===1&&!p.weapon&&!p.ability);
  for(let n=1;n<Math.round(5/STEP);n++){
    b.step();
    assert.ok(!p.used&&m.loot!==p&&ally.incubate>0);
    if(n===60){
      // Even a survivor pushed directly onto the open pack must wait.
      assert.ok(b.time>=p.ready);
      Object.assign(m,at(280));b.collectPack(m);
      assert.ok(!p.used&&m.star===3);
    }
  }
  b.step();
  assert.equal(ally.team,'zombie');assert.equal(ally.protection,3);
  assert.equal(ally.star,200);assert.equal(ally.gear,0);assert.ok(!ally.mechGear);
  for(let i=0;i<89&&!p.used;i++)b.step();
  assert.ok(p.used&&ally.protection>0);assert.equal(m.star,4);
  assert.equal(m.gear,0);assert.equal(m.packsTaken,1);
}
// A hacked trap starts incubation after the frame's roster refresh.
// Other mercs should still react and fire at a live opponent this frame.
{
  const b=arena(),m=b.spawn(at(240),0,0,'medic'),z=fall(b,400);
  b.turn(z);z.protection=0;z.cd=10;b.packs=[];
  const ally=b.spawn(at(280),0,0,'medic');ally.hp=1;
  b.traps=[{...at(280),hacked:true,life:4,arm:0}];m.cd=0;b.refresh();
  b.step();
  assert.equal(ally.incubate,5);assert.ok(distance(m,ally)>40);
  assert.ok(z.hp<z.max&&b.events.some(e=>e.key==='rifle'));
}
// A closed door or solid wall between neighbours blocks the danger.
for(const barrier of ['#','D']){
  const b=arena('#....'+barrier+'..........#');
  const m=b.spawn(at(226),0),ally=fall(b,302);b.packs=[];
  assert.ok(!b.f.visible(m,ally)&&distance(m,ally)<TURNING_CLEARANCE);
  for(let i=0;i<30;i++)b.step();
  assert.equal(m.x,226);assert.equal(m.y,120);assert.equal(b.breaches,0);
}
// Drop a stale reservation immediately, without waiting for the next
// squad assignment. An unrelated safe pack is still worth pursuing.
{
  const b=arena(),m=b.spawn(at(240),0,0,'medic'),ally=b.spawn(at(400),1);
  const near=b.rollPack({...at(350),rank:5,ready:0,life:44});
  b.packs=[near];m.loot=near;
  b.hurtMerc(ally,ally.hp*101);b.merc(m);
  assert.ok(!m.loot);assert.equal(m.x,240);
  const safe=b.rollPack({...at(160),rank:1,ready:0,life:44});
  b.packs.push(safe);b.refresh();b.assign();
  assert.equal(m.loot,safe);
}
// Do not cross a turning unit in a single-tile hallway to claim safe loot
// on its far side, even if a previous assignment still points there.
{
  const b=arena(open,true),m=b.spawn(at(158),0,0,'medic'),ally=fall(b,300);
  const p=b.rollPack({...at(430),rank:3,ready:0,life:44});
  b.packs=[p];m.loot=p;
  for(let i=0;i<140;i++){
    b.step();
    assert.ok(distance(m,ally)>=TURNING_CLEARANCE&&b.f.clear(m.x,m.y));
  }
  assert.ok(ally.incubate>0&&!p.used);
}
// A scout must not dash away from a real enemy into the turning teammate
// behind it. Waiting is fine if every possible landing is unsafe.
{
  const b=arena(),m=b.spawn(at(326),1),z=fall(b,371);
  b.turn(z);z.protection=0;
  const ally=fall(b,225);
  m.skills.dash=1;b.dash(m,z);
  assert.ok(distance(m,ally)>=TURNING_CLEARANCE);
}
console.log('PASS: mercs avoid turning teammates, wait for loot, respect cover and entry, and fire at active zombies.');
