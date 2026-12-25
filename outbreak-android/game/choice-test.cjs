// Interactive evolution is opt-in in the simulation. Use real infection,
// incubation, kill and puddle paths so missing sources of stars are visible.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,bonuses,roles,strength,mitigation,hordeHealth}=require('./sim.js');
const opening=['leeching','speed','cloud'];
const total=obj=>Object.values(obj||{}).reduce((a,b)=>a+b,0);
function arena(seed=121){
  const b=new Battle(0,false,{},seed);
  const wall='#'.repeat(31),lane='#'+'.'.repeat(29)+'#';
  b.f=new Field([wall,lane,lane,lane,wall]);
  b.units=[];b.refresh();b.started=true;b.next=Infinity;b.choicesEnabled=true;
  return b;
}
function infect(b,rank=0,x=200,slot=0){
  const u=b.spawn({x,y:120},slot);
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
  return ids;
}
function pick(b,z,star,id){
  const ids=choices(b);
  assert.equal(b.offer.unit,z);
  assert.equal(b.offer.star,star);
  id??=ids[0];
  assert.ok(ids.includes(id));
  const before=z.evolutions?.[id]||0;
  assert.equal(total(z.evolutions),star-1);
  assert.equal(b.chooseEvolution(id),true);
  assert.equal(z.evolutions[id],before+1);
  assert.equal(total(z.evolutions),star);
}
function frozen(b){
  const state=()=>JSON.stringify([b.tick,b.time,b.units,b.cool,b.packs,b.pools,b.mark,b.offer,b.events,b.done]);
  const before=state();
  assert.equal(b.ability('surge'),false);
  assert.equal(b.ability('rally',{x:500,y:120}),false);
  for(let i=0;i<120;i++)b.step();
  assert.equal(state(),before,'The simulation changed while awaiting a choice');
}
{
  const b=arena(),z=convert(b);
  assert.ok(!b.offer);assert.equal(total(z.evolutions),0);
  assert.equal(total(z.traits),1);assert.equal(total(z.genes),1);
  const other=convert(arena(5921));
  assert.deepEqual(z.traits,other.traits);assert.deepEqual(z.genes,other.genes);
  assert.equal(b.chooseEvolution('cloud'),false);
  b.spawn({x:1200,y:120},0);b.refresh();b.promoteZombie(z,1);
  assert.deepEqual(choices(b),opening);
  for(const invalid of ['','bogus','toString','__proto__',null,undefined,0]){
    assert.equal(b.chooseEvolution(invalid),false);
    assert.deepEqual(choices(b),opening);assert.equal(total(z.evolutions),0);
  }
  frozen(b);pick(b,z,1,'speed');
  assert.ok(!b.offer);assert.equal(b.chooseEvolution('speed'),false);
  assert.equal(total(z.evolutions),1);
  b.step();assert.equal(b.tick,1);
}
{
  // Both timers expire in one frame. Each zombie must get its own choices.
  const b=arena(),a=infect(b,2,200),c=infect(b,3,400,2);
  a.incubate=c.incubate=STEP;
  b.spawn({x:1200,y:120},0);b.refresh();b.step();
  assert.equal(b.converted,2);assert.equal(a.star,2);assert.equal(c.star,3);
  for(let n=0;n<5;n++){
    frozen(b);const z=b.offer.unit;
    assert.ok(z===a||z===c);pick(b,z,total(z.evolutions)+1);
  }
  assert.ok(!b.offer);assert.equal(total(a.evolutions),2);assert.equal(total(c.evolutions),3);
  assert.equal(b.tick,1);b.step();assert.equal(b.tick,2);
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
    if(enabled)for(let n=1;n<=15;n++)pick(b,z,n);
    assert.ok(!b.offer);
    const m=b.spawn({x:300,y:120},0);b.promote(m,5);
    z.protection=0;b.hit(z,200*z.max,m);
    assert.equal(m.star,6);assert.ok(!b.offer);
    return [m.skills,m.specs,b.r(),b.combatRoll(),b.gearRoll(),b.ammoRoll(),b.specRoll()];
  }
  assert.deepEqual(mercRolls(true),mercRolls(false));
}
{
  // A high-rank conversion and later batch of stars must both be lossless.
  const b=arena(),z=convert(b,200),seen=new Set();
  let last=[];
  assert.deepEqual(choices(b),opening);
  for(let n=1;n<=202;n++){
    if(n===201){assert.ok(!b.offer);b.promoteZombie(z,2)}
    const ids=choices(b);for(const id of ids)seen.add(id);
    assert.ok(ids.some(id=>!last.includes(id)));last=ids;
    assert.ok(!ids.includes('hide'),'Armour is already at the 99% limit');
    for(const id of ['speed','leeching','hide','mend','talons','hunger','spines','frostbite']){
      if(z.evolutions[id]>=(id==='spines'?5:4))assert.ok(!ids.includes(id),id+' cap');
    }
    pick(b,z,n,ids[n%3]);
  }
  assert.ok(seen.size>3);assert.ok(!b.offer);
  assert.equal(z.star,202);assert.equal(total(z.evolutions),202);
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
    frozen(b);
    if(b.offer.type==='bonus'){
      const ids=choices(b,'bonus');
      assert.ok(!bonus&&!b.mutation);assert.ok(ids.every(id=>bonuses.includes(id)));
      assert.equal(b.chooseEvolution('bogus'),false);assert.ok(!b.mutation);
      bonus=ids[1];assert.equal(b.chooseEvolution(bonus),true);
      assert.equal(b.mutation,bonus);
    }else pick(b,z,total(z.evolutions)+1);
  }
  assert.ok(bonus);assert.equal(total(z.evolutions),2);assert.ok(!b.offer);
  convert(b,0,820);assert.ok(!b.offer);assert.equal(b.mutation,bonus);
}
{
  // Compare identical battles while taking different cards. Verify actual
  // bite healing, walking distance and death gas, beyond bookkeeping.
  function effects(id){
    const b=arena(),z=convert(b,1);
    pick(b,z,1,id);
    const rng=[b.r(),b.combatRoll(),b.gearRoll(),b.ammoRoll(),b.specRoll()];
    const x=z.x;b.mark={x:720,y:z.y,life:4};b.zombie(z);
    const distance=z.x-x;
    b.mark=null;z.protection=z.cd=0;
    const m=b.spawn({x:z.x+18,y:z.y},0);b.refresh();
    z.hp=z.max/2;const hp=z.hp;
    b.zombie(z);assert.ok(m.hp<m.max);
    const heal=z.hp-hp;
    b.hit(z,200*z.max,null);assert.ok(z.dead);
    return {distance,heal,clouds:b.gas.length,rng};
  }
  const leech=effects('leeching'),fast=effects('speed'),cloud=effects('cloud');
  assert.ok(leech.heal>fast.heal,'Leeching claws must increase healing from a bite');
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
    pick(b,z,1,'speed');
    if(!choices(b).includes(id))continue;
    z.protection=0;z.hp-=55;
    const prior={reach:z.biteRange,cd:z.cd,hp:z.hp,max:z.max,armour:mitigation(z)};
    pick(b,z,2,id);
    return {b,z,prior};
  }
  assert.fail('No offer for '+id+' in 80 different battles');
}
{
  const {z,prior}=second('talons');
  near(z.biteRange,prior.reach+8);
  const hide=second('hide');
  near(1-mitigation(hide.z),(1-hide.prior.armour)*.92);
  const m=second('mend');m.b.zombie(m.z);
  near(m.z.hp-m.prior.hp,m.z.max*.015*STEP);
}
{
  const {b,z,prior}=second('vitality');
  near(z.max,prior.max*1.15);near(z.max-z.hp,55);
  b.promoteZombie(z,1);near(z.max,hordeHealth(z.kind,3,0)*1.15);near(z.max-z.hp,55);
  const hungry=second('hunger'),m=hungry.b.spawn({x:400,y:120},0);
  hungry.b.hit(m,200*m.max,hungry.z);
  assert.equal(hungry.z.star,3);near(hungry.z.max-hungry.z.hp,55-.1*hungry.z.max);
}
{
  function bite(id){
    const {b,z,prior}=second(id);
    if(id==='fury')near(z.cd,prior.cd/1.12);
    const m=b.spawn({x:218,y:120},0);b.refresh();b.combatRoll=()=>.5;
    z.cd=0;b.zombie(z);
    return {heal:z.hp-prior.hp,hurt:m.max-m.hp,cd:z.cd,slow:m.slow};
  }
  const base=bite('talons');
  near(bite('fangs').hurt,base.hurt*1.15);
  near(bite('fury').cd,base.cd/1.12);
  near(bite('frostbite').slow,base.slow+.4);
  near(bite('leeching').heal,base.hurt*.1);
}
{
  for(const id of ['burst','spines']){
    const {b,z}=second(id),m=b.spawn({x:z.x,y:z.y},0);
    b.refresh();
    if(id==='spines'){
      b.hit(z,5,m,true);assert.equal(m.hp,m.max);
      b.hit(z,5,m);
    }else b.hit(z,200*z.max,null);
    near(m.max-m.hp,(id==='burst'?16:4)*strength(z.star)*(1-mitigation(m)));
  }
  for(const slot of [7,13]){
    const base=second('talons',slot),boost=second('cloud',slot);
    for(const {b,z} of [base,boost])b.hit(z,z.max*200,null);
    for(const key of ['radius','life','damage'])near(boost.b.gas[0][key],base.b.gas[0][key]*1.2);
  }
}
{
  for(const slot of [0,1,2,4,7,10,13]){
    const fresh=convert(arena(),0,200,slot),role=roles[fresh.kind];
    const [first,next]=role.mutations,[geneA,geneB]=role.genes;
    assert.deepEqual(fresh.traits,{[first]:1});assert.deepEqual(fresh.genes,{[geneA]:1});
    const {b,z}=second(next,slot);
    assert.deepEqual(z.traits,{[first]:1,[next]:1});
    assert.deepEqual(z.genes,{[geneA]:1,[geneB]:1});
    b.promoteZombie(z,3);
    assert.deepEqual(z.genes,{[geneA]:2,[geneB]:1});
    for(let n=3;n<=5;n++){
      assert.ok(choices(b).every(id=>!role.mutations.includes(id)));
      pick(b,z,n);
    }
    assert.deepEqual(z.traits,{[first]:1,[next]:1});
  }
}
{
  // Verify the optional trait is used in combat for every class.
  for(const slot of [0,1,2,4,7,10,13]){
    const id=roles[convert(arena(),0,200,slot).kind].mutations[1];
    const {b,z,prior}=second(id,slot);
    const m=b.spawn({x:id==='spring'?310:220,y:120},0);
    const ally=b.spawn({x:290,y:120},0);b.refresh();z.cd=0;
    switch(id){
      case 'siphon': b.zombie(z);assert.ok(z.hp>prior.hp);break;
      case 'spring': b.zombie(z);assert.equal(b.stats.pounces,1);break;
      case 'thorns': b.hit(z,10,m);assert.ok(m.hp<m.max);break;
      case 'regen': z.cd=10;b.zombie(z);assert.ok(z.hp>prior.hp);break;
      case 'blast': b.hit(z,200*z.max,null);assert.ok(m.slow>0);break;
      case 'arc': b.zombie(z);assert.ok(b.stats.arcs>0&&ally.hp<ally.max);break;
      case 'cinder': b.ignite(z,m);assert.equal(b.stats.cinders,1);assert.ok(m.hp<m.max);break;
      default: assert.fail('Unexpected trait '+id);
    }
  }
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
console.log('Interactive evolutions, pause, inheritance, kill and essence, team bonus and card effects passed');
