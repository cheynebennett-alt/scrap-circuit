// A wreck leaves one equipment pack. Only an ordinary merc can recover it.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,packWeapons,packAbilities}=require('./sim.js');
const wall='#'.repeat(33),lane='#'+'.'.repeat(31)+'#';
function walker(b,p,protectedSpawn=false){
  const z=b.spawn(p,0);
  b.hurtMerc(z,z.max*101);b.turn(z);
  assert.equal(z.team,'zombie');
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
  b.packs.push(b.rollPack({...at(560),rank:4,life:44,ready:100}));
  const boss=b.spawnMech();boss.protection=0;
  assert.equal(boss.star,9);assert.equal(boss.gear,1);
  for(const x of [288,480]){
    const victim=walker(b,at(x));
    b.hit(victim,victim.max*101,boss);
    assert.ok(victim.dead);
  }
  assert.equal(boss.kills,2);assert.equal(boss.star,10);
  const prior=b.pools.slice();
  assert.equal(prior.length,2);
  if(roll!==undefined)b.gearRoll=()=>roll;
  b.hurtMerc(boss,boss.max*101);b.hit(boss,boss.max*101,null);b.turn(boss);
  assert.ok(boss.dead);assert.equal(boss.team,'merc');
  assert.equal(b.stats.mechsDestroyed,1);
  assert.deepEqual(b.pools,prior,'No zombie essence from the wreck');
  assert.equal(b.packs.length,1);
  const p=b.packs[0];
  assert.equal(p.mechPack,true);assert.equal(p.rank,boss.star);
  assert.equal(p.x,boss.x);assert.equal(p.y,boss.y);
  assert.equal(p.life,44);assert.equal(p.ready,b.time+1.5);
  assert.ok(packWeapons[p.weapon]&&packAbilities[p.ability]);
  b.units=[];b.refresh();b.events=[];
  return {b,p,at};
}
// Both item rolls are made on destruction, before a collector is chosen.
{
  const low=wreck(0).p,high=wreck(.999999).p;
  assert.notEqual(low.weapon,high.weapon);assert.notEqual(low.ability,high.ability);
}
for(const protectedSpawn of [false,true])for(const feed of [false,true]){
  const {b,p,at}=wreck();
  const z=walker(b,at(0),protectedSpawn);b.refresh();
  if(feed)b.stance='feed';
  b.time=p.ready;b.tick=Math.round(b.time/STEP);
  const before=z.star;
  b.zombie(z);b.collectPack(z);
  assert.equal(z.star,before);assert.equal(z.gear,0);
  assert.ok(!p.used);assert.equal(b.recovered,0);assert.equal(b.absorbed,0);
  const essence=b.pools[0];
  Object.assign(z,at(288));b.zombie(z);
  assert.ok(essence.used);assert.equal(b.absorbed,1);
  assert.equal(z.star,before+essence.rank);
  assert.ok(!p.used);assert.equal(z.gear,0);
}
{
  const {b,p,at}=wreck();
  const ordinary=b.rollPack({...at(-310),rank:6,ready:p.ready+10,life:44});
  b.packs.push(ordinary);b.wave=10;b.time=p.ready;
  const second=b.spawnMech();b.refresh();
  assert.equal(second.star,16);assert.equal(second.gear,1);
  assert.equal(second.weapons[ordinary.weapon],1);
  assert.equal(second.abilities[ordinary.ability],1);
  assert.equal(b.stats.packsConsumed,2,'One ordinary pack per boss');
  second.protection=0;b.collectPack(second);
  assert.deepEqual(b.packs,[p]);assert.ok(!p.used);
  assert.equal(b.recovered,0);
  const survivor=b.spawn(at(2),0);
  b.collectPack(survivor);
  assert.equal(survivor.star,p.rank);
  assert.equal(second.star,16);assert.equal(second.gear,1);
}
{
  const {b,p,at}=wreck();
  const left=b.spawn(at(-12),0),right=b.spawn(at(12),1);
  b.promote(left,3);
  b.time=p.ready-STEP;b.collectPack(left);b.collectPack(right);
  assert.ok(!p.used);assert.equal(b.recovered,0);
  b.time=p.ready;b.collectPack(left);b.collectPack(right);b.collectPack(left);
  assert.ok(p.used);assert.equal(b.recovered,1);
  assert.equal(left.star,3+p.rank);assert.equal(left.gear,1);
  assert.deepEqual(left.weapons,{[p.weapon]:1});
  assert.deepEqual(left.abilities,{[p.ability]:1});
  assert.equal(right.star,0);assert.equal(right.gear,0);
}
// A bot must claim the safe drop and walk to it on its own. No manual
// assignment or direct collection is used during this run.
{
  const {b,p,at}=wreck();
  const near=b.spawn(at(-140),0),far=b.spawn(at(-360),1);
  const z=walker(b,at(0));b.refresh();b.assign();
  assert.ok(!near.loot&&!far.loot,'Avoid a guarded wreck');
  Object.assign(z,at(650));
  b.step();
  assert.equal(near.loot,p);assert.ok(!far.loot);
  assert.equal(near.order,'salvage');
  for(let i=0;i<120&&!p.used;i++)b.step();
  assert.ok(p.used);assert.equal(b.recovered,1);
  assert.equal(near.star,p.rank);assert.equal(near.gear,1);
  assert.equal(near.weapons[p.weapon],1);assert.equal(near.abilities[p.ability],1);
  assert.equal(far.gear,0);
  b.step();assert.ok(!b.packs.includes(p));
}
console.log('PASS: full-rank mech salvage, random gear, zombie and mech exclusion, delayed collection, competition and safe AI retrieval.');
