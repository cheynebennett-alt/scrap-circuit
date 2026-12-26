// Run with node game/class-test.cjs. Use real conversions and wave calls.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mercHealth,hordeHealth,roles,classGenes,specialties,traits}=require('./sim.js');
const forms={heavy:'Brute',scout:'Leaper',medic:'Witch',cqc:'Abomination',commander:'Consumer'};
const names={heavy:'Heavy Gunner',scout:'Scout',medic:'Medic',cqc:'CQC',commander:'Commander'};
const total=map=>Object.values(map).reduce((sum,n)=>sum+n,0);
const events=(b,key)=>b.events.filter(e=>e.key===key);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
assert.deepEqual(Object.keys(roles).sort(),Object.keys(forms).sort());
for(const [pool,table] of Object.entries({specs:specialties,mutations:traits,genes:classGenes})){
  const used=new Set();
  for(const [kind,form] of Object.entries(forms)){
    const row=roles[kind];assert.equal(row.form,form);assert.equal(row.merc,names[kind]);
    assert.equal(row[pool].length,pool==='specs'?3:2);
    for(const id of row[pool]){
      assert.ok(table[id]&&!used.has(id));used.add(id);
    }
  }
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
// Follow the real incubation clock. A zombie keeps the exact merc level
// and receives class-appropriate durability and rolls, never merc gear.
for(const kind of Object.keys(forms))for(const rank of [0,1,2,7,37,200,10001]){
  const b=new Battle(0,false,{shell:2},345);
  const m=b.mercs.find(v=>v.kind===kind&&!v.star);
  b.units=[m];b.refresh();b.started=true;
  if(rank){
    b.promote(m,rank-1);
    b.packs=[b.rollPack({x:m.x,y:m.y,ready:0,life:44})];
    b.collectPack(m);assert.equal(m.gear,0);assert.equal(m.packsTaken,1);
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

// Every promised door gets the advertised share, with safe positions for the squad.
const seenClasses=new Set();
for(const wide of [false,true])for(let stage=0;stage<7;stage++)for(const seed of [33,5001,27183]){
  const b=new Battle(stage,wide,{},seed),f=b.f;
  const officer=b.mercs.find(u=>u.kind==='medic'&&!u.star);
  b.specRoll=()=>.41;b.promote(officer,6);
  b.time=b.next;b.reinforcements();
  const {entries,amount,caller,arrival,bonus}=b.call;
  assert.equal(caller,officer);
  assert.equal(amount,6+bonus);assert.equal(bonus,3); // 2 base × 1.6 stars = 3.2. Opening perks are unique.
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
console.log('PASS: five class conversions, 35 core class upgrades, distinct powers, cover, aura limits and four-door waves across 42 layouts.');
