// Run with node game/ammo-test.cjs. Arrival rolls, gold loot and conversion.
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
  b.collectPack(m);assert.ok(p.used);assert.equal(m.star,before+(p.mechPack?p.rank:1));
}
function noRoll(){assert.fail('An existing upgrade was rerolled')}

// Every weapon and ability can receive each upgrade. Rolling ammo must
// neither perturb the existing gear stream nor reroll a previewed item.
{
  const b=arena(),control=arena(),seen=new Set();
  for(let i=0;i<1024;i++){
    const p=b.rollPack({mechPack:true}),q=control.rollPack({mechPack:true,ammo:'penetration'});
    assert.ok(types.includes(p.ammo));
    assert.equal(p.weapon,q.weapon);assert.equal(p.ability,q.ability);
    assert.equal(q.ammo,'penetration');
    seen.add([p.weapon,p.ability,p.ammo].join('/'));
    assert.deepEqual(b.rollPack({...p}),p);
  }
  assert.equal(seen.size,6*6*2);
  for(const key of ['combatRoll','specRoll','classRoll','evolution'])assert.equal(b[key](),control[key]());
  const boundary=[0,.49999,.5,.99999].map(value=>{
    b.ammoRoll=()=>value;return b.rollPack({mechPack:true}).ammo;
  });
  assert.equal(boundary[0],boundary[1]);assert.equal(boundary[2],boundary[3]);
  assert.deepEqual(new Set(boundary),new Set(types));
}
// No equipment or roll when a Merc dies and another collects the pack.
{
  const b=arena(),c=b.mechPoint(),m=b.spawn(c,0),donor=b.spawn(c,2);
  assert.deepEqual(m.ammo,{});b.ammoRoll=noRoll;b.gearRoll=noRoll;
  b.hurtMerc(donor,donor.max*101);b.refresh();
  const [p]=live(b);
  assert.ok(!p.ammo&&!p.weapon&&!p.ability);
  b.turn(donor);b.refresh();pickup(b,m,p);b.collectPack(m);
  assert.deepEqual(m.ammo,{});assert.equal(m.gear,0);assert.equal(m.star,1);
}
// Legacy fields on thirteen ordinary packs are discarded. Only the
// five starter kits roll new ammo on arrival, and each is collectible once.
{
  const b=arena(),centre=b.mechPoint(),expected={};
  const originals=Array.from({length:13},(_,i)=>{
    const ammo=types[i%2];
    return b.rollPack({...centre,ammo,rank:15,ready:b.time+1,life:44});
  });
  let rolls=0;b.ammoRoll=()=>++rolls%2 ? .1 : .9;
  const boss=b.spawnMech();
  assert.equal(rolls,5);assert.equal(boss.reserveKits.length,5);
  b.ammoRoll=noRoll;b.gearRoll=noRoll;
  assert.equal(boss.star,b.wave);assert.equal(boss.gear,0);
  collectForMech(b,boss,originals);b.promote(boss,200-boss.star);
  assert.equal(boss.star,200);assert.deepEqual(boss.ammo,expected);
  boss.protection=0;b.hurtMerc(boss,boss.max*101);
  const shares=live(b);assert.equal(shares.length,5);assert.equal(rolls,5);
  const carrier=b.spawn(centre,0);
  for(const p of shares){
    assert.equal(p.rank,40);assert.equal(p.sourceRank,200);
    assert.equal(p.inherited,undefined);
    assert.ok(types.includes(p.ammo));add(expected,p.ammo);
    pickup(b,carrier,p);
  }
  assert.equal(carrier.star,200);assert.equal(carrier.gear,5);
  assert.deepEqual(carrier.ammo,expected);
  assert.deepEqual(expected,{penetration:3,ricochet:2});
  b.hurtMerc(carrier,carrier.max*101);b.refresh();
  const [drop]=live(b);assert.ok(!drop.mechPack&&!drop.ammo);assert.equal(drop.rank,1);
  b.turn(carrier);b.refresh();assert.equal(carrier.star,200);assert.deepEqual(carrier.ammo,{});
  const next=b.spawn(drop,1);pickup(b,next,drop);b.collectPack(next);
  assert.deepEqual(next.ammo,{});assert.equal(next.star,1);assert.equal(next.gear,0);
}
console.log('PASS: 72 gear and ammo combinations, isolated RNG, five complete wreck kits, stacked upgrades and star-only Merc drops.');
