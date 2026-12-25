// Run with node game/ammo-test.cjs. Fresh rolls, split loot and repeated recovery.
const assert=require('node:assert/strict');
const {collectForMech}=require('./fixture.cjs');
const {Battle}=require('./sim.js');
const types=['penetration','ricochet'];
const pos=({x,y})=>({x,y});
const add=(counts,id,n=1)=>{counts[id]=(counts[id]||0)+n};
const live=b=>b.packs.filter(p=>!p.used&&p.life>0);
function arena(){
  const b=new Battle(6,false,{},2071);
  b.units=[];b.refresh();b.wave=5;b.time=10;
  return b;
}
function pickup(b,m,p){
  Object.assign(m,pos(p));b.time=Math.max(b.time,p.ready);
  const before=m.star;
  b.collectPack(m);assert.ok(p.used);assert.equal(m.star,before+1);
}
function noRoll(){assert.fail('An existing upgrade was rerolled')}

// Every weapon and ability can receive each upgrade. Rolling ammo must
// neither perturb the existing gear stream nor reroll a previewed item.
{
  const b=arena(),control=arena(),seen=new Set();
  for(let i=0;i<1024;i++){
    const p=b.rollPack({}),q=control.rollPack({ammo:'penetration'});
    assert.ok(types.includes(p.ammo));
    assert.equal(p.weapon,q.weapon);assert.equal(p.ability,q.ability);
    assert.equal(q.ammo,'penetration');
    seen.add([p.weapon,p.ability,p.ammo].join('/'));
    assert.deepEqual(b.rollPack({...p}),p);
  }
  assert.equal(seen.size,6*6*2);
  for(const key of ['combatRoll','specRoll','classRoll','evolution'])assert.equal(b[key](),control[key]());
  const boundary=[0,.49999,.5,.99999].map(value=>{
    b.ammoRoll=()=>value;return b.rollPack({}).ammo;
  });
  assert.equal(boundary[0],boundary[1]);assert.equal(boundary[2],boundary[3]);
  assert.deepEqual(new Set(boundary),new Set(types));
}
// An ordinary pack keeps its rolled upgrade after the donor turns, and
// a second pickup attempt must not grant another copy.
{
  const b=arena(),c=b.mechPoint(),m=b.spawn(c,0),donor=b.spawn(c,2);
  assert.deepEqual(m.ammo,{});
  b.hurtMerc(donor,donor.max*101);b.refresh();
  const [p]=live(b);
  assert.ok(types.includes(p.ammo));
  b.ammoRoll=noRoll;b.gearRoll=noRoll;
  b.turn(donor);b.refresh();pickup(b,m,p);b.collectPack(m);
  assert.deepEqual(m.ammo,{[p.ammo]:1});assert.equal(m.gear,1);
}
// The mech collects 13 ordinary upgrades. Only the five fresh
// sets need new ammo rolls, even when the recipient changes repeatedly.
{
  const b=arena(),centre=b.mechPoint(),expected={};
  const originals=Array.from({length:13},(_,i)=>{
    const ammo=types[i%2];add(expected,ammo);
    return b.rollPack({...centre,ammo,rank:15,ready:b.time+1,life:44});
  });
  b.ammoRoll=noRoll;
  const boss=b.spawnMech();
  assert.equal(boss.star,b.wave);assert.equal(boss.gear,0);
  collectForMech(b,boss,originals);b.promote(boss,200-boss.star);
  assert.equal(boss.star,200);assert.deepEqual(boss.ammo,expected);
  let rolls=0;b.ammoRoll=()=>++rolls%2 ? .1 : .9;
  boss.protection=0;b.hurtMerc(boss,boss.max*101);
  const shares=live(b);assert.equal(shares.length,5);assert.equal(rolls,5);
  b.ammoRoll=noRoll;b.gearRoll=noRoll;
  let carrier=b.spawn(centre,0);
  const contents=Object.fromEntries(Object.entries(expected).map(([id,count])=>[id,count/shares.length]));
  for(const p of shares){
    assert.equal(p.rank,1);assert.equal(p.sourceRank,200);
    assert.deepEqual(p.inherited.ammo,contents);
    assert.ok(types.includes(p.ammo));add(expected,p.ammo);
    pickup(b,carrier,p);
  }
  assert.equal(carrier.star,5);assert.equal(carrier.gear,18);
  assert.deepEqual(carrier.ammo,expected);
  // Recovered packs expose one existing upgrade and all remaining stacks.
  // Recipients already own an ordinary pack. No extra rolls or lost copies.
  for(const [slot,ammo] of [[1,'ricochet'],[7,'penetration'],[4,'ricochet']]){
    b.hurtMerc(carrier,carrier.max*101);b.refresh();
    const [drop]=live(b);assert.ok(drop.mechPack);assert.equal(drop.rank,1);
    const stacks={...drop.inherited.ammo};
    assert.ok(types.includes(drop.ammo));add(stacks,drop.ammo);
    assert.deepEqual(stacks,expected);
    const level=carrier.star;
    b.turn(carrier);b.refresh();assert.equal(carrier.star,level);assert.deepEqual(carrier.ammo,{});
    const next=b.spawn(drop,slot);
    const own=b.rollPack({...pos(drop),rank:1,ready:b.time,life:44,weapon:'cryo',ability:'repair',ammo});
    b.packs.push(own);pickup(b,next,own);add(expected,ammo);
    pickup(b,next,drop);b.collectPack(next);
    assert.deepEqual(next.ammo,expected);
    assert.equal(next.star,2);
    assert.equal(next.gear,expected.penetration+expected.ricochet);
    carrier=next;
  }
}
console.log('PASS: 72 gear and ammo combinations, exact split, stacked upgrades, mech ammo pickups, conversion and three recoveries.');
