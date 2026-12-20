// Run with node game/random-test.cjs. Use a clear corridor and one solid pillar.
const assert=require('node:assert/strict');
const {Battle,Field,STEP}=require('./sim.js');
function arena(mercs,zeds,traits={}){
  const b=new Battle();
  b.f=new Field([
    '############',
    '#..........#',
    '#..........#',
    '#....#.....#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############'
  ]);
  b.units=b.units.slice(0,mercs.length+zeds.length);
  [...mercs,...zeds].forEach(([x,y],i)=>{
    const u=b.units[i];
    assert.ok(b.f.clear(x,y));
    Object.assign(u,{x,y,kind:'rifle',star:0,hp:100,max:100,cd:0,specs:[]});
    if(i>=mercs.length){
      b.hurtMerc(u,u.hp);
      b.turn(u);
      // Neutralise secondary stats inherited from the seeded roll for these isolated fixtures.
      Object.assign(u,{protection:0,traits:{},cd:0,biteRange:34,lifeSteal:0,healing:0,stride:1,damageFactor:1,deathGas:0});
    }
  });
  b.refresh();
  b.zeds[0].traits=traits;
  b.started=true;b.packs=[];b.events=[];
  return {b,m:b.mercs[0],z:b.zeds[0]};
}
function has(b,key){
  assert.ok(b.events.some(e=>e.key===key),key+' should produce visual feedback');
}
function tickHazards(b,count){
  for(let i=0;i<count;i++){b.time=++b.tick*STEP;b.hazards()}
}

const skills=['medic','shield','ricochet','dash'];
function ranks(seed){
  const b=new Battle(5,false,{},seed);
  for(const u of b.mercs){
    assert.equal(u.specs.length,Number(u.star>=1)+Number(u.star>=4));
    assert.equal(new Set(u.specs).size,u.specs.length);
  }
  const m=b.mercs.find(u=>u.star===0);
  b.promote(m,1);
  assert.equal(m.specs.length,1);
  const first=m.specs[0];
  b.promote(m,2);
  assert.deepEqual(m.specs,[first]);
  b.promote(m,1);
  assert.equal(m.specs.length,2);
  assert.equal(m.specs[0],first);
  assert.notEqual(m.specs[1],first);
  assert.ok(m.specs.every(k=>skills.includes(k)));
  const result=m.specs.slice();
  b.promote(m,10000);
  assert.deepEqual(m.specs,result,'High ranks retain their two distinct abilities');
  const recruit=b.mercs.find(u=>u.star===0);
  b.promote(recruit,5);
  assert.equal(new Set(recruit.specs).size,2,'A large pickup can cross both unlocks at once');
  b.hurtMerc(recruit,recruit.hp);
  b.turn(recruit);
  assert.deepEqual(recruit.specs,[],'Only mercs keep defender abilities');
  assert.equal(recruit.star,3);
  assert.equal(Object.values(recruit.traits).reduce((sum,n)=>sum+n,0),4);
  return result;
}
const firstSkills=new Set();
for(let i=1;i<=32;i++){
  const seed=i*7823;
  const picks=ranks(seed);
  assert.deepEqual(picks,ranks(seed));
  firstSkills.add(picks[0]);
}
assert.deepEqual(firstSkills,new Set(skills));

// Chain lightning hits nearby mercs only. Chilled targets take extra damage.
function chain(cold){
  const {b,z}=arena([[120,264],[153,264],[186,264],[219,264],[400,264]],[[97,264]],{arc:1});
  if(cold)for(const m of b.mercs)m.chill=2;
  b.zombie(z);
  has(b,'arc');
  const damage=b.mercs.map(m=>m.max-m.hp);
  assert.equal(damage.filter(Boolean).length,3);
  assert.equal(damage.at(-1),0);
  assert.ok(z.arcCD>0);
  if(cold)has(b,'shatter');
  return damage.reduce((a,c)=>a+c,0);
}
assert.ok(chain(true)>chain(false));
{
  const {b,z}=arena([[228,168],[300,168]],[[205,168]],{arc:1});
  assert.ok(!b.f.visible(...b.mercs));
  b.zombie(z);
  assert.equal(b.mercs[1].hp,100,'Lightning cannot cross solid cover');
}
{
  const {b,m,z}=arena([[200,264]],[[100,264]],{spring:1});
  b.zombie(z);
  assert.ok(z.x>110 && z.x<m.x && z.springCD>0);
  assert.ok(b.f.clear(z.x,z.y));
  has(b,'spring');
  const blocked=arena([[314,168]],[[214,168]],{spring:1});
  blocked.b.zombie(blocked.z);
  assert.ok(blocked.z.x<230 && blocked.b.f.clear(blocked.z.x,blocked.z.y));
  assert.ok(!blocked.b.events.some(e=>e.key==='spring'));
}
{
  const {b,z,m}=arena([[155,264],[400,264]],[[120,264]],{cinder:1});
  b.ignite(z,m);
  assert.ok(!z.burn && z.cinderCD>0);
  assert.ok(m.hp<100 && m.hp>0);
  assert.equal(b.mercs[1].hp,100);
  has(b,'cinder');
  const hp=m.hp;
  b.ignite(z,m);
  assert.equal(m.hp,hp,'No second vent while cooling down');
}
{
  const {b,z,m}=arena([[144,264]],[[120,264],[90,264],[465,264]],{frost:1,howl:1});
  const [,near,far]=b.zeds;
  near.slow=far.slow=2;
  b.ignite(near,m);b.ignite(far,m);
  b.zombie(z);
  assert.ok(m.chill>0 && z.frostCD>0);
  assert.ok(!near.burn && near.frenzy>0 && near.slow<=0);
  assert.ok(far.burn>0 && !far.frenzy && far.slow>0);
  for(const key of ['howl','frost','steam'])has(b,key);
}

