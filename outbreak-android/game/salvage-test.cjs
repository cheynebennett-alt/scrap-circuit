// Siege Mech wreckage scatters across the arena. Only living mercs can claim it.
const assert=require('node:assert/strict');
const {collectForMech}=require('./fixture.cjs');
const {Battle,Field,STEP,packWeapons,packAbilities}=require('./sim.js');
const wall='#'.repeat(33),lane='#'+'.'.repeat(31)+'#';
const pos=({x,y})=>({x,y});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' expected '+b);
function checkScatter(b,boss){
  const drops=b.packs.filter(p=>p.mechPack);
  const count=5;
  assert.equal(drops.length,count);
  assert.deepEqual(drops.map(p=>p.rank),[1,1,1,1,1]);
  close(drops.reduce((sum,p)=>sum+p.inherited.gear,0),boss.gear);
  const costs=b.f.field(b.f.cell(boss));
  const cells=new Set();
  for(const p of drops){
    const cell=b.f.cell(p);
    assert.ok(!cells.has(cell));cells.add(cell);
    assert.notEqual(cell,b.f.cell(boss));
    assert.ok(b.f.clear(p.x,p.y)&&'.ABC'.includes(b.f.raw[cell]));
    assert.ok(costs[cell]<9999,'Reachable through open ground or breakable doors');
    assert.equal(p.life,44);assert.equal(p.ready,b.time+1.5);
    assert.ok(packWeapons[p.weapon]&&packAbilities[p.ability]);
    const kit=p.inherited;
    close(kit.gear,boss.gear/count);
    assert.equal(p.shareCount,count);assert.equal(p.shareIndex,drops.indexOf(p)+1);
    assert.equal(p.sourceRank,boss.star);assert.equal(p.sourceId,boss.id);
    for(const key of ['weapons','abilities','ammo']){
      assert.notEqual(kit[key],boss[key]);
      close(Object.values(kit[key]).reduce((a,n)=>a+n,0),kit.gear);
      for(const [id,copies] of Object.entries(boss[key]))close(kit[key][id],copies/count);
    }
  }
  return drops;
}
function guard(b,p,protectedSpawn=false){
  const z=b.spawn(p,0,0,'medic');
  b.hurtMerc(z,z.max*101);b.turn(z);
  assert.equal(z.team,'zombie');z.summonCD=z.poolCD=100; // Isolate movement and ordinary essence pickup.
  // Remove ordinary conversion gear, keeping other drops untouched.
  assert.ok(!b.packs.pop().mechPack);
  if(!protectedSpawn)z.protection=0;
  return z;
}
function wreck(roll){
  const b=new Battle(6,false,{},91);
  b.units=[];b.f=new Field([wall,lane,lane,lane,wall]);b.refresh();
  b.wave=5;b.time=10;b.tick=300;b.started=true;b.next=Infinity;
  const centre=b.mechPoint();
  const at=offset=>({x:centre.x+offset,y:centre.y});
  const original=b.rollPack({...at(560),rank:4,life:44,ready:100});
  b.packs.push(original);
  const boss=b.spawnMech();boss.protection=0;
  assert.equal(boss.star,5);assert.equal(boss.gear,0);
  assert.equal(b.packs[0],original);assert.ok(!original.used);
  for(const x of [288,480]){
    const victim=guard(b,at(x));
    const before=boss.star;
    b.hit(victim,victim.max*101,boss);
    assert.ok(victim.dead);assert.equal(boss.star,before+1);
    b.hit(victim,victim.max*101,boss);assert.equal(boss.star,before+1);
  }
  assert.equal(boss.kills,2);assert.equal(boss.star,7);
  const prior=b.pools.slice();
  assert.equal(prior.length,2);
  if(roll!==undefined)b.gearRoll=()=>roll;
  b.hurtMerc(boss,boss.max*101);b.hit(boss,boss.max*101,null);b.turn(boss);
  assert.ok(boss.dead);assert.equal(boss.team,'merc');
  assert.equal(b.stats.mechsDestroyed,1);
  assert.deepEqual(b.pools,prior,'No zombie essence from the wreck');
  const drops=checkScatter(b,boss),p=drops[0];
  assert.ok(drops.every(p=>p.inherited.gear===0));
  assert.equal(b.packs.pop(),original); // Isolate the wreck for the AI cases.
  assert.equal(original.ready,100);assert.equal(original.life,44);
  assert.ok(!original.used);
  b.units=[];b.refresh();b.events=[];
  return {b,p,drops,at};
}
function checkLoadout(u,p){
  const {weapons,abilities,gear}=p.inherited;
  assert.equal(u.gear,1+gear);
  assert.deepEqual(u.weapons,{...weapons,[p.weapon]:(weapons[p.weapon]||0)+1});
  assert.deepEqual(u.abilities,{...abilities,[p.ability]:(abilities[p.ability]||0)+1});
}
// Every pack rolls both items on destruction, before a collector is chosen.
{
  const low=wreck(0).drops,high=wreck(.999999).drops;
  for(let i=0;i<low.length;i++){
    assert.notEqual(low[i].weapon,high[i].weapon);
    assert.notEqual(low[i].ability,high[i].ability);
  }
}
for(const protectedSpawn of [false,true])for(const feed of [false,true]){
  const {b,p,drops,at}=wreck();
  const z=guard(b,p,protectedSpawn);b.refresh();
  if(feed)b.stance='feed';
  b.time=p.ready;b.tick=Math.round(b.time/STEP);
  const before=z.star;
  // Move real essence clear of the test positions while checking each pack.
  const essence=b.pools[0];b.pools=[];
  for(const drop of drops){
    Object.assign(z,pos(drop));b.zombie(z);b.collectPack(z);
    assert.equal(z.star,before);assert.equal(z.gear,0);
    assert.ok(!drop.used);assert.equal(b.recovered,0);assert.equal(b.absorbed,0);
  }
  b.pools=[essence];Object.assign(z,at(288));b.zombie(z);
  assert.ok(essence.used);assert.equal(b.absorbed,1);
  assert.equal(essence.rank,1);assert.equal(z.star,before+1);
  assert.ok(!p.used);assert.equal(z.gear,0);
}
{
  const {b,p,drops,at}=wreck();
  const ordinary=b.rollPack({...at(-310),rank:6,ready:p.ready+10,life:44});
  b.packs.push(ordinary);b.wave=10;b.time=p.ready;
  const second=b.spawnMech();b.refresh();
  assert.equal(second.star,10);assert.equal(second.gear,0);
  assert.equal(b.stats.packsConsumed,0);
  second.protection=0;
  Object.assign(second,pos(ordinary));b.collectPack(second);
  assert.ok(!ordinary.used,'Mech collected before the pack was ready');
  b.time=ordinary.ready;
  for(const drop of drops){Object.assign(second,pos(drop));b.collectPack(second)}
  assert.deepEqual(b.packs,[...drops,ordinary]);assert.ok(b.packs.every(d=>!d.used));
  Object.assign(second,pos(ordinary));b.collectPack(second);b.collectPack(second);
  assert.ok(ordinary.used);assert.equal(second.star,11);assert.equal(second.gear,1);
  assert.equal(b.stats.packsConsumed,1);assert.equal(b.recovered,0);
  assert.ok(drops.every(d=>!d.used));
  const survivor=b.spawn(p,0);
  b.collectPack(survivor);
  assert.equal(survivor.star,p.rank);
  checkLoadout(survivor,p);
  Object.assign(survivor,pos(ordinary));b.collectPack(survivor);
  assert.equal(survivor.star,1);assert.equal(survivor.gear,1);
  assert.equal(b.recovered,1);assert.equal(b.stats.packsConsumed,1);
}
{
  const {b,p}=wreck();
  const left=b.spawn({x:p.x-12,y:p.y},0),right=b.spawn({x:p.x+12,y:p.y},1);
  b.promote(left,3);
  b.time=p.ready-STEP;b.collectPack(left);b.collectPack(right);
  assert.ok(!p.used);assert.equal(b.recovered,0);
  b.time=p.ready;b.collectPack(left);b.collectPack(right);b.collectPack(left);
  assert.ok(p.used);assert.equal(b.recovered,1);
  assert.equal(left.star,3+p.rank);checkLoadout(left,p);
  assert.equal(right.star,0);assert.equal(right.gear,0);
}
// Leave one share in the lane to isolate the AI's safety and retrieval logic.
{
  const {b,p}=wreck();b.packs=[p];
  const direction=p.x<b.f.W/2?1:-1;
  const along=d=>({x:p.x+direction*d,y:p.y});
  const near=b.spawn(along(140),0,0,'medic'),far=b.spawn(along(360),1);
  const z=guard(b,p);b.refresh();b.assign();
  assert.ok(!near.loot&&!far.loot,'Avoid a guarded wreck');
  Object.assign(z,along(650));
  b.step();
  assert.equal(near.loot,p);assert.ok(!far.loot);
  assert.equal(near.order,'salvage');
  for(let i=0;i<120&&!p.used;i++)b.step();
  assert.ok(p.used);assert.equal(b.recovered,1);
  assert.equal(near.star,p.rank);checkLoadout(near,p);
  assert.equal(far.gear,0);
  b.step();assert.ok(!b.packs.includes(p));
}
// A veteran keeps its already charging weapons. Inherited copies stack
// with existing equipment and the new pairs, without adding stars twice.
{
  const b=new Battle(6,false,{},200);b.units=[];b.wave=5;b.refresh();
  const c=b.mechPoint(),m=b.spawn(c,0);
  const drop=(weapon,ability,rank=1)=>({...c,weapon,ability,rank,ready:0,life:44});
  b.promote(m,2);b.packs=[drop('rail','pulse',3)];b.collectPack(m);
  assert.equal(m.star,3);
  m.gearCD.rail=2;m.gearCD.pulse=3;
  const boss=b.spawnMech();boss.protection=0;
  collectForMech(b,boss,[drop('rail','repair'),drop('rail','pulse'),drop('cryo','repair')]);
  assert.equal(boss.star,8);assert.equal(boss.gear,3);
  boss.gearCD.cryo=1;boss.gearCD.repair=4;
  b.gearRoll=()=>0; // A new Rail rifle and Repulsor in each share.
  b.hurtMerc(boss,boss.max*101);
  const drops=checkScatter(b,boss);
  for(const {inherited:kit} of drops){
    assert.deepEqual(kit.weapons,{rail:.4,cryo:.2});
    assert.deepEqual(kit.abilities,{pulse:.2,repair:.4});
  }
  for(const p of drops){
    Object.assign(m,pos(p));b.time=p.ready;b.collectPack(m);b.collectPack(m);
    assert.ok(p.used);
  }
  assert.equal(b.recovered,6);assert.equal(m.star,8);assert.equal(m.gear,9);
  assert.equal(m.kind,'heavy');assert.ok(!m.boss);
  assert.deepEqual(m.weapons,{rail:8,cryo:1});
  assert.deepEqual(m.abilities,{pulse:7,repair:2});
  close(m.gearCD.rail,2*(1.3/1.8));close(m.gearCD.pulse,3*(1.3/1.8));
  assert.equal(m.gearCD.cryo,0);assert.equal(m.gearCD.repair,0);
}
// An ordinary mech scatters five independently collectible one-star packs.
{
  const b=new Battle(6,false,{},200);b.units=[];b.wave=5;b.refresh();
  const boss=b.spawnMech();boss.protection=0;b.hurtMerc(boss,boss.max*101);
  const drops=checkScatter(b,boss);
  b.time=drops[0].ready;
  for(const p of drops){
    const m=b.spawn(p,0);
    b.collectPack(m);
    assert.equal(m.star,1);assert.equal(m.gear,1);checkLoadout(m,p);
  }
  assert.equal(b.recovered,5);
}
// Verify scattered drops on both map orientations, at large and uneven ranks.
function layout(seed,wide,rank){
  const b=new Battle(6,wide,{},seed);b.units=[];b.wave=5;b.refresh();
  const boss=b.spawnMech();boss.protection=0;b.promote(boss,rank-5);
  b.hurtMerc(boss,boss.max*101);
  const drops=checkScatter(b,boss);
  for(const [axis,span] of [['x',b.f.W],['y',b.f.H]]){
    const coords=drops.map(p=>p[axis]);
    assert.ok(Math.max(...coords)-Math.min(...coords)>=span*.35,'Drops span the map along '+axis);
  }
  return drops.map(pos);
}
for(const wide of [false,true]){
  const patterns=new Set();
  for(let seed=1;seed<=12;seed++){
    const positions=layout(seed,wide,seed%2?200:10003);
    assert.deepEqual(positions,layout(seed,wide,seed%2?200:10003));
    patterns.add(JSON.stringify(positions));
  }
  assert.ok(patterns.size>1,'Scatter varies between runs');
}
console.log('PASS: five fresh 1★ drops, retained floor packs, collected gear shares, +1 per kill, both map orientations, cooldowns, zombie and mech exclusion, delayed collection, competition and safe AI retrieval.');
