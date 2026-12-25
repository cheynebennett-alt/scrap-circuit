// Run with node game/relay-test.cjs. Exercise conversions and real mech loot.
const assert=require('node:assert/strict');
const {Battle,STEP}=require('./sim.js');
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
  assert.equal(p.ready,b.time+1.5);assert.equal(p.life,44);
  return p;
}
// An ordinary merc still rolls a fresh pair, worth one star at any rank.
for(const star of [0,200]){
  const b=arena(),m=b.spawn(b.mechPoint(),0);
  if(star){grant(b,m,'cryo','repair');b.promote(m,star-1)}
  assert.equal(m.star,star);
  b.gearRoll=()=>0;
  const p=defeat(b,m);
  assert.ok(!p.mechPack);
  assert.equal(p.weapon,'rail');assert.equal(p.ability,'pulse');
}
// A mech grants one fresh set per share. Do not mint another pair
// when that is the only gear on the carrier.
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
  assert.ok(p.mechPack);assert.equal(next.star,1);assert.equal(next.gear,1);
  assert.deepEqual(next.weapons,{[share.weapon]:1});
  assert.deepEqual(next.abilities,{[share.ability]:1});
}
// A veteran takes one or five shares plus gear on either side of the
// wreck pickup. Cargo survives each handoff, but only one star transfers.
for(const shares of [1,5]){
  const b=arena(),c=b.mechPoint();
  let m=b.spawn(c,0);
  grant(b,m,'laser','siphon');
  b.promote(m,188-shares);
  for(let i=0;i<10;i++)b.packs.push(b.rollPack({
    ...c,rank:1,weapon:i<5?'rail':'cryo',
    ability:i<5?'pulse':'repair',ready:b.time+1,life:44
  }));
  const ordinary=floor(b);
  const boss=b.spawnMech();
  assert.equal(boss.gear,0);assert.equal(boss.star,5);boss.protection=0;
  assert.equal(ordinary.length,10);assert.deepEqual(floor(b),ordinary);
  b.time=ordinary[0].ready;
  for(const pack of ordinary){b.collectPack(m);assert.ok(pack.used)}
  assert.equal(m.gear,11);assert.equal(boss.gear,0);
  b.promote(boss,195);
  b.gearRoll=()=>0;
  b.hurtMerc(boss,boss.max*101);
  const drops=floor(b);
  assert.equal(drops.length,5);
  assert.ok(drops.every(p=>p.rank===1&&p.sourceRank===200));
  for(const p of drops.slice(0,shares)){
    Object.assign(m,spot(p));b.time=p.ready;b.collectPack(m);
    assert.ok(p.used);
  }
  // Set aside any unrelated shares to isolate the carrier's own drop.
  b.packs=[];
  grant(b,m,'tesla','haste');
  assert.equal(m.star,200);assert.equal(m.gear,12+shares);
  assert.deepEqual(m.weapons,{laser:1,rail:5+shares,cryo:5,tesla:1});
  assert.deepEqual(m.abilities,{siphon:1,pulse:5+shares,repair:5,haste:1});
  b.gearRoll=()=>assert.fail('A recovered loadout must not reroll');
  for(const slot of [2,7,4]){
    if(slot===7)b.promote(m,2); // Later promotions must not increase the pickup reward.
    m.gearCD.rail=m.gearCD.pulse=5;
    const {star,gear}=m,weapons={...m.weapons},abilities={...m.abilities};
    const p=defeat(b,m);
    assert.ok(p.mechPack);
    assert.equal(p.inherited.gear,gear-1);
    assert.ok(weapons[p.weapon]&&abilities[p.ability]);
    b.turn(m);b.refresh();
    assert.equal(m.team,'zombie');assert.equal(m.star,star);
    assert.equal(m.mechGear,false);assert.deepEqual(m.gearCD,{});
    assert.equal(m.gear,0);assert.deepEqual(m.weapons,{});assert.deepEqual(m.abilities,{});
    const next=b.spawn(p,slot),other=b.spawn(p,1);
    // The next carrier already holds another copy of one of the pairs.
    grant(b,next,'laser','siphon');
    next.gearCD.laser=2;next.gearCD.siphon=3;
    b.time=p.ready-STEP;b.collectPack(next);assert.ok(!p.used);
    b.time=p.ready;m.protection=0;m.cd=10;b.stance='feed';b.zombie(m);b.collectPack(m);
    assert.equal(m.star,star);assert.equal(m.gear,0);assert.ok(!p.used);
    b.wave+=5;
    const later=b.spawnMech();
    assert.equal(later.star,b.wave);assert.equal(later.gear,0);
    later.protection=0;Object.assign(later,spot(p));b.collectPack(later);
    assert.ok(!p.used);assert.equal(floor(b)[0],p);
    const before=b.recovered;
    // Mech arrival separates the test actors. Restore the intended pickup
    // location after probing each ineligible carrier.
    Object.assign(next,spot(p));
    b.collectPack(next);b.collectPack(other);b.collectPack(next);
    assert.ok(p.used);assert.equal(b.recovered,before+1);
    assert.equal(other.star,0);assert.equal(other.gear,0);
    assert.equal(next.star,2);assert.equal(next.gear,gear+1);
    const ratio=11/12;
    assert.ok(Math.abs(next.gearCD.laser-2*ratio)<1e-8);
    assert.ok(Math.abs(next.gearCD.siphon-3*ratio)<1e-8);
    assert.equal(next.gearCD.rail,0);assert.equal(next.gearCD.pulse,0);
    weapons.laser++;abilities.siphon++;
    assert.deepEqual(next.weapons,weapons);assert.deepEqual(next.abilities,abilities);
    m=next;
  }
}
console.log('PASS: 200★ carriers keep their rank on conversion and drop 1★. All gear survives three transfers. Ordinary drops, conversion, delays and exclusive pickup verified.');