// Steal a live grenade, then place an ally in the returned blast to verify its allegiance.
{
  const {b,z,m}=arena([[100,264]],[[230,264],[230,298]],{scrap:1});
  m.star=2;
  assert.ok(b.throwGrenade(m));
  const g=b.grenades[0];
  tickHazards(b,1);
  assert.ok(!g.hacked,'Airborne grenades cannot be rewired yet');
  tickHazards(b,16);
  assert.ok(g.hacked && z.scrapCD>0);
  has(b,'scrap');
  const ally=b.zeds[1];
  Object.assign(ally,{x:g.x,y:g.y});
  tickHazards(b,Math.ceil(2/STEP));
  assert.equal(b.grenades.length,0);
  assert.ok(m.hp<100 && ally.hp===ally.max);
  const blast=b.events.find(e=>e.key==='blast');
  assert.ok(blast && blast.hacked);
}
{
  const {b,z,m}=arena([[100,264]],[[230,264],[230,298]],{scrap:1});
  m.star=2;
  assert.ok(b.throwGrenade(m));
  const g=b.grenades[0];
  g.life=.4;
  tickHazards(b,Math.ceil(.4/STEP));
  assert.ok(!g.hacked && z.hp<z.max && m.hp===m.max,'Late sabotage cannot cancel an imminent blast');
}
{
  const {b,z,m}=arena([[90,264]],[[175,264]],{scrap:1});
  const trap={x:175,y:264,arm:0,life:11,rank:1,owner:m};
  b.traps.push(trap);
  tickHazards(b,1);
  assert.ok(trap.hacked);
  b.zombie(z);
  assert.equal(z.hp,z.max);
  z.cd=10;
  Object.assign(m,{x:trap.x,y:trap.y,cd:10});
  b.step();
  assert.ok(m.hp<100 && !m.incubate && m.slow>0);
  assert.ok(b.events.some(e=>e.key==='snare'&&e.hacked));
  assert.ok(trap.life<=0 || trap.used || !b.traps.includes(trap));
}

// The four new defender specialties.
{
  const {b,m,z}=arena([[150,264]],[[130,264]]);
  m.specs=['shield'];
  b.zombie(z);
  assert.equal(m.hp,80);
  assert.ok(m.guardCD>0);
  has(b,'block');
  z.cd=0;b.zombie(z);
  assert.equal(m.hp,40,'A second bite lands at full strength');
}
{
  const {b,m}=arena([[100,264],[150,264],[358,264]],[[220,264]]);
  m.specs=['medic'];
  const [,near,far]=b.mercs;
  near.hp=far.hp=30;
  b.merc(m);
  assert.ok(near.hp>30 && near.hp<=near.max && far.hp===30 && m.medicCD>0);
  has(b,'medic');
  const healed=near.hp;
  b.merc(m);
  assert.equal(near.hp,healed);
}
{
  const {b,m}=arena([[100,264]],[[230,264],[271,264],[404,264]]);
  m.specs=['ricochet'];b.merc(m);
  const [a,c,d]=b.zeds;
  assert.ok(a.hp<a.max && c.hp<c.max && d.hp===d.max);
  has(b,'ricochet');
}
{
  const {b,m,z}=arena([[155,264]],[[225,264]]);
  m.specs=['dash'];b.merc(m);
  assert.ok(m.dashCD>0 && b.f.clear(m.x,m.y) && Math.hypot(z.x-m.x,z.y-m.y)>70);
  has(b,'dash');
  const frozen=arena([[155,264]],[[225,264]]);
  frozen.m.specs=['dash'];frozen.m.chill=1;
  frozen.b.merc(frozen.m);
  assert.equal(frozen.m.dashCD,0,'Chilled mercs cannot dash');
}

for(const bonus of ['winter','rescue','overcharge']){
  const {b,m,z}=arena([[150,264],[408,264]],[[120,264],[505,264]]);
  b.converted=7;b.mutate(bonus);
  assert.equal(b.mutation,bonus);
  const far=b.mercs[1],other=b.zeds[1];
  if(bonus==='winter'){
    b.cool.bloom=0;
    assert.ok(b.ability('bloom',m));
    for(let i=0;i<6;i++)b.step();
    assert.ok(m.chill>0 && !far.chill);
  }else if(bonus==='rescue'){
    z.hp=other.hp=25;
    assert.ok(b.ability('rally',z));
    assert.ok(z.hp>25 && z.hp<=z.max && other.hp===25);
  }else{
    Object.assign(other,{x:145,y:234});
    assert.ok(b.ability('surge'));
    assert.ok(m.hp>0 && m.hp<100);
    assert.equal(far.hp,100);
    assert.equal(b.events.filter(e=>e.key==='overcharge').length,1,'Only one shock per merc');
    has(b,'overcharge');
  }
}
console.log('PASS: random merc roles, chain and chill, pounce, howl, fire reactions, stolen gear and three new horde bonuses.');
