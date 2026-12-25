// Run with node game/class-test.cjs. Use real conversions and wave calls.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mercHealth,hordeHealth,roles,classGenes,specialties,traits}=require('./sim.js');
const forms={rifle:'Walker',heavy:'Brute',scout:'Runner',grenadier:'Plague Bomber',
  medic:'Witch',sniper:'Stalker',flame:'Carrier'};
const total=map=>Object.values(map).reduce((sum,n)=>sum+n,0);
const events=(b,key)=>b.events.filter(e=>e.key===key);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Verify assignments independently of the pools used by the game itself.
const pairs={
  rifle:    [['ricochet','command'],['howl','siphon'],['maul','feast']],
  heavy:    [['shield','wire'],['shell','thorns'],['quake','plate']],
  scout:    [['dash','reflex'],['swift','spring'],['ambush','wind']],
  grenadier:[['shrapnel','fuse'],['scrap','blast'],['volatile','fallout']],
  medic:    [['medic','stimulant'],['frost','regen'],['curse','wither']],
  sniper:   [['focus','pierce'],['reach','arc'],['barbs','finish']],
  flame:    [['napalm','bellows'],['rupture','cinder'],['seep','choke']]
};
assert.deepEqual(new Set(Object.keys(roles)),new Set(Object.keys(forms)));
const catalog={specs:specialties,mutations:traits,genes:classGenes};
for(const [i,[pool,definitions]] of Object.entries(catalog).entries()){
  const assigned=new Set();
  for(const [kind,form] of Object.entries(forms)){
    const role=roles[kind];
    assert.equal(role.form,form);
    assert.deepEqual(role[pool],pairs[kind][i],kind+' '+pool);
    for(const key of role[pool]){
      assert.ok(!assigned.has(key) && definitions[key],key+' must be defined and unique to its class');
      assigned.add(key);
    }
  }
  assert.deepEqual(assigned,new Set(Object.keys(definitions)),'Every '+pool+' entry must be reachable');
}

function checkRolls(z){
  assert.equal(total(z.traits),1+z.star,'One class mutation at birth and one per star');
  assert.equal(total(z.genes),1+Math.floor(z.star/2),'One class roll at birth and one per two stars');
  for(const [map,pool] of [[z.traits,'mutations'],[z.genes,'genes']]){
    for(const [name,count] of Object.entries(map)){
      assert.ok(roles[z.kind][pool].includes(name) && Number.isSafeInteger(count) && count>0,z.kind+' '+name);
    }
  }
}
function convert(b,u){
  b.hurtMerc(u,2*u.hp);
  b.turn(u);
  u.protection=0; // These fixtures exercise combat after the shield has expired.
  assert.equal(u.team,'zombie');
  assert.deepEqual(u.specs,[]);
  assert.deepEqual(Object.keys(u.skills),[]);
  checkRolls(u);
}
// Exercise all seven rolls on the same stream. A repeat seed must reproduce them.
function hatch(seed){
  const b=new Battle(0,false,{},seed);
  return Object.keys(forms).map(kind=>{
    const u=b.units.find(v=>v.kind===kind && !v.star);
    assert.ok(u,'Missing '+kind+' from the first sector');
    convert(b,u);
    return Object.keys(u.genes)[0];
  });
}
const rolled=new Set();
for(let i=1;i<=24;i++){
  const picks=hatch(7867*i);
  assert.deepEqual(picks,hatch(7867*i));
  for(const gene of picks)rolled.add(gene);
}
assert.deepEqual(rolled,new Set(Object.keys(classGenes)));
for(const [i,kind] of Object.keys(forms).entries()){
  const b=new Battle(),u=b.units[0];
  b.units=[u];u.kind=kind;
  b.promote(u,i);
  convert(b,u);b.refresh();
  assert.equal(u.star,i);
  for(const rank of [1,1,7,100]){
    b.promoteZombie(u,rank-1);
    const before={...u.genes},stars=u.star;
    b.pools.push({x:u.x,y:u.y,ready:0,life:5,rank});
    b.zombie(u);
    assert.equal(u.star,stars+1);
    checkRolls(u);
    for(const gene in before)assert.ok(u.genes[gene]>=before[gene],'Roles never reroll earlier traits');
  }
}

