// Run with node game/random-test.cjs. Use a clear corridor and one solid pillar.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,roles,specialties}=require('./sim.js');
function arena(mercs,zeds,mutations=[]){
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
    Object.assign(u,{x,y,kind:'rifle',star:0,hp:100,max:100,cd:0,specs:[],skills:{}});
    if(i>=mercs.length){
      const trait=mutations[i-mercs.length]||'siphon';
      u.kind=Object.keys(roles).find(k=>roles[k].mutations.includes(trait));
      b.evolution=()=>roles[u.kind].mutations[0]===trait?0:.99;
      b.hurtMerc(u,101*u.hp);
      b.turn(u);
      assert.equal(u.lastTrait,trait);
      Object.assign(u,{protection:0,cd:0});
    }
  });
  b.refresh();
  b.started=true;b.packs=[];b.events=[];
  return {b,m:b.mercs[0],z:b.zeds[0]};
}
function has(b,key){
  assert.ok(b.events.some(e=>e.key===key),key+' should produce visual feedback');
}
function tickHazards(b,count){
  for(let i=0;i<count;i++){b.time=++b.tick*STEP;b.hazards()}
}

function checkSkills(m){
  const keys=Object.keys(m.skills);
  assert.equal(m.specs.length,keys.length,'Repeated rolls stack in the same slot');
  assert.deepEqual(new Set(m.specs),new Set(keys));
  for(const key of keys){
    assert.ok(roles[m.kind].specs.includes(key),m.kind+' rolled '+key);
    assert.ok(Number.isSafeInteger(m.skills[key]) && m.skills[key]>0);
  }
  assert.equal(Object.values(m.skills).reduce((sum,n)=>sum+n,0),m.star,'One specialty per star');
}
function ranks(seed){
  const b=new Battle(5,false,{},seed);
  for(const u of b.mercs)checkSkills(u);
  const picks=[];
  for(const kind of Object.keys(roles)){
    const m=b.mercs.find(u=>u.kind===kind);
    const old={...m.skills};
    b.promote(m,1);
    checkSkills(m);
    const chosen=m.specs.find(key=>m.skills[key]>(old[key]||0));
    assert.ok(chosen);
    picks.push(chosen);
    b.promote(m,4);
    checkSkills(m);
    assert.ok(m.skills[chosen]>(old[chosen]||0),'Later promotions keep previous skills');
  }
  return picks;
}
const firstSkills=new Set();
for(let i=1;i<=32;i++){
  const seed=i*7823;
  const picks=ranks(seed);
  assert.deepEqual(picks,ranks(seed));
  for(const key of picks)firstSkills.add(key);
}
assert.deepEqual(firstSkills,new Set(Object.keys(specialties)));
for(const [kind,role] of Object.entries(roles)){
  const b=new Battle();
  const m=b.mercs.find(u=>u.kind===kind&&!u.star),[one,two]=role.specs;
  b.specRoll=()=>0;
  b.promote(m,5);
  assert.deepEqual(m.specs,[one]);
  assert.equal(m.skills[one],5);
  b.specRoll=()=>.99;
  b.packs.push({x:m.x,y:m.y,rank:10000,ready:0,life:6});
  b.collectPack(m);
  b.collectPack(m);
  assert.equal(m.star,6);
  assert.equal(m.skills[two],1,'One pickup rolls one specialty, regardless of donor rank');
  b.promote(m,9999);
  checkSkills(m);
  assert.equal(m.skills[one],5);
  assert.equal(m.skills[two],10000,'A large promotion rolls every star once');
  b.hurtMerc(m,101*m.hp);
  b.turn(m);
  assert.deepEqual(m.specs,[]);
  assert.deepEqual(Object.keys(m.skills),[],'All defender skills disappear on conversion');
  assert.equal(m.star,10005);
  assert.equal(Object.values(m.traits).reduce((sum,n)=>sum+n,0),10006);
  assert.equal(Object.values(m.genes).reduce((sum,n)=>sum+n,0),5003);
  assert.ok(Object.keys(m.traits).every(key=>role.mutations.includes(key)));
}
{
  const b=new Battle(6,true,{},538);
  for(let wave=1;wave<=24;wave++){
    const m=b.spawn(b.f.floor[wave],wave,wave);
    checkSkills(m);
  }
}

// Select a real specialty using the same promotion path as a recovered pack.
function train(m,b,key){
  m.kind=Object.keys(roles).find(k=>roles[k].specs.includes(key));
  b.specRoll=()=>roles[m.kind].specs[0]===key?0:.99;
  b.promote(m,1);
  checkSkills(m);
  assert.equal(m.skills[key],1);
}

