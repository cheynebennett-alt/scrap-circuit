// Track item combinations as well as counts. The same gun with two
// different ammo upgrades must survive once with each of those upgrades.
const assert=require('node:assert/strict');
const {Battle,packWeapons,packAbilities,evolutionCount,mechDistribution}=require('./sim.js');
const guns=Object.keys(packWeapons),powers=Object.keys(packAbilities);
const kit=i=>({weapon:guns[i%guns.length],ability:powers[Math.floor(i/6)%powers.length],
  ammo:Math.floor(i/36)%2?'penetration':'ricochet'});
const signature=items=>items.map(k=>[k.weapon,k.ability,k.ammo].join('/')).sort();
const noRoll=()=>assert.fail('Existing equipment or a star-only share was rerolled');
function arena(seed){
  const b=new Battle(6,!!(seed%2),{},seed,true);
  b.units=[];b.refresh();b.wave=5;b.time=10;
  return b;
}
function equipped(u,items){
  assert.equal(u.gear,items.length);
  for(const [field,key] of [['weapons','weapon'],['abilities','ability'],['ammo','ammo']]){
    const expected={};
    for(const k of items)expected[k[key]]=(expected[k[key]]||0)+1;
    assert.deepEqual(u[field],expected);
  }
}
function destroy(b,boss,items){
  b.gearRoll=b.ammoRoll=noRoll;
  const preview=mechDistribution(boss);
  assert.deepEqual(mechDistribution(boss),preview);
  boss.protection=0;
  b.hurtMerc(boss,boss.max*200);b.hurtMerc(boss,boss.max*200);
  const drops=b.packs.filter(p=>!p.used);
  assert.equal(drops.length,5);
  assert.equal(drops.reduce((n,p)=>n+p.rank,0),boss.star);
  assert.deepEqual(drops.map(({rank,kits})=>({rank,kits})),preview);
  const counts=drops.map(p=>p.kits.length);
  assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
  assert.deepEqual(signature(drops.flatMap(p=>p.kits)),signature(items));
  for(const p of drops){
    assert.ok(p.mechPack);
    if(!p.kits.length)assert.ok(!p.weapon&&!p.ability&&!p.ammo);
    else assert.deepEqual([p.weapon,p.ability,p.ammo],[p.kits[0].weapon,p.kits[0].ability,p.kits[0].ammo]);
  }
  return drops;
}
// An empty Mech has a starter supply already assigned at arrival.
// It never equips those reserve items as extra combat gear.
for(const empty of [false,true]){
  const b=arena(471);
  if(empty)b.packs=[{...b.mechPoint(),rank:8,ready:30,mechPack:true,kits:[],life:Infinity}];
  const boss=b.spawnMech();
  assert.equal(boss.star,empty?13:5);assert.equal(boss.landingGold,Number(empty));
  equipped(boss,[]);
  const starter=structuredClone(boss.reserveKits);
  assert.equal(starter.length,5);
  for(const item of starter)assert.ok(packWeapons[item.weapon]&&packAbilities[item.ability]&&
    ['ricochet','penetration'].includes(item.ammo));
  const drops=destroy(b,boss,starter);
  assert.ok(drops.every(p=>p.kits.length===1));
}
// Partial salvage, exact splits, surplus gear, all 72 combinations and duplicates.
for(const count of [1,2,3,4,5,6,9,10,11,37,72,149]){
  const b=arena(135+count),origin=b.mechPoint();
  const original=Array.from({length:count},(_,i)=>kit(i*17));
  // Legacy gold data with one set of fields per pack.
  b.packs=original.map((k,i)=>({...origin,...k,rank:1+i%5,ready:11,life:Infinity,mechPack:true}));
  const initialStars=b.packs.reduce((n,p)=>n+p.rank,b.wave);
  b.gearRoll=b.ammoRoll=noRoll;
  const boss=b.spawnMech();
  assert.equal(boss.star,initialStars);assert.equal(boss.landingGold,count);
  equipped(boss,original);
  assert.deepEqual(boss.reserveKits,[]);assert.deepEqual(boss.carriedKits,original);
  for(let sites=1;sites<=5;sites++){
    const layout=mechDistribution(boss,sites);
    assert.equal(layout.length,sites);
    assert.equal(layout.reduce((s,p)=>s+p.rank,0),initialStars);
    layout.forEach((part,i)=>assert.deepEqual(part.kits,original.filter((_,j)=>j%sites===i)));
  }
  const first=destroy(b,boss,original);
  // Next boss arrives while the earlier wreck is still in flight.
  b.wave=10;const next=b.spawnMech();
  assert.equal(next.star,initialStars+10);assert.equal(next.landingGold,5);
  assert.equal(next.packsTaken,5);assert.equal(b.packs.length,0);
  assert.ok(first.every(p=>p.used));
  equipped(next,original);
  const final=destroy(b,next,original);
  const carrier=b.spawn(origin,1,0,'scout');
  let total=0;const issued=[];
  for(const p of final){
    carrier.x=p.x;carrier.y=p.y;
    b.time=p.ready-.1;b.collectPack(carrier,p);assert.ok(!p.used);
    b.time=p.ready;b.collectPack(carrier,p);b.collectPack(carrier,p);
    total+=p.rank;issued.push(...p.kits);
    assert.ok(p.used);assert.equal(carrier.star,total);
    assert.equal(carrier.upgrades.length,evolutionCount(total));equipped(carrier,issued);
  }
  assert.equal(carrier.star,next.star);assert.equal(carrier.packsTaken,5);
  assert.equal(b.recovered,5);equipped(carrier,original);
  b.hurtMerc(carrier,carrier.max*200);b.turn(carrier);
  const [ordinary]=b.packs.filter(p=>!p.used);
  assert.equal(ordinary.rank,1);assert.ok(!ordinary.kits&&!ordinary.mechPack);
  equipped(carrier,[]);assert.deepEqual(carrier.carriedKits,[]);assert.equal(carrier.star,next.star);
}
console.log('PASS: Starter supplies, star-only shares and 1–149 inherited kits through two wrecks, one collection per pack and conversion.');