// Follow the real incubation clock. A zombie keeps the exact merc level
// and receives class-appropriate durability and rolls, never merc gear.
for(const kind of Object.keys(forms))for(const rank of [0,1,2,7,37,200,10001]){
  const b=new Battle(0,false,{shell:2},345);
  const m=b.mercs.find(v=>v.kind===kind&&!v.star);
  b.units=[m];b.refresh();b.started=true;
  if(rank){
    b.promote(m,rank-1);
    b.packs=[b.rollPack({x:m.x,y:m.y,ready:0,life:44})];
    b.collectPack(m);assert.equal(m.gear,1);
  }
  assert.equal(m.star,rank);
  b.hurtMerc(m,101*m.max);
  for(let i=1;i<Math.round(5/STEP);i++)b.step();
  assert.ok(m.incubate>0);assert.equal(m.team,'merc');assert.equal(m.star,rank);
  b.step();
  assert.equal(m.team,'zombie');assert.equal(m.kind,kind);assert.equal(m.star,rank);
  assert.equal(m.protection,3);assert.equal(m.hp,m.max);
  assert.equal(m.max,hordeHealth(kind,rank,2));assert.equal(m.scale,1+rank/10);
  assert.equal(b.peakRank,rank);assert.equal(m.gear,0);
  for(const key of ['weapons','abilities','ammo','shares','skills','gearCD'])assert.deepEqual(m[key],{});
  checkRolls(m);
  const drops=b.packs.filter(p=>!p.used);
  assert.equal(drops.length,1);assert.equal(drops[0].rank,1);
}

// Pack and essence pickups must reach the same rank and apply each
// class's full HP curve, even after the armour cap.
for(const kind of Object.keys(forms)){
  const b=new Battle(),m=b.mercs.find(u=>u.kind===kind&&!u.star);
  const z=b.spawn(b.f.floor[0],0);
  z.kind=kind;convert(b,z);
  b.units=[m,z];b.refresh();
  z.protection=3; // Allow pickups without attacking the other test unit.
  const mercBase=m.max,zombieBase=z.max;
  b.packs=[];
  for(const rank of [1,2,2,7,1000]){
    b.promote(m,rank-1);b.promoteZombie(z,rank-1);
    const before=[m.max,z.max],stars=m.star;
    b.packs.push({x:m.x,y:m.y,ready:0,life:5,rank});
    b.pools.push({x:z.x,y:z.y,ready:0,life:5,rank});
    b.collectPack(m);b.zombie(z);
    assert.equal(m.star,stars+1);assert.equal(m.star,z.star);
    assert.ok(m.max>before[0] && z.max>before[1]);
    assert.equal(m.max,mercHealth(kind,m.star));
    assert.equal(z.max,hordeHealth(kind,z.star));
    for(const [unit,base] of [[m,mercBase],[z,zombieBase]]){
      assert.ok(unit.max>base*(1+unit.star/10),kind+' missing HP for attack rate');
    }
    checkRolls(z);
  }
}

