// Run with node game/relay-test.cjs. Exercise conversions and real mech loot.
const assert=require('node:assert/strict');
const {Battle,STEP,evolutionCount,mercOptions}=require('./sim.js');
const spot=({x,y})=>({x,y});
const floor=b=>b.packs.filter(p=>!p.used&&p.life>0);
function arena(){
  const b=new Battle(6,false,{},200);
  b.units=[];b.refresh();b.wave=5;b.time=10;
  return b;
}
function grant(b,m,weapon,ability){
  const p=b.rollPack({...spot(m),rank:1,weapon,ability,life:44,ready:b.time});
  const before=m.star;
  b.packs.push(p);b.collectPack(m);assert.ok(p.used);assert.equal(m.star,before+1);
}
function defeat(b,m){
  assert.equal(floor(b).length,0);
  b.hurtMerc(m,m.max*101);b.hurtMerc(m,m.max*101);
  assert.equal(m.incubate,5);assert.equal(floor(b).length,1);
  const [p]=floor(b);
  assert.deepEqual(spot(p),spot(m));
  assert.equal(p.rank,1);
  for(const k of ['weapon','ability','ammo','mechPack','inherited','carrierId'])assert.ok(!(k in p));
  assert.equal(p.ready,b.time+1.5);assert.equal(p.life,Infinity);
  return p;
}
// No gear roll, even for an elite veteran.
for(const star of [0,200]){
  const b=arena(),m=b.spawn(b.mechPoint(),0);
  if(star){grant(b,m,'cryo','repair');b.promote(m,star-1)}
  assert.equal(m.star,star);
  b.gearRoll=b.ammoRoll=()=>assert.fail('Merc death rolled gear');
  defeat(b,m);
}
// The first carrier can use the wreck kit. Its successor earns one star.
{
  const b=arena(),boss=b.spawnMech();boss.protection=0;
  b.hurtMerc(boss,boss.max*101);
  const [share]=floor(b),m=b.spawn(share,0);
  b.packs=[share];b.time=share.ready;b.collectPack(m);
  assert.equal(m.star,1);assert.equal(m.gear,1);
  const p=defeat(b,m),next=b.spawn(p,2);
  b.time=p.ready;b.collectPack(next);
  assert.ok(!p.used&&m.incubate>0);
  b.turn(m);b.refresh();b.collectPack(next);
  assert.equal(next.star,1);assert.equal(next.gear,0);
  assert.deepEqual([next.weapons,next.abilities,next.ammo],[{},{},{}]);
}
// A veteran takes one or five wreck kits plus ordinary packs before and
// after. Each death grants a single star and clears the whole inventory.
for(const shares of [1,5]){
  const b=arena(),c=b.mechPoint();
  let m=b.spawn(c,0);
  grant(b,m,'laser','siphon');
  b.promote(m,198-39*shares);
  for(let i=0;i<10;i++)b.packs.push(b.rollPack({
    ...c,rank:1,weapon:i<5?'rail':'cryo',
    ability:i<5?'pulse':'repair',ready:b.time+1,life:44
  }));
  const ordinary=floor(b);
  b.gearRoll=()=>0;
  const boss=b.spawnMech();
  assert.equal(boss.gear,0);assert.equal(boss.star,15);boss.protection=0;
  assert.equal(ordinary.length,10);assert.deepEqual(floor(b),[]);assert.equal(boss.packsTaken,10);
  b.time=ordinary[0].ready;
  for(const pack of ordinary){b.collectPack(m);assert.ok(pack.used)}
  assert.equal(m.gear,0);assert.equal(m.packsTaken,1);assert.equal(boss.gear,0);
  b.promote(boss,195-boss.star);
  b.gearRoll=b.ammoRoll=()=>assert.fail("Wreck rerolled its starter supplies");
  b.hurtMerc(boss,boss.max*101);
  const drops=floor(b);
  assert.equal(drops.length,5);
  assert.ok(drops.every(p=>p.rank===39&&p.sourceRank===195));
  for(const p of drops.slice(0,shares)){
    Object.assign(m,spot(p));b.time=p.ready;b.collectPack(m);
    assert.ok(p.used);
  }
  // Set aside any unrelated shares to isolate the carrier's own drop.
  b.packs=[];
  grant(b,m,'tesla','haste');
  assert.equal(m.star,200);assert.equal(m.gear,shares);assert.equal(m.packsTaken,2+shares);
  assert.deepEqual(m.weapons,{rail:shares});
  assert.deepEqual(m.abilities,{pulse:shares});
  assert.equal(m.upgrades.length,evolutionCount(200));
  assert.ok(m.upgrades.every(k=>mercOptions(m.kind).includes(k)));
  b.gearRoll=b.ammoRoll=()=>assert.fail('An ordinary pack rolled gear');
  for(const slot of [2,7,4]){
    if(slot===7)b.promote(m,2); // Later promotions must not increase the pickup reward.
    if(m.gear)m.gearCD.rail=m.gearCD.pulse=5;
    const star=m.star,p=defeat(b,m);
    b.turn(m);b.refresh();
    assert.equal(m.team,'zombie');assert.equal(m.star,star);
    assert.equal(m.mechGear,false);assert.deepEqual(m.gearCD,{});
    assert.deepEqual(m.upgrades,[]);assert.deepEqual(m.skills,{});
    assert.equal(m.gear,0);assert.deepEqual([m.weapons,m.abilities,m.ammo],[{},{},{}]);
    const next=b.spawn(p,slot),other=b.spawn(p,1);
    grant(b,next,'laser','siphon');
    b.time=p.ready-STEP;b.collectPack(next);assert.ok(!p.used);
    b.time=p.ready;m.protection=0;m.cd=10;b.stance='feed';b.zombie(m);b.collectPack(m);
    assert.equal(m.star,star);assert.equal(m.gear,0);assert.ok(!p.used);
    const before=b.recovered;
    b.collectPack(next);b.collectPack(other);b.collectPack(next);
    assert.ok(p.used);assert.equal(b.recovered,before+1);
    assert.equal(other.star,0);assert.equal(other.gear,0);
    assert.equal(next.star,2);assert.equal(next.gear,0);assert.equal(next.packsTaken,2);
    assert.equal(next.upgrades.length,2);assert.ok(next.upgrades.every(k=>mercOptions(next.kind).includes(k)));
    assert.deepEqual([next.weapons,next.abilities,next.ammo],[{},{},{}]);
    m=next;
  }
}
console.log('PASS: 200★ Mercs retain their level on conversion and drop exactly 1★. No inherited gear. Delays, pickup competition and three generations verified.');
