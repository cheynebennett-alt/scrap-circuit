// Run with node game/evolution-test.cjs. These checks exercise the game model directly.
const assert = require('node:assert/strict');
const {Battle, STEP, roles, traits} = require('./sim.js');
const bonuses = ['mist','leech','rush','overcharge','rescue','winter'];

function checkZombie(u) {
  assert.equal(u.team,'zombie');
  assert.ok(Number.isSafeInteger(u.star) && u.star >= 0);
  const entries = Object.entries(u.traits);
  for (const [name,level] of entries) {
    assert.ok(roles[u.kind].mutations.includes(name),u.kind+' cannot roll '+name+' unless in its own pool');
    assert.ok(Number.isSafeInteger(level) && level > 0);
  }
  assert.equal(entries.reduce((s,[,level]) => s+level,0),u.star+1,'One innate trait plus one per star');
  assert.ok(u.traits[u.lastTrait] > 0,'Latest trait should be active');
  for (const key of ['hp','max','x','y','scale','cd']) assert.ok(Number.isFinite(u[key]),key);
  assert.ok(u.hp > 0 && u.hp <= u.max);
}

function convert(b,u) {
  b.hurtMerc(u,2*u.hp);
  assert.equal(u.hp,0);
  assert.equal(u.incubate,5);
  b.turn(u);
  u.protection=0; // Isolate the mature mutation from spawn protection.
  b.refresh();
  checkZombie(u);
}

function roster(seed) {
  const b = new Battle(0,false,{},seed);
  for (const u of b.units.slice(0,6)) convert(b,u);
  assert.equal(b.mutation,null,'Group bonus should wait until the seventh conversion');
  convert(b,b.units[6]);
  const bonus = b.mutation;
  assert.ok(bonuses.includes(bonus));
  for (const u of b.units.slice(7)) convert(b,u);
  assert.equal(b.mutation,bonus,'Group bonus should only roll once');
  assert.equal(new Set(b.zeds.map(u => u.traits)).size,b.zeds.length,'Trait maps belong to individual units');
  return {bonus,rolls:b.zeds.map(u => u.lastTrait)};
}

const seen = new Set(), seenBonus = new Set(), first = new Set();
for (let i=0;i<48;i++) {
  const seed = 12345+7963*i;
  const a = roster(seed);
  assert.deepEqual(a,roster(seed),'A recorded seed should reproduce the same rolls');
  a.rolls.forEach(t => seen.add(t));
  first.add(a.rolls[0]);
  seenBonus.add(a.bonus);
}
assert.deepEqual(seen,new Set(Object.keys(traits)));
assert.deepEqual(first,new Set(roles.rifle.mutations),'The first Walker varies within its own pool');
assert.equal(seenBonus.size,bonuses.length);

// Force one mutation while holding the class gene, starting health and opponent fixed.
function pair(trait,distance) {
  const b=new Battle(0,false,{},171);
  const [kind,role]=Object.entries(roles).find(([,role])=>role.mutations.includes(trait));
  b.evolution=()=>role.mutations.indexOf(trait)===0?0:.99;
  b.classRoll=()=>0;
  const [z,m]=b.units;
  b.units=[z,m];
  Object.assign(z,b.f.floor[0],{kind});
  Object.assign(m,{x:z.x+distance,y:z.y,kind:'rifle',star:0,hp:100,max:100});
  convert(b,z);
  assert.equal(z.lastTrait,trait);
  z.cd=0;
  z.hp=z.max-30;
  return {b,z,m,hp:z.hp};
}
{
  const shot=trait=>{
    const {b,z,hp,m}=pair(trait,24);
    b.hit(z,15,m);
    return {loss:hp-z.hp,reflected:m.max-m.hp};
  };
  const shell=shot('shell'),thorns=shot('thorns');
  assert.ok(shell.loss>0 && shell.loss<thorns.loss,'Armour should mitigate damage');
  assert.ok(thorns.reflected>0 && !shell.reflected,'Thorns should hurt the attacker');
  const speed=trait=>{
    const {b,z}=pair(trait,52);
    const x=z.x;
    b.zombie(z);
    return z.x-x;
  };
  assert.ok(speed('swift')>speed('spring'),'Adrenaline should improve movement below pounce range');
}
{
  const distance=pair('arc',24).z.biteRange+1;
  for (const trait of ['reach','arc']) {
    const {b,z,m}=pair(trait,distance);
    b.zombie(z);
    assert.equal(m.hp<m.max,trait==='reach','Talons should extend a bite');
    assert.ok(m.hp>0 && !m.incubate);
  }
  const {b,z,m,hp}=pair('siphon',24);
  b.zombie(z);
  assert.ok(m.hp>0 && m.hp<m.max && !m.incubate && z.hp>hp,'Siphon should heal even on a nonlethal bite');
}
{
  const {b,z,hp}=pair('regen',80);
  b.zombie(z);
  assert.ok(z.hp>hp,'Regrowth should heal even without a bite');
}
{
  const burst=trait=>{
    const {b,z,m}=pair(trait,24);
    b.hit(z,1e9,null);
    assert.equal(b.gas.length,1);
    assert.ok(m.hp>0 && m.hp<m.max);
    return m.slow;
  };
  assert.ok(burst('blast')>burst('scrap'),'Concussion should slow survivors of the bomber explosion');
}
{
  const plain=pair('cinder',24);
  plain.b.hit(plain.z,1e9,null);
  const {b,z,m}=pair('rupture',24);
  b.hit(z,1e9,null);
  assert.ok(m.hp===m.max && !m.incubate && b.gas.length===1,'A Carrier creates one cloud on death');
  assert.ok(b.gas[0].radius>plain.b.gas[0].radius,'Rupture should extend the death cloud');
  b.started=true;
  for(let i=0;i<Math.round(.5/STEP);i++)b.step();
  assert.ok(m.hp>0 && m.hp<m.max && !m.incubate,'Rupture should drain HP over time');
}