// A single pillar blocks the short diagonal from (229,161) to (257,133).
function arena(mercs,zeds,choice){
  const b=new Battle();
  b.combatRoll=()=>.5;
  if(choice!==undefined){
    b.classRoll=()=>choice;
    b.evolution=()=>0;
  }
  b.f=new Field([
    '############','#..........#','#..........#','#....#.....#',
    '#..........#','#..........#','#..........#','############'
  ]);
  b.units=b.units.slice(0,mercs.length+zeds.length);
  [...mercs,...zeds].forEach(([kind,x,y=264],i)=>{
    const u=b.units[i];
    assert.ok(b.f.clear(x,y));
    Object.assign(u,{kind,x,y,star:0,cd:0,hp:100,max:100,specs:[],skills:{}});
    if(i>=mercs.length){
      convert(b,u);
      // Isolate class powers from mutation effects such as Volt or Pounce.
      Object.assign(u,{traits:{},cd:0,stride:1});
    }
  });
  b.packs=[];b.events=[];b.started=true;b.refresh();
  return b;
}
{
  const b=arena([['grenadier',100]],[['rifle',235],['rifle',270]]);
  b.merc(b.mercs[0]);
  assert.equal(b.grenades.length,1,'Grenadiers do not need two stars');
  assert.ok(b.mercs[0].grenadeCD>0);
}
{
  const b=arena([['medic',100],['rifle',152]],[['heavy',267]]);
  const [healer,ally]=b.mercs;
  ally.hp=44;b.merc(healer);
  assert.ok(ally.hp>44 && ally.hp<=ally.max && healer.medicCD>0,'A medic can heal at zero stars');
  const hp=ally.hp;
  b.merc(healer);
  assert.equal(ally.hp,hp);
}
{
  const b=arena([['rifle',205,161],['rifle',257,133],['rifle',480]],[['grenadier',229,161],['heavy',229,201]]);
  const [victim,behind,far]=b.mercs,[bomber,friend]=b.zeds;
  assert.ok(!b.f.visible(bomber,behind));
  b.hit(bomber,1,victim);
  assert.equal(victim.hp,100,'The bomber must be killed before it bursts');
  b.hit(bomber,1e6,victim);
  const hp=victim.hp;
  assert.ok(hp<100 && friend.hp===friend.max && b.gas.length===1);
  b.hit(bomber,1e6,victim);
  assert.equal(events(b,'plague').length,1);
  assert.equal(victim.hp,hp);
  for(let i=0;i<Math.round(.4/STEP);i++)b.gasStep();
  assert.ok(victim.hp<hp,'The lingering cloud drains more health');
  assert.equal(behind.hp,100);
  assert.equal(far.hp,100);
}

