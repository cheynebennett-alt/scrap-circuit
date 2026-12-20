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
  const original=b.rollPack({...at(560),rank:4,life:44,ready:100});
  b.packs.push(original);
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
  assert.deepEqual(p.inherited,{gear:1,weapons:{[original.weapon]:1},abilities:{[original.ability]:1}});
  assert.notEqual(p.inherited.weapons,boss.weapons);
  assert.notEqual(p.inherited.abilities,boss.abilities);
  assert.equal(p.x,boss.x);assert.equal(p.y,boss.y);
  assert.equal(p.life,44);assert.equal(p.ready,b.time+1.5);
  assert.ok(packWeapons[p.weapon]&&packAbilities[p.ability]);
  b.units=[];b.refresh();b.events=[];
  return {b,p,at};
}
function checkLoadout(u,p){
  const {weapons,abilities}=p.inherited;
  assert.equal(u.gear,2);
  assert.deepEqual(u.weapons,{...weapons,[p.weapon]:(weapons[p.weapon]||0)+1});
  assert.deepEqual(u.abilities,{...abilities,[p.ability]:(abilities[p.ability]||0)+1});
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
  checkLoadout(survivor,p);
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
  assert.equal(left.star,3+p.rank);checkLoadout(left,p);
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
  assert.equal(near.star,p.rank);checkLoadout(near,p);
  assert.equal(far.gear,0);
  b.step();assert.ok(!b.packs.includes(p));
}
// A veteran keeps its already charging weapons. Inherited copies stack
// with existing equipment and the new pair, without adding the stars twice.
{
  const b=new Battle(6,false,{},200);b.units=[];b.wave=5;b.refresh();
  const c=b.mechPoint(),m=b.spawn(c,0);
  const drop=(weapon,ability,rank=1)=>({...c,weapon,ability,rank,ready:0,life:44});
  b.packs=[drop('rail','pulse',3)];b.collectPack(m);
  m.gearCD.rail=2;m.gearCD.pulse=3;
  b.packs.push(drop('rail','repair',2),drop('rail','pulse',1),drop('cryo','repair',2));
  const boss=b.spawnMech();boss.protection=0;
  assert.equal(boss.star,10);assert.equal(boss.gear,3);
  boss.gearCD.cryo=1;boss.gearCD.repair=4;
  b.gearRoll=()=>0; // A new Rail rifle and Repulsor.
  b.hurtMerc(boss,boss.max*101);
  const wreck=b.packs[0];
  assert.deepEqual(wreck.inherited,{gear:3,weapons:{rail:2,cryo:1},abilities:{repair:2,pulse:1}});
  b.time=wreck.ready;b.collectPack(m);b.collectPack(m);
  assert.equal(b.recovered,2);assert.equal(m.star,13);assert.equal(m.gear,5);
  assert.equal(m.kind,'rifle');assert.ok(!m.boss);
  assert.deepEqual(m.weapons,{rail:4,cryo:1});
  assert.deepEqual(m.abilities,{pulse:3,repair:2});
  assert.deepEqual(m.gearCD,{rail:2*(1.3/2.3),pulse:3*(1.3/2.3),cryo:0,repair:0});
}
// A mech with no absorbed packs still drops the full rank and a fresh pair.
{
  const b=new Battle(6,false,{},200);b.units=[];b.wave=5;b.refresh();
  const boss=b.spawnMech();boss.protection=0;b.hurtMerc(boss,boss.max*101);
  const p=b.packs[0],m=b.spawn(b.mechPoint(),0);
  b.time=p.ready;b.collectPack(m);assert.equal(m.star,5);assert.equal(m.gear,1);
  assert.deepEqual(m.weapons,{[p.weapon]:1});assert.deepEqual(m.abilities,{[p.ability]:1});
}
console.log('PASS: full-rank mech salvage, all absorbed stacks plus fresh gear, cooldowns, zombie and mech exclusion, delayed collection, competition and safe AI retrieval.');