// Chain lightning hits nearby mercs only. Chilled targets take extra damage.
function chain(cold){
  const {b,z}=arena([[120,264],[153,264],[186,264],[219,264],[400,264]],[[97,264]],['arc']);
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
  const {b,z}=arena([[228,168],[300,168]],[[205,168]],['arc']);
  assert.ok(!b.f.visible(...b.mercs));
  b.zombie(z);
  assert.equal(b.mercs[1].hp,100,'Lightning cannot cross solid cover');
}
{
  const {b,m,z}=arena([[200,264]],[[100,264]],['spring']);
  b.zombie(z);
  assert.ok(z.x>110 && z.x<m.x && z.springCD>0);
  assert.ok(b.f.clear(z.x,z.y));
  has(b,'spring');
  const blocked=arena([[314,168]],[[214,168]],['spring']);
  blocked.b.zombie(blocked.z);
  assert.ok(blocked.z.x<230 && blocked.b.f.clear(blocked.z.x,blocked.z.y));
  assert.ok(!blocked.b.events.some(e=>e.key==='spring'));
}
{
  const {b,z,m}=arena([[155,264],[400,264]],[[120,264]],['cinder']);
  m.kind='flame';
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
  const {b,z,m}=arena([[144,264]],[[120,264],[144,294],[90,264],[465,264]],['frost','howl']);
  const [,walker,near,far]=b.zeds;
  m.kind='flame';
  m.hp=m.max=300;
  near.slow=far.slow=2;
  b.ignite(near,m);b.ignite(far,m);
  b.zombie(z);
  assert.ok(m.chill>0 && z.frostCD>0);
  assert.ok(!near.burn && !near.frenzy && near.slow>0,'Frost puts out the fire without a howl');
  b.zombie(walker);
  assert.ok(near.frenzy>0 && near.slow<=0);
  assert.ok(far.burn>0 && !far.frenzy && far.slow>0);
  for(const key of ['howl','frost','steam'])has(b,key);
}

// Steal a live grenade, then place an ally in the returned blast to verify its allegiance.
{
  const {b,z,m}=arena([[100,264]],[[230,264],[230,298]],['scrap']);
  m.kind='grenadier';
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
  const {b,z,m}=arena([[100,264]],[[230,264],[230,298]],['scrap']);
  m.kind='grenadier';
  assert.ok(b.throwGrenade(m));
  const g=b.grenades[0];
  g.life=.4;
  tickHazards(b,Math.ceil(.4/STEP));
  assert.ok(!g.hacked && z.hp<z.max && m.hp===m.max,'Late sabotage cannot cancel an imminent blast');
}
{
  const {b,z,m}=arena([[90,264]],[[175,264]],['scrap']);
  m.kind='heavy';
  const trap={x:175,y:264,arm:.3,life:11,rank:1,owner:m};
  b.traps.push(trap);
  m.cd=.4;
  tickHazards(b,1);
  assert.ok(!trap.hacked && m.cd>0,'Only armed traps can be rewired');
  trap.arm=0;
  tickHazards(b,1);
  assert.ok(trap.hacked);
  assert.equal(m.cd,0,'The Heavy reloads as its trap is hacked');
  b.zombie(z);
  assert.equal(z.hp,z.max);
  z.cd=10;
  Object.assign(m,{x:trap.x,y:trap.y,cd:10});
  b.step();
  assert.ok(m.hp<100 && !m.incubate && m.slow>0);
  assert.ok(b.events.some(e=>e.key==='snare'&&e.hacked));
  assert.ok(trap.life<=0 || trap.used || !b.traps.includes(trap));
}

// Defender reactions, support and attacks.
{
  const {b,m,z}=arena([[150,264]],[[130,264]]);
  train(m,b,'shield');
  const beforeBlock=m.hp; // Class assignment may leave a pre-existing wound.
  b.zombie(z);
  const guarded=beforeBlock-m.hp;
  assert.ok(guarded>0);
  assert.ok(m.guardCD>0);
  has(b,'block');
  const hp=m.hp;
  z.cd=0;b.zombie(z);
  assert.ok(hp-m.hp>guarded,'A second bite bypasses the cooling shield');
}
{
  const {b,m}=arena([[100,264],[150,264],[358,264]],[[220,264]]);
  train(m,b,'medic');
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
  train(m,b,'ricochet');b.merc(m);
  const [a,c,d]=b.zeds;
  assert.ok(a.hp<a.max && c.hp<c.max && d.hp===d.max);
  has(b,'ricochet');
}
{
  const {b,m,z}=arena([[155,264]],[[225,264]]);
  train(m,b,'dash');b.merc(m);
  assert.ok(m.dashCD>0 && b.f.clear(m.x,m.y) && Math.hypot(z.x-m.x,z.y-m.y)>70);
  has(b,'dash');
  const frozen=arena([[155,264]],[[225,264]]);
  train(frozen.m,frozen.b,'dash');frozen.m.chill=1;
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
console.log('PASS: class-locked random promotions, chain and chill, pounce, howl, fire reactions, stolen gear and three new horde bonuses.');