// Hold the mutation roll fixed and contrast the two gene branches of each class.
function branch(choice){
  const fight=kind=>arena([['rifle',124],['rifle',160]],[[kind,100],['rifle',65]],choice);
  const b=fight('rifle'),brute=fight('heavy'),runner=fight('scout'),bomb=fight('grenadier'),
    witch=fight('medic'),stalker=fight('sniper'),carrier=fight('flame');
  const [walker,ally]=b.zeds;
  ally.hp=12;b.zombie(walker);
  const packDamage=100-b.mercs[0].hp;
  walker.cd=0;b.mercs[0].hp=1;b.zombie(walker);
  const tank=brute.zeds[0];brute.zombie(tank);brute.hit(tank,25,null);
  runner.mercs[0].x=258;runner.mercs[1].x=210;runner.zombie(runner.zeds[0]);
  const dashWait=runner.zeds[0].classCD;
  runner.mercs[1].x=126;runner.zombie(runner.zeds[0]);
  bomb.hit(bomb.zeds[0],1e6,null);
  witch.auras();
  stalker.mercs[0].hp=50;stalker.zombie(stalker.zeds[0]);
  carrier.zombie(carrier.zeds[0]);carrier.gasStep();
  return {packDamage,allyHP:ally.hp,damageTaken:tank.max-tank.hp,slamSlow:brute.mercs[1].slow,
    dashWait,sprintDamage:100-runner.mercs[1].hp,blastDamage:100-bomb.mercs[0].hp,gasTime:bomb.gas[0].life,
    weakness:witch.mercs[0].weak,wither:witch.mercs[0].wither,
    reach:stalker.zeds[0].biteRange,execution:50-stalker.mercs[0].hp,
    ventRadius:carrier.gas[0].radius,choke:carrier.mercs[0].slow};
}
const left=branch(0),right=branch(.99);
for(const field of ['packDamage','damageTaken','slamSlow','dashWait','sprintDamage','blastDamage','weakness','reach','ventRadius']){
  assert.ok(left[field]>right[field],field+' must change with the class trait');
}
for(const field of ['allyHP','gasTime','wither','execution','choke']){
  assert.ok(left[field]<right[field],field+' must change with the class trait');
}
{
  const b=arena([['rifle',200]],[['flame',169]]);
  b.hit(b.zeds[0],1e6,b.mercs[0]);
  assert.ok(b.gas.length && !events(b,'plague').length,'Carrier releases gas without a bomber blast');
}
{
  const b=arena([['rifle',205,161],['rifle',229,201],['rifle',257,133],['rifle',480]],[['heavy',229,161]]);
  b.zombie(b.zeds[0]);
  const [first,second,behind,far]=b.mercs;
  assert.ok(first.hp<100 && second.hp<100 && behind.hp===100 && far.hp===100);
  assert.equal(events(b,'smash').length,1);
}
{
  const speed=kind=>{
    const b=arena([['rifle',270]],[[kind,100]]);
    const z=b.zeds[0];
    b.zombie(z);
    if(kind==='scout')assert.equal(events(b,'sprint').length,1);
    return z.x-100;
  };
  assert.ok(speed('scout')>speed('rifle'));
  const b=arena([['rifle',142]],[['sniper',100]]);
  b.zombie(b.zeds[0]);
  assert.ok(b.mercs[0].hp<100 && events(b,'rend').length,'Stalker can strike outside normal bite range');
}
{
  const b=arena([['rifle',205,161],['rifle',257,133],['rifle',480]],[['medic',229,161]]);
  const [near,behind,far]=b.mercs,[witch]=b.zeds;
  b.auras();
  assert.ok(near.weak>0 && !behind.weak && !far.weak,'Weakening respects range and cover');
  near.x=62;near.y=308;b.auras();
  assert.ok(!near.weak,'Leaving an aura restores normal damage');
  near.x=205;near.y=161;b.auras();
  assert.ok(near.weak>0);
  b.hit(witch,1e6,near);b.auras();
  assert.ok(!near.weak,'The aura ends with the Witch');
}
{
  // Identical target, shooter and weapons, with zero, one or two overlapping Witches.
  const shot=(first,second)=>{
    const b=arena([['rifle',120]],[['rifle',184],['medic',120,184],['medic',156,184]]);
    const [target,w1,w2]=b.zeds;
    if(!first)w1.x=464;
    if(!second)w2.x=505;
    b.step();
    return target.max-target.hp;
  };
  const both=shot(true,true),first=shot(true,false),second=shot(false,true),normal=shot(false,false);
  assert.ok(both>0 && first<normal && second<normal,'A weakened merc still shoots, with reduced power');
  assert.equal(both,Math.min(first,second),'Overlapping auras do not multiply');
}

