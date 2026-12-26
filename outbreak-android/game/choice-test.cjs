// Interactive evolution is opt-in in the simulation. Use real infection,
// incubation, kill and puddle paths so missing sources of stars are visible.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,bonuses,roles,playableKinds,strength,mitigation,evolvedHealth,
  evolutionStar,evolutionCount,evolutionSchools,evolutionCards,schoolOf,schoolLedger}=require('./sim.js');
const opening=['leeching','cloud','speed'];
const schools=['blood','unholy','frost'];
const levels=[1,2,4,8,16,32,64,128,256,512,1024,2048];
{
  assert.equal(evolutionCount(0),0);
  levels.forEach((level,i)=>{
    assert.equal(evolutionStar(i),level);
    assert.equal(evolutionCount(level-1),i);
    assert.equal(evolutionCount(level),i+1);
    assert.equal(evolutionCount(2*level-1),i+1);
  });
  const ids=schools.flatMap(k=>evolutionSchools[k].ids);
  assert.deepEqual([...ids].sort(),Object.keys(evolutionCards).sort());
  for(const k of schools)for(const id of evolutionSchools[k].ids)assert.equal(schoolOf(id),k);
  for(const id of ['leeching','vitality','mend'])assert.equal(schoolOf(id),'blood');
  for(const id of ['venom','cloud'])assert.equal(schoolOf(id),'unholy');
  for(const id of ['speed','fangs','fury','frostbite'])assert.equal(schoolOf(id),'frost');
}
const total=obj=>Object.values(obj||{}).reduce((a,b)=>a+b,0);
function arena(seed=121){
  const b=new Battle(0,false,{},seed);
  const wall='#'.repeat(31),lane='#'+'.'.repeat(29)+'#';
  b.f=new Field([wall,lane,lane,lane,wall]);
  b.units=[];b.refresh();b.started=true;b.next=Infinity;b.choicesEnabled=true;
  return b;
}
function infect(b,rank=0,x=200,slot=0){
  const u=typeof slot==='string'?b.spawn({x,y:120},0,0,slot):b.spawn({x,y:120},slot);
  if(rank)b.promote(u,rank);
  b.hurtMerc(u,200*u.max);assert.ok(u.incubate>0);
  return u;
}
function convert(b,rank=0,x=200,slot=0){
  const z=infect(b,rank,x,slot);
  b.turn(z);b.refresh();
  assert.equal(z.team,'zombie');assert.equal(z.star,rank);
  return z;
}
function choices(b,type='evolution'){
  assert.equal(b.offer?.type,type);
  const ids=b.offer.ids;
  assert.equal(ids.length,3);assert.equal(new Set(ids).size,3);
  for(const id of ids)assert.ok(typeof id==='string'&&id);
  assert.deepEqual(ids.map(id=>schoolOf(id)),schools);
  return ids;
}
function checkPath(b){
  // Each zombie owns exactly the prefix of the shared path it has reached.
  const locked={};
  for(const id of b.evolutionPath)locked[id]=(locked[id]||0)+1;
  assert.deepEqual(b.pathRanks,locked);
  for(const z of b.units){
    if(z.dead||z.team!=='zombie')continue;
    const path=b.evolutionPath.filter((id,i)=>2**i<=z.star);
    assert.equal(z.evolvedThrough,path.length);
    const ranks={},ledger={blood:0,unholy:0,frost:0};
    for(const id of path){
      ranks[id]=(ranks[id]||0)+1;
      ledger[schoolOf(id)]++;
    }
    if(b.mutation){assert.equal(z.hordeBonus,b.mutation);ledger[schoolOf(b.mutation)]++}
    assert.deepEqual(schoolLedger(z),ledger,'Appearance must reflect this zombie’s own unlocked schools');
    assert.deepEqual({...z.evolutions},ranks,'Wrong upgrades on '+z.kind+' at '+z.star+'★');
  }
}
function pick(b,z,star,id){
  const ids=choices(b);
  assert.equal(b.offer.star,star);
  const prior=b.evolutionPath.length;
  assert.equal(star,2**prior);
  const previous=b.evolutionPath.slice();
  id??=ids[0];
  assert.ok(ids.includes(id));
  const before=z.evolutions?.[id]||0;
  assert.equal(total(z.evolutions),prior);
  assert.equal(b.chooseEvolution(id),true);
  assert.deepEqual(b.evolutionPath,[...previous,id]);
  assert.equal(z.evolutions[id],before+1);
  assert.equal(total(z.evolutions),prior+1);
  checkPath(b);
}
function frozen(b){
  const state=()=>JSON.stringify([b.tick,b.time,b.units,b.cool,b.packs,b.pools,b.frenzy,b.offer,b.evolutionPath,b.events,b.done]);
  const before=state();
  assert.equal(b.ability('frenzy'),false);
  assert.equal(b.ability('golem',{x:500,y:120}),false);
  for(let i=0;i<120;i++)b.step();
  assert.equal(state(),before,'The simulation changed while awaiting a choice');
}
{
  const b=arena(),z=convert(b);
  assert.deepEqual(b.evolutionPath,[]);
  assert.ok(!b.offer);assert.equal(total(z.evolutions),0);
  assert.equal(total(z.traits),1);assert.equal(total(z.genes),1);
  const other=convert(arena(5921));
  assert.deepEqual(z.traits,other.traits);assert.deepEqual(z.genes,other.genes);
  assert.equal(b.chooseEvolution('cloud'),false);
  b.spawn({x:1200,y:120},0);b.refresh();b.promoteZombie(z,1);
  assert.deepEqual(choices(b),opening);
  for(const invalid of ['','bogus','toString','__proto__',null,undefined,0]){
    assert.equal(b.chooseEvolution(invalid),false);
    assert.deepEqual(choices(b),opening);assert.equal(total(z.evolutions),0);assert.deepEqual(b.evolutionPath,[]);
  }
  frozen(b);pick(b,z,1,'speed');
  assert.ok(!b.offer);assert.equal(b.chooseEvolution('speed'),false);
  assert.equal(total(z.evolutions),1);
  b.step();assert.equal(b.tick,1);
}
{
  // Both timers expire in one frame. Only two decisions are needed,
  // with both forms receiving the same selections at 1★ and 2★.
  const b=arena(),a=infect(b,2,200),c=infect(b,3,400,2);
  a.incubate=c.incubate=STEP;
  b.spawn({x:1200,y:120},0);b.refresh();b.step();
  assert.equal(b.converted,2);assert.equal(a.star,2);assert.equal(c.star,3);
  for(let n=1;n<=2;n++){
    assert.equal(b.offer.left,3-n);
    frozen(b);pick(b,c,n,n===1?'leeching':undefined);
    if(n===1)assert.equal(a.evolutions.leeching,1);
  }
  assert.ok(!b.offer);assert.equal(total(a.evolutions),2);assert.equal(total(c.evolutions),2);
  assert.equal(b.tick,1);b.step();assert.equal(b.tick,2);
}
{
  // After locking 1★, a simultaneous pair at 2★ and 4★ owes exactly
  // two new milestones in addition to the seventh-turn bonus.
  const b=arena(),first=convert(b,1);
  pick(b,first,1,'leeching');
  for(let n=0;n<4;n++)convert(b,0,300+100*n);
  const a=infect(b,2,700),c=infect(b,4,900,2);
  a.incubate=c.incubate=STEP;
  b.spawn({x:1200,y:120},0);b.refresh();b.step();
  assert.equal(b.converted,7);checkPath(b);
  for(let n=3;n>=1;n--){
    assert.equal(b.offer.left,n);frozen(b);
    if(b.offer.type==='bonus')assert.ok(b.chooseEvolution(choices(b,'bonus')[0]));
    else pick(b,c,2**b.evolutionPath.length);
  }
  assert.equal(b.evolutionPath.length,3);assert.ok(!b.offer&&b.mutation);checkPath(b);
  convert(b,4,1100);assert.ok(!b.offer);checkPath(b);
}
{
  // Two 0★ zombies earn known stars through different actions. A new
  // conversion later catches up, and a fresh run can choose differently.
  const b=arena(),a=convert(b,1),k=convert(b,0,500,2),e=convert(b,0,800,1);
  pick(b,a,1,'leeching');
  assert.deepEqual(k.evolutions,{});assert.deepEqual(e.evolutions,{});
  const prey=b.spawn({x:518,y:120},0);
  b.refresh();k.protection=k.cd=0;prey.hp=1;b.zombie(k);
  assert.equal(k.kills,1);assert.equal(k.star,1);assert.ok(!b.offer);checkPath(b);
  b.pools=[{x:e.x,y:e.y,rank:1,ready:0,life:20}];
  b.zombie(e);assert.equal(b.absorbed,1);assert.equal(e.star,1);assert.ok(!b.offer);checkPath(b);
  const late=convert(b,1,1000,4);assert.equal(late.evolutions.leeching,1);
  assert.ok(!b.offer);assert.equal(b.chooseEvolution('cloud'),false);checkPath(b);
  // Verify actual leeching on the later recipient against a live merc.
  const victim=b.spawn({x:1018,y:120},0);b.refresh();
  late.protection=late.cd=0;late.hp-=40;const hp=late.hp;
  b.zombie(late);
  assert.ok(victim.hp<victim.max&&late.hp>hp);
  assert.ok(Math.abs(late.hp-hp-.1*strength(late.star)*(victim.max-victim.hp))<1e-7);
  const fresh=arena(),newLeader=convert(fresh,1);
  assert.deepEqual(choices(fresh),opening);pick(fresh,newLeader,1,'cloud');
  assert.deepEqual(b.evolutionPath,['leeching']);checkPath(b);
}
{
  // A dead leader cannot erase locked choices. Later conversions skip
  // the full known prefix and only prompt when they break the record.
  const b=arena(),leader=convert(b,4);
  for(const n of [1,2,4])pick(b,leader,n);
  const locked=b.evolutionPath.slice();
  leader.protection=0;b.hit(leader,200*leader.max,null);b.refresh();
  assert.ok(leader.dead);assert.equal(b.zeds.length,0);assert.deepEqual(b.evolutionPath,locked);
  const low=convert(b,2,400),same=convert(b,4,600,1);
  assert.ok(!b.offer);checkPath(b);
  b.promoteZombie(low,2);assert.ok(!b.offer);checkPath(b);
  assert.deepEqual(low.evolutions,same.evolutions);
  const high=convert(b,6,800,2);assert.ok(!b.offer);checkPath(b);
  b.promoteZombie(low,3);assert.equal(low.star,7);assert.ok(!b.offer);
  b.promoteZombie(low,1);pick(b,low,8);assert.ok(!b.offer);
  assert.deepEqual(b.evolutionPath.slice(0,3),locked);
  b.promoteZombie(high,2);assert.ok(!b.offer);checkPath(b);
}
{
  // A bite and a pickup in one action create two pending decisions.
  const b=arena(),z=convert(b),m=b.spawn({x:218,y:120},0);
  b.refresh();m.hp=1;z.protection=z.cd=0;
  b.pools=[{x:z.x,y:z.y,rank:1,ready:0,life:20}];
  b.zombie(z);
  assert.equal(z.kills,1);assert.equal(b.absorbed,1);assert.equal(z.star,2);
  b.hit(m,m.max*200,z);assert.equal(z.star,2);
  pick(b,z,1);frozen(b);pick(b,z,2);assert.ok(!b.offer);
  z.cd=99;b.zombie(z);assert.equal(z.star,2);assert.ok(!b.offer);
}
{
  // Generating the choices must not draw from any of the merc streams,
  // even when it takes many selections to finish a single conversion.
  function mercRolls(enabled){
    const b=arena();b.choicesEnabled=enabled;
    const z=convert(b,15);
    if(enabled)for(const n of [1,2,4,8])pick(b,z,n);
    assert.ok(!b.offer);
    const m=b.spawn({x:300,y:120},0);b.promote(m,5);
    z.protection=0;b.hit(z,200*z.max,m);
    assert.equal(m.star,20);assert.ok(!b.offer);
    return [m.skills,m.specs,b.r(),b.combatRoll(),b.gearRoll(),b.ammoRoll(),b.specRoll()];
  }
  assert.deepEqual(mercRolls(true),mercRolls(false));
}
{
  // 200★ earns just eight picks. A later group of stars crossing two
  // thresholds grants only the two missing picks, in order.
  const b=arena(),z=convert(b,200),seen=new Set();
  let last=[];
  assert.deepEqual(choices(b),opening);
  const milestones=levels.slice(0,10);
  for(const [i,n] of milestones.entries()){
    if(n===256){
      assert.ok(!b.offer);assert.equal(total(z.evolutions),8);
      b.promoteZombie(z,55);assert.equal(z.star,255);assert.ok(!b.offer);
      b.promoteZombie(z,345);assert.equal(z.star,600);
    }
    assert.equal(b.offer.end,i<8?200:600);
    assert.equal(b.offer.left,(i<8?8:10)-i);
    const ids=choices(b);
    for(const id of ids){
      seen.add(id);
      assert.ok((z.evolutions[id]||0)<(evolutionCards[id][4]??Infinity),id+' capped');
    }
    assert.ok(ids.every(id=>!last.includes(id)));last=ids;
    if(n>=188)assert.ok(!ids.includes('hide'),'Armour is already at the 99% limit');
    frozen(b);pick(b,z,n,ids[i%3]);
  }
  assert.ok(seen.size>3);assert.ok(!b.offer);
  assert.equal(total(z.evolutions),10);assert.deepEqual(schoolLedger(z),{blood:4,unholy:3,frost:3});
  const copy=convert(b,600,600,'scout');
  assert.ok(!b.offer);assert.deepEqual(copy.evolutions,z.evolutions);checkPath(b);
  const lower=convert(b,0,900,'medic');
  for(let n=1;n<=600;n++){
    b.promoteZombie(lower,1);assert.ok(!b.offer);checkPath(b);
  }
}
{
  // A single record-holder collecting stars one by one does not freeze
  // combat between boundaries, even after dozens of ordinary promotions.
  const b=arena(),z=convert(b);b.spawn({x:1200,y:120},0);b.refresh();
  const prompts=[];
  for(let n=1;n<=256;n++){
    b.promoteZombie(z,1);
    if(b.offer){
      prompts.push(b.offer.star);assert.equal(b.offer.left,1);
      pick(b,z,n);
    }
    assert.equal(b.offer,null);
  }
  assert.deepEqual(prompts,[1,2,4,8,16,32,64,128,256]);
}
{
  // A pure school build and its visible progress are both per zombie.
  // The recorded leader can change while multiple conversions resolve.
  schools.forEach((school,index)=>{
    const b=arena(125+index),low=convert(b,7),original=choices(b).slice();
    const high=convert(b,130,400,2);
    assert.equal(b.offer.unit,high);assert.equal(b.offer.left,8);
    assert.deepEqual(choices(b),original);
    for(const level of levels.slice(0,8))pick(b,high,level,choices(b)[index]);
    assert.equal(schoolLedger(high)[school],8);
    assert.equal(schoolLedger(low)[school],3);
    assert.equal(b.offer,null);
    b.promoteZombie(low,1);
    assert.equal(schoolLedger(low)[school],4);
    assert.equal(b.offer,null);checkPath(b);
  });
}
{
  // All six team bonuses must be available. Their school is visible even
  // on a new 0★ recruit, without using up the first milestone.
  const seen=new Set();
  for(const roll of [.01,.99])for(let i=0;i<3;i++){
    const b=arena();b.pickRoll=()=>roll;
    for(let j=0;j<7;j++)convert(b,0,150+100*j);
    const bonus=choices(b,'bonus')[i];seen.add(bonus);
    assert.ok(b.chooseEvolution(bonus));assert.equal(b.mutation,bonus);
    const recruit=convert(b,0,900);
    checkPath(b);assert.equal(schoolLedger(recruit)[schools[i]],1);
    assert.deepEqual(b.evolutionPath,[]);assert.equal(b.offer,null);
    b.promoteZombie(recruit,1);pick(b,recruit,1,opening[i]);
    assert.equal(schoolLedger(recruit)[schools[i]],2);
  }
  assert.deepEqual([...seen].sort(),[...bonuses].sort());
}
{
  // Seventh infection grants a separate team bonus, even if it also
  // inherits stars. Either order must keep combat paused until all resolve.
  const b=arena();
  for(let n=0;n<6;n++)convert(b,0,120+100*n);
  assert.ok(!b.offer);assert.ok(!b.mutation);
  const z=convert(b,2,720);
  let bonus;
  for(let n=0;n<3;n++){
    assert.equal(b.offer.left,3-n);
    frozen(b);
    if(b.offer.type==='bonus'){
      const ids=choices(b,'bonus');
      assert.ok(!bonus&&!b.mutation);assert.ok(ids.every(id=>bonuses.includes(id)));
      assert.equal(b.chooseEvolution('bogus'),false);assert.ok(!b.mutation);
      const path=b.evolutionPath.slice();
      bonus=ids[1];assert.equal(b.chooseEvolution(bonus),true);
      assert.deepEqual(b.evolutionPath,path);checkPath(b);
      assert.equal(b.mutation,bonus);
    }else pick(b,z,total(z.evolutions)+1);
  }
  assert.ok(bonus);assert.equal(total(z.evolutions),2);assert.ok(!b.offer);
  convert(b,2,820);assert.ok(!b.offer);assert.equal(b.mutation,bonus);checkPath(b);
}
{
  // Compare identical battles while taking different cards. Verify actual
  // bite healing, walking distance and death gas, beyond bookkeeping.
  function effects(id){
    const b=arena(),z=convert(b,1,200,'scout');
    pick(b,z,1,id);
    const rng=[b.r(),b.combatRoll(),b.gearRoll(),b.ammoRoll(),b.specRoll()];
    const x=z.x;const prey=b.spawn({x:720,y:z.y},1);b.refresh();b.zombie(z);
    const distance=z.x-x;
    prey.dead=true;z.protection=z.cd=0;
    const m=b.spawn({x:z.x+18,y:z.y},0);b.refresh();
    z.hp=z.max/2;const hp=z.hp;
    b.zombie(z);assert.ok(m.hp<m.max);
    const heal=z.hp-hp;
    b.hit(z,200*z.max,null);assert.ok(z.dead);
    return {distance,heal,clouds:b.gas.length,rng};
  }
  const leech=effects('leeching'),fast=effects('speed'),cloud=effects('cloud');
  assert.ok(leech.heal>fast.heal,'Leeching fangs must increase healing from a bite');
  assert.ok(fast.distance>cloud.distance,'Speed must increase walking distance');
  assert.ok(cloud.clouds>fast.clouds,'Cloud must release gas on death');
  assert.deepEqual(leech.rng,fast.rng);assert.deepEqual(cloud.rng,fast.rng);
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' should be '+b);
// Find a real deal containing a desired card. Avoid injecting cards into
// the offer, which would conceal cards that cannot appear in a game.
function second(id,slot=0){
  for(let i=1;i<=80;i++){
    const b=arena(Math.imul(i,2654435761)>>>0),z=convert(b,2,200,slot);
    // First-deal cards may be excluded from the following deal.
    // Essence pull is neutral in the bite and native cloud checks below.
    const opener=opening.includes(id);
    pick(b,z,1,opener?id:'speed');
    const next=opener?'magnet':id;
    if(!choices(b).includes(next))continue;
    z.protection=0;z.hp-=55;
    const prior={reach:z.biteRange,cd:z.cd,hp:z.hp,max:z.max,armour:mitigation(z)};
    pick(b,z,2,next);
    return {b,z,prior};
  }
  assert.fail('No offer for '+id+' in 80 different battles');
}
{
  // Applying a stored modifier must match a live pick, including the
  // running bite cooldown, armour, reach and the HP of a wounded zombie.
  for(const id of ['fury','vitality','hide','talons']){
    const {b,z}=second(id);
    const later=convert(b,2,500),wounded=convert(b,1,700);
    wounded.hp-=55;b.promoteZombie(wounded,1);
    assert.ok(!b.offer);checkPath(b);
    for(const u of [later,wounded]){
      near(u.max,z.max);near(u.cd,z.cd);near(u.biteRange,z.biteRange);
      near(mitigation(u),mitigation(z));
    }
    near(later.max,later.hp);near(wounded.max-wounded.hp,55);
  }
}
{
  // The same specialist pick unlocks each form's native second trait.
  // Passing the same threshold by inheritance or promotion is equivalent.
  const {b,z}=second('specialist');
  const leaper=convert(b,1,500,'scout'),witch=convert(b,2,700,'medic');
  assert.equal(leaper.traits.spring,undefined);
  b.promoteZombie(leaper,1);
  assert.deepEqual(z.traits,{shell:1,thorns:1});
  assert.deepEqual(leaper.traits,{swift:1,spring:1});
  assert.deepEqual(witch.traits,{frost:1,regen:1});
  assert.ok(!b.offer);checkPath(b);
}
{
  const {b,z,prior}=second('talons');
  near(z.biteRange,prior.reach);
  const target=b.spawn({x:230,y:120},1);
  b.infectBite(z,target);b.infectBite(z,target);assert.ok(!target.frozen);
  b.infectBite(z,target);near(target.frozen,.5*strength(z.star));
  const hide=second('hide');
  near(1-mitigation(hide.z),(1-hide.prior.armour)*(1-.08*strength(hide.z.star)));
  const m=second('mend');m.b.zombie(m.z);
  near(m.z.hp,m.prior.hp);
  m.b.pools=[{x:m.z.x,y:m.z.y,life:Infinity,ready:1,rank:1}];
  m.b.zombie(m.z);
  near(m.z.hp-m.prior.hp,m.z.max*.025*strength(m.z.star)*STEP);
}
{
  const {b,z,prior}=second('vitality');
  near(z.max,prior.max*(1+.15*strength(z.star)));near(z.max-z.hp,55);
  b.promoteZombie(z,1);near(z.max,evolvedHealth({...z,evolutions:{}},0)*(1+.15*strength(z.star)));near(z.max-z.hp,55);assert.ok(!b.offer);
  const hungry=second('hunger'),m=hungry.b.spawn({x:400,y:120},0);
  hungry.b.hit(m,200*m.max,hungry.z);
  assert.equal(hungry.z.star,3);near(hungry.z.max-hungry.z.hp,Math.max(0,55-.1*strength(hungry.z.star)*hungry.z.max));
}
{
  function bite(id,finish=false){
    const {b,z,prior}=second(id,'scout');
    if(id==='fury')near(z.cd,prior.cd/(1+.12*strength(z.star)));
    const m=b.spawn({x:218,y:120},0);b.refresh();b.combatRoll=()=>.5;
    if(finish)m.hp=m.max*.29;
    const before=m.hp;z.cd=0;b.zombie(z);
    return {heal:z.hp-prior.hp,hurt:before-m.hp,cd:z.cd,slow:m.slow};
  }
  const base=bite('talons');
  near(bite('fangs').hurt,base.hurt);
  near(bite('fangs',true).hurt,base.hurt*(1+.32*strength(2)));
  near(bite('fury').cd,base.cd/(1+.12*strength(2)));
  near(bite('frostbite').slow,base.slow+.4*strength(2));
  near(bite('leeching').heal,base.hurt*.1*strength(2));
}
{
  for(const id of ['burst','spines']){
    const {b,z}=second(id,'scout'),m=b.spawn({x:z.x+28,y:z.y},1);
    b.refresh();
    if(id==='spines'){
      b.hit(z,5,m,true);assert.equal(m.hp,m.max);
      b.hit(z,5,m);
    }else b.hit(z,200*z.max,null);
    const falloff=id==='burst'?1-.5*28/(76*strength(z.star)):1;
    near(m.max-m.hp,(id==='burst'?16:4)*falloff*strength(z.star)*(1-mitigation(m)));
  }
  // The Brute starts with a cloud. The same upgrade amplifies all three properties.
  {
    const slot='heavy';
    const base=second('talons',slot),boost=second('cloud',slot);
    for(const {b,z} of [base,boost])b.hit(z,z.max*200,null);
    for(const key of ['radius','life','damage'])near(boost.b.gas[0][key],base.b.gas[0][key]*1.2);
  }
}
{
  assert.deepEqual(playableKinds,['heavy','scout','medic','cqc','commander']);
  for(const slot of playableKinds){
    const fresh=convert(arena(),0,200,slot),role=roles[fresh.kind];
    assert.equal(fresh.kind,slot);
    const [first,next]=role.mutations,[geneA,geneB]=role.genes;
    assert.deepEqual(fresh.traits,{[first]:1});assert.deepEqual(fresh.genes,{[geneA]:1});
    const {b,z}=second('specialist',slot);
    assert.deepEqual(z.traits,{[first]:1,[next]:1});
    assert.deepEqual(z.genes,{[geneA]:1,[geneB]:1});
    b.promoteZombie(z,3);
    assert.deepEqual(z.genes,{[geneA]:2,[geneB]:1});
    assert.ok(choices(b).every(id=>id!=='specialist'&&!role.mutations.includes(id)));
    pick(b,z,4);assert.ok(!b.offer);
    assert.deepEqual(z.traits,{[first]:1,[next]:1});
  }
}
{
  // Verify the optional trait is used in combat for every class.
  for(const slot of playableKinds){
    const id=roles[convert(arena(),0,200,slot).kind].mutations[1];
    const {b,z,prior}=second('specialist',slot);
    const m=b.spawn({x:id==='spring'?310:220,y:120},0);
    b.refresh();z.cd=0;
    switch(id){
      case 'spring': {
        b.zombie(z);assert.equal(b.stats.pounces,1);assert.ok(z.leap);
        const basic=second('talons','scout');
        const target=basic.b.spawn({x:310,y:120},0);
        assert.ok(basic.b.pounce(basic.z,target));
        assert.ok(z.springCD<basic.z.springCD,'Long jump must improve the default leap');
        break;
      }
      case 'gullet':{
        const food=convert(b,0,z.x-28,'scout');
        b.consume(z);assert.ok(food.consumed&&m.slow>0);break;
      }
      case 'gorge': b.zombie(z);assert.ok(z.hp>prior.hp);break;
      case 'thorns': b.hit(z,10,m);assert.ok(m.hp<m.max);break;
      case 'regen': z.cd=10;b.zombie(z);assert.ok(z.hp>prior.hp);break;
      default: assert.fail('Unexpected trait '+id);
    }
  }
}
{
  // Witch summons share the team's choices and stars without unlocking a
  // sixth class, a new bonus or a second copy of the Specialist mutation.
  const {b,z}=second('specialist','medic');
  b.witch(z);b.refresh();
  const thrall=b.zeds.find(a=>a.summoned);
  assert.ok(thrall);assert.equal(b.converted,1);assert.equal(thrall.star,0);
  b.promoteZombie(thrall,2);
  assert.deepEqual(thrall.evolutions,z.evolutions);
  assert.equal(total(thrall.genes),0);assert.equal(total(thrall.traits),0);
  assert.equal(b.offer,null);checkPath(b);
  b.promoteZombie(thrall,2);pick(b,thrall,4);
  assert.equal(total(z.evolutions),2);assert.equal(total(thrall.genes),0);
  b.promoteZombie(z,2);assert.ok(!b.offer);checkPath(b);
}
{
  // First collector dies in the same frame. The next collector must
  // still receive its card, without an unusable prompt for the dead unit.
  const b=arena(),a=convert(b),c=convert(b,0,400);a.protection=c.protection=0;
  b.spawn({x:1200,y:120},0);b.refresh();
  b.pools=[a,c].map(z=>({x:z.x,y:z.y,rank:1,ready:0,life:20}));
  b.traps=[{x:a.x,y:a.y,life:10,arm:0,damage:1e6}];
  b.step();assert.ok(a.dead);assert.equal(b.absorbed,2);
  pick(b,c,1);assert.ok(!b.offer);
}
{
  // Even the last campaign conversion presents its earned choices.
  const b=arena(),z=infect(b,2);z.incubate=STEP;b.refresh();b.step();
  assert.equal(b.done,'win');pick(b,z,1);frozen(b);pick(b,z,2);
  assert.ok(!b.offer);assert.equal(b.done,'win');
}
console.log('Shared milestone evolutions, three schools, pause, inheritance, kill and essence, leader death, run reset, team bonus and card effects passed');