{
  const b = new Battle(0,false,{},171);
  const u = b.units[0];
  b.units = [u];
  b.refresh();
  b.promote(u,37);
  b.started = true;
  b.hurtMerc(u,2*u.hp);
  for (let i=0;i<Math.round(5/STEP);i++) b.step();
  assert.equal(u.star,37,'Veteran conversion keeps every star');
  checkZombie(u);
  assert.deepEqual(b.packs.map(p=>p.rank),[1],'Veteran gear always gives one star');
}

{
  // Every pack and kill updates the veteran's timers, even past 10,000 stars.
  const b = new Battle(0,false,{},107);
  const [m,z,other] = b.units;
  b.units = [m,z,other];
  b.refresh();
  b.promote(m,10005);
  for (const rank of [1,43,10000]) {
    const prev = m.star;
    const p = {x:m.x,y:m.y,rank,ready:0,life:12};
    b.packs.push(p);
    b.merc(m);
    assert.equal(m.star,prev+1);
    b.merc(m);
    assert.equal(m.star,prev+1,'Gear can only be collected once');
  }
  assert.equal(b.recovered,3);
  Object.assign(m,b.f.floor[0],{kind:'rifle',kills:0,cd:0});
  Object.assign(other,b.f.floor.at(-1),{kind:'rifle'});
  convert(b,other);
  const rank = m.star;
  b.hit(other,1e9,m);
  assert.equal(m.star,rank+Math.max(1,other.star),'Veteran kills pay the full zombie level past five');
  Object.assign(z,b.f.floor[1],{kind:'rifle'});
  convert(b,z);
  b.merc(m);
  assert.ok(Number.isFinite(m.cd) && m.cd>0,'High ranks must not produce zero or negative fire delays');
  assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && b.f.clear(m.x,m.y));
}

{
  const b = new Battle(6,true,{},111);
  b.wave=89;
  b.call={arrival:0,pad:b.f.exits[0]};
  const oldCount=b.units.length;
  b.reinforcements();
  const reinforcements=b.units.slice(oldCount);
  assert.ok(reinforcements.length>0 && reinforcements.every(u=>u.star>5));

  const [z,donor]=reinforcements.filter(m=>!m.boss);
  for(const m of [z,donor]){m.protection=0;m.entry=null} // Mature recruits.
  b.promote(donor,53-donor.star);
  b.units=[z,donor];
  convert(b,z);
  convert(b,donor);
  const prev=z.star;
  b.hit(donor,1e9,null);
  b.refresh();
  assert.equal(b.pools[0].rank,1);
  b.time=2;
  Object.assign(z,{x:donor.x,y:donor.y});
  b.zombie(z);
  assert.equal(z.star,prev+1,'Veteran essence gives exactly one star');
  checkZombie(z);
  b.promoteZombie(z,10000);
  for (const rank of [1,71,10000]) {
    const before={...z.traits}, oldRank=z.star;
    b.pools.push({x:z.x,y:z.y,rank,ready:0,life:12});
    b.zombie(z);
    assert.equal(z.star,oldRank+1);
    checkZombie(z);
    assert.ok(z.traits[z.lastTrait]>(before[z.lastTrait]||0));
    for (const [name,n] of Object.entries(before)) assert.ok(z.traits[name]>=n);
    b.zombie(z);
    assert.equal(z.star,oldRank+1,'Essence can only be absorbed once');
  }
  assert.equal(b.absorbed,4);
  const prey=b.spawn(b.f.floor[1],0);
  b.promote(prey,z.star-prey.star);
  Object.assign(z,b.f.floor[0],{cd:0});
  Object.assign(prey,{x:z.x+19,y:z.y});
  b.refresh();
  b.zombie(z);
  assert.ok(prey.hp>0 && prey.hp<prey.max && !prey.incubate && z.cd>0);
  checkZombie(z);
}
console.log('PASS: 14 class mutations, six horde bonuses, 48 replayed seeds, uncapped promotions, one-star loot and combat above 10,000 stars.');