// Every promised door gets the advertised share, with safe positions for the squad.
const seenClasses=new Set();
for(const wide of [false,true])for(let stage=0;stage<7;stage++)for(const seed of [33,5001,27183]){
  const b=new Battle(stage,wide,{},seed),f=b.f;
  const officer=b.mercs.find(u=>u.kind==='rifle'&&!u.star);
  b.specRoll=()=>.99;b.promote(officer,6);
  b.time=b.next;b.reinforcements();
  const {entries,amount,caller,arrival,bonus}=b.call;
  assert.equal(caller,officer);
  assert.equal(amount,6+bonus);assert.equal(bonus,5);
  assert.equal(entries.length,4);
  const counts=entries.map(e=>e.amount);
  assert.equal(counts.reduce((a,c)=>a+c,0),amount);
  assert.ok(Math.min(...counts)>0 && Math.max(...counts)-Math.min(...counts)<=1);
  const n=b.units.length;
  b.time=arrival-STEP;b.reinforcements();
  assert.equal(b.units.length,n);
  b.time=arrival;b.reinforcements();
  const troops=b.units.slice(n),doors=events(b,'entry');
  assert.equal(troops.length,amount);
  assert.equal(doors.length,4);
  for(const p of f.exits){
    const group=entries.find(e=>!distance(e.pad,p));
    assert.ok(group && doors.some(e=>!distance(e,p) && e.n===group.amount));
    const squad=troops.filter(u=>!distance(u.entry,p));
    assert.equal(squad.length,group.amount,'The actual squad matches the door marker');
    assert.ok(squad.some(u=>!distance(u,p)),'One fighter at each open entry');
    assert.ok(squad.every(u=>f.visible(p,u,10)),'Entry path cannot cross walls or closed doors');
  }
  for(const u of troops){
    assert.ok(f.clear(u.x,u.y));
    assert.ok(b.units.every(v=>v===u || distance(u,v)>29),
      'Entry spacing at stage '+stage+', landscape '+wide+', seed '+seed+', unit '+u.id);
    seenClasses.add(u.kind);
  }
}
assert.deepEqual(seenClasses,new Set(Object.keys(forms)));
{
  // A cleared Lockdown sector still receives all four squads. Occupied doorways
  // need safe nearby slots and the nearest wall must stay intact.
  const b=new Battle(6);
  b.units=b.units.slice(0,4);
  b.units.forEach((u,i)=>{Object.assign(u,b.f.exits[i]);convert(b,u)});
  b.refresh();b.time=b.next;b.reinforcements();
  assert.ok(!b.call.caller);
  b.time=b.call.arrival;b.reinforcements();
  assert.equal(events(b,'entry').length,4);
  for(const m of b.mercs){
    assert.ok(b.f.visible(m.entry,m,10));
    assert.ok(b.units.every(u=>m===u||distance(m,u)>29));
  }
  assert.equal(b.nearest(b.zeds[0],b.mercs).hit,null,'Neither team can attack through the shutter');
  b.tick=Math.round(b.time/STEP);b.started=true;
  for(let j=0;j<7;j++)b.step();
  assert.ok(b.mercs.every(m=>m.entry&&m.hp===m.max&&!m.firing),'Fighters arrive before dealing or receiving damage');
  for(let j=0;j<12;j++)b.step();
  assert.ok(b.mercs.length&&b.mercs.every(m=>!m.entry));
  assert.equal(b.nearest(b.zeds[0],b.mercs).hit,null,'The squad keeps its shields after leaving the doors');
  for(let j=19;j<90;j++)b.step();
  assert.ok(b.nearest(b.zeds[0],b.mercs).hit,'The squad becomes targetable after three seconds');
}
{
  const b=new Battle();
  b.time=b.next;b.reinforcements();
  const {caller,arrival}=b.call,n=b.units.length;
  b.hurtMerc(caller,2*caller.hp);
  b.time=arrival;b.reinforcements();
  assert.equal(b.units.length,n);assert.equal(b.jams,1);
  assert.ok(!b.call && !events(b,'entry').length,'A stopped radio call closes every entry');
}
for(const limit of [68,70,72]){
  const b=new Battle();
  for(const p of b.f.floor){
    if(b.units.length===limit)break;
    if(b.units.every(u=>distance(u,p)>29))b.spawn(p,1);
  }
  b.refresh();b.time=b.next;b.reinforcements();
  if(limit===68){
    assert.equal(b.call.amount,4);
    assert.ok(b.call.entries.every(e=>e.amount===1));
    b.time=b.call.arrival;b.reinforcements();
  }else assert.ok(!b.call && b.next>b.time,'A nearly full arena defers the entire call');
  assert.ok(b.units.length<=72);
  if(limit===68)assert.equal(b.units.length,72,'Exactly four free slots allow a full set of entries');
}
console.log('PASS: seven class conversions, 42 class-locked upgrades, distinct powers, cover, aura limits and four-door waves across 42 layouts.');
