// Run with node game/random-test.cjs. Use a clear corridor and one solid pillar.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,roles,specialties,playableKinds,mercOptions}=require('./sim.js');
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
    Object.assign(u,{x,y,kind:'scout',star:0,hp:100,max:100,cd:0,specs:[],skills:{},upgrades:[]});
    if(i>=mercs.length){
      const trait=mutations[i-mercs.length]||'swift';
      u.kind=Object.keys(roles).find(k=>roles[k].mutations.includes(trait));
      b.evolution=()=>roles[u.kind].mutations[0]===trait?0:.99;
      b.hurtMerc(u,101*u.hp);
      b.turn(u);
      assert.equal(u.lastTrait,trait);
      Object.assign(u,{protection:0,cd:0});
    }
  });
  b.refresh();
  b.started=true;b.packs=[];b.grenades=[];b.events=[];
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
    assert.ok(mercOptions(m.kind).includes(key),m.kind+' rolled '+key);
    assert.ok(Number.isSafeInteger(m.skills[key]) && m.skills[key]>0);
  }
  const count=m.star===0?0:1+Math.floor(Math.log2(m.star));
  assert.equal(Object.values(m.skills).reduce((sum,n)=>sum+n,0),count,'One specialty per doubling');
  assert.equal(m.upgrades.length,count);
  for(const k of keys)assert.equal(m.upgrades.filter(id=>id===k).length,m.skills[k]);
}
function ranks(seed){
  const b=new Battle(5,false,{},seed);
  for(const u of b.mercs)checkSkills(u);
  const picks=[];
  for(const kind of Object.keys(roles)){
    // A veteran squad can roll every CQC at 1★. Spawn a fresh recruit to test the first roll.
    const m=b.mercs.find(u=>u.kind===kind&&!u.star)||b.spawn(b.f.floor[0],1,0,kind);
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
for(let i=1;i<=64;i++){
  const seed=i*7823;
  const picks=ranks(seed);
  assert.deepEqual(picks,ranks(seed));
  for(const key of picks)firstSkills.add(key);
}
assert.deepEqual(firstSkills,new Set(playableKinds.flatMap(k=>mercOptions(k))));
assert.equal(firstSkills.size,new Set(playableKinds.flatMap(k=>mercOptions(k))).size);for(const key of firstSkills)assert.ok(specialties[key]);
for(const [kind,role] of Object.entries(roles)){
  const b=new Battle();
  const m=b.mercs.find(u=>u.kind===kind&&!u.star),options=mercOptions(kind);
  const one=options[0],two=options[1],last=options.at(-1);
  b.specRoll=()=>0;
  b.promote(m,5);checkSkills(m);
  assert.deepEqual(m.specs,options.slice(0,3));
  assert.equal(m.skills[one],1);
  b.specRoll=()=>1.5/options.length;
  for(let star=6;star<=8;star++){
    b.packs.push({x:m.x,y:m.y,rank:10000,ready:0,life:6});
    b.collectPack(m);b.collectPack(m);
    assert.equal(m.star,star);
    assert.equal(m.skills[two],star===8?2:1);
    assert.equal(m.gear,0);checkSkills(m);
  }
  b.specRoll=()=>.99;b.promote(m,9997);
  checkSkills(m);
  assert.equal(m.skills[one],1);
  assert.equal(m.skills[two],2);
  assert.equal(m.skills[last],10,'Catch up all milestones from 16 to 8192');
  b.hurtMerc(m,101*m.hp);
  b.turn(m);
  assert.deepEqual(m.specs,[]);assert.deepEqual(m.upgrades,[]);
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
  const pool=mercOptions(m.kind);
  b.specRoll=()=>(pool.indexOf(key)+.5)/pool.length;
  b.promote(m,1);
  checkSkills(m);
  assert.equal(m.skills[key],1);
}

// A leap clears a wall or ally without ending inside an occupied spot.
for(const trait of ['swift','spring']){
  const {b,m,z}=arena([[314,168]],[[214,168]],[trait]);
  assert.ok(!b.f.visible(z,m));b.zombie(z);
  assert.ok(z.leap&&z.springCD>0&&z.x>288&&b.f.clear(z.x,z.y));has(b,'spring');
  const line=arena([[240,264]],[[100,264],[160,264],[212,264]],[trait]);
  line.b.zombie(line.z);assert.ok(line.z.leap&&line.z.x>160);
  for(const other of line.b.units)if(other!==line.z)
    assert.ok(Math.hypot(other.x-line.z.x,other.y-line.z.y)>=28-1e-6);
  const frozen=arena([[200,264]],[[100,264]],[trait]);
  frozen.z.slow=1;frozen.b.zombie(frozen.z);assert.ok(!frozen.z.leap);
}
{
  // A Witch's cold bite extinguishes nearby allies while leaving distant fire alone.
  const {b,z,m}=arena([[148,264]],[[120,264],[90,264],[465,264]],['frost']);
  const [,near,far]=b.zeds;m.kind='heavy';
  m.hp=m.max=300;
  b.ignite(near,m);b.ignite(far,m);b.zombie(z);
  assert.ok(m.chill>0&&z.frostCD>0&&!near.burn&&far.burn>0);
  has(b,'frost');has(b,'steam');
}
{
  // A real incendiary grenade uses the Gunner's rolled bonus, including on death.
  for(const key of ['shrapnel','fuse']){
    const {b,m,z}=arena([[100,264]],[[230,264],[230,298]]);
    train(m,b,key);assert.ok(b.throwGrenade(m));
    const g=b.grenades[0],control=arena([[100,264]],[[230,264],[230,298]]);
    train(control.m,control.b,'shield');assert.ok(control.b.throwGrenade(control.m));
    const base=control.b.grenades[0];
    assert.ok(key==='shrapnel'?g.damage>base.damage:g.radius>base.radius);
    tickHazards(b,Math.ceil(g.max/STEP));
    assert.ok(z.hp<z.max&&z.burn>0);has(b,'blast');
    b.hurtMerc(m,1e6);const last=b.grenades.find(g=>g.death);
    assert.ok(last&&last.owner===m&&last.damage===g.damage&&last.radius===g.radius);
  }
}
{
  // One armed frost trap hits two close zombies. No damage behind the pillar.
  const {b,m,z}=arena([[218,168]],[[188,168],[207,134],[304,168]]);
  m.build=0;m.cd=99;b.merc(m);const trap=b.traps[0];
  assert.ok(trap?.frost&&trap.arm>0);
  const [,other,safe]=b.zeds;
  z.cd=99;b.zombie(z);assert.equal(z.hp,z.max);
  trap.arm=0;z.x=trap.x-20;z.y=trap.y;b.zombie(z);
  assert.ok(z.slow>0&&other.slow>0&&safe.slow===0&&z.hp<z.max&&other.hp<other.max);
  has(b,'frostTrap');assert.equal(safe.hp,safe.max);
}
{
  // Receiving a second wound enables area triage. A distant teammate stays wounded.
  const {b,m}=arena([[100,264],[150,264],[358,264]],[[460,264]]);
  train(m,b,'stimulant');m.medicCD=99;
  const [,near,far]=b.mercs;near.hp=far.hp=30;
  b.merc(m);assert.equal(b.stats.triage,0);
  m.hp=25;b.merc(m);assert.equal(b.stats.triage,1);
  assert.ok(m.hp>25&&near.hp>30&&far.hp===30&&m.triageCD>0);has(b,'triage');
  b.merc(m);assert.equal(b.stats.triage,1);
}
{
  // A lone, critically wounded Medic can use the weaker self treatment.
  const {b,m}=arena([[100,264]],[[460,264]]);
  train(m,b,'medic');m.hp=m.max*.7;b.merc(m);assert.equal(m.medicCD,0);
  m.hp=20;b.merc(m);assert.ok(m.hp>20&&m.hp<50&&m.medicCD>0);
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
  const {b,m}=arena([[100,264]],[[260,264],[301,264],[404,264]]);
  train(m,b,'pierce');b.merc(m);
  const [a,c,d]=b.zeds;
  assert.ok(a.hp<a.max && c.hp===c.max && d.hp===d.max);
  assert.equal(a.markedBy,m.id);assert.ok(a.markedUntil>b.time);
  assert.equal(b.events.filter(e=>e.key==='sniper').length,1);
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
    b.cool.wither=0;
    assert.ok(b.ability('wither',{x:m.x,y:m.y}));
    for(let i=0;i<6;i++)b.step();
    assert.ok(m.chill>0 && !far.chill);
  }else if(bonus==='rescue'){
    z.hp=other.hp=25;
    assert.ok(b.ability('golem',{x:93,y:302}));
    assert.ok(z.hp>25 && z.hp<=z.max && other.hp===25);
  }else{
    Object.assign(other,{x:145,y:234});
    assert.ok(b.ability('frenzy'));
    assert.ok(m.hp>0 && m.hp<100);
    assert.equal(far.hp,100);
    assert.equal(b.events.filter(e=>e.key==='overcharge').length,1,'Only one shock per merc');
    has(b,'overcharge');
  }
}
console.log('PASS: random milestone promotions, leap paths, frost, Steam, grenades, Medic healing, Scout shots and horde bonuses.');
