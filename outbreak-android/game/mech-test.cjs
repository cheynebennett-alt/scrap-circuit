// Run with node game/mech-test.cjs. Simulate actual radio countdowns, then
// use the same fixed clock as play for shield, destruction and drop timing.
const assert=require('node:assert/strict');
const {Battle,STEP,bodyGap}=require('./sim.js');
function ready(wave,wide=false,stage=6){
  const b=new Battle(stage,wide,{},123);
  b.units=[];b.refresh();b.wave=wave-1;
  return b;
}
function arrive(b){
  b.time=b.next;b.reinforcements();const call=b.call;
  assert.ok(call);b.time=call.arrival-STEP;b.reinforcements();
  assert.ok(!b.units.some(u=>u.boss));
  b.time=call.arrival;b.tick=Math.round(b.time/STEP);b.reinforcements();
  return call;
}
for(const wide of [false,true])for(let wave=1;wave<=25;wave++){
  const b=ready(wave,wide),{amount}=arrive(b);
  assert.equal(amount,Math.round(6*Math.pow(1.1,wave-1)));
  assert.equal(b.units.filter(m=>!m.boss).length,amount);
  const machines=b.mercs.filter(u=>u.boss);
  assert.equal(machines.length,Number(wave%5===0));
  if(machines.length){
    const m=machines[0];
    assert.equal(m.x,b.f.W/2);assert.equal(m.y,b.f.H/2);
    assert.ok(b.f.clear(m.x,m.y,20));assert.equal(m.protection,5);
    assert.equal(m.star,wave);assert.equal(m.gear,0);
  }
}
for(let s=0;s<6;s++){
  const b=ready(5,false,s);b.spawn(b.f.floor[0],1);b.refresh();
  assert.equal(arrive(b).amount,14);
  assert.equal(b.stats.mechs,0);
}
{
  // A jam keeps the caller's drop on the floor, even on the next landing.
  const b=ready(5);const m=b.spawn(b.f.floor[0],0,0,'medic');b.refresh();
  b.time=b.next;b.reinforcements();b.hurtMerc(m,1e6);
  b.time=b.call.arrival;b.reinforcements();
  assert.equal(b.wave,4);assert.equal(b.jams,1);assert.equal(b.packs.length,1);
  assert.equal(b.stats.mechs,0);assert.equal(b.stats.packsConsumed,0);
  const dropped=b.packs[0];
  b.refresh();arrive(b);assert.equal(b.wave,5);assert.equal(b.stats.packsConsumed,0);
  assert.equal(b.packs[0],dropped);assert.ok(!dropped.used);
}
for(const wide of [false,true]){
  const b=ready(5,wide);
  const c=b.mechPoint(),ally=b.spawn(b.f.floor[0],1);
  const pack=(i,ready=0)=>b.rollPack({...b.f.floor[i],ready,life:40});
  const assigned=pack(0),delayed=pack(51,999),underfoot=Object.assign(pack(1),c);
  const salvagePack=b.rollPack({...pack(8),mechPack:true,sourceId:10});
  const recovered=b.rollPack({...pack(10),mechPack:true,sourceId:11});
  b.packs=[assigned,delayed,underfoot,salvagePack,recovered];
  assigned.collector=ally.id;ally.loot=assigned;
  const essence={...b.f.floor[22],ready:0,rank:1,life:32};
  b.pools=[essence];b.refresh();
  const refs=b.packs.slice(),snapshot=structuredClone(b.packs),poolBefore={...essence};
  arrive(b);
  const mech=b.mercs.find(u=>u.boss);
  b.collectPack(mech);
  assert.equal(b.stats.packsConsumed,0);assert.equal(mech.gear,0);
  assert.equal(mech.star,5);assert.equal(mech.max,440*1.5);
  assert.deepEqual([mech.weapons,mech.abilities,mech.ammo],[{},{},{}]);
  assert.equal(ally.loot,assigned);
  assert.deepEqual(b.packs,snapshot);refs.forEach((p,i)=>assert.equal(b.packs[i],p));
  assert.equal(b.pools[0],essence);assert.deepEqual(b.pools,[poolBefore]);
  const e=b.events.find(e=>e.key==='mech');
  assert.equal(e.star,5);assert.equal(e.rank,0);assert.equal(e.n,0);assert.deepEqual(e.packs,[]);
  // The original collector still gets the exact pack that was assigned.
  const rank=ally.star;b.collectPack(ally);
  assert.ok(assigned.used);assert.equal(ally.star,rank+1);
  assert.equal(ally.gear,0);assert.equal(ally.packsTaken,1);
  assert.deepEqual([ally.weapons,ally.abilities,ally.ammo],[{},{},{}]);
  Object.assign(ally,{x:delayed.x,y:delayed.y});b.collectPack(ally);
  assert.ok(!delayed.used);assert.equal(ally.star,rank+1);
  const z=b.spawn({x:c.x+64,y:c.y},0,0,'scout');
  b.hurtMerc(z,1e6);b.turn(z);z.protection=0;z.springCD=10; // Stay grounded on the shield expiry tick.
  b.units=[mech,z];b.refresh();b.pools=[];b.gas=[];b.started=true;b.next=Infinity;
  // Keep a pack directly under the mech before and after shield expiry.
  b.packs=[underfoot];b.events=[];
  for(let i=0;i<149;i++){
    b.step();b.hit(mech,1e7,z);b.hurtMerc(mech,1e7);
    assert.equal(mech.hp,mech.max);assert.equal(mech.x,c.x);assert.equal(mech.y,c.y);
    assert.ok(mech.protection>0);assert.equal(z.hp,z.max);
    assert.equal(b.covers(mech,1000).length,0);
  }
  assert.equal(b.packs[0],underfoot);
  b.step();assert.equal(mech.protection,0);
  assert.equal(mech.order,'fire');assert.ok(!underfoot.used,'A stationary mech must leave loot alone');
  assert.ok(Math.abs(underfoot.life-35)<1e-8,'The original expiry timer keeps running');
  assert.equal(mech.gear,0);assert.equal(mech.loot??null,null);
  assert.equal(b.events.filter(e=>e.boss&&e.key==='heavy').length,2);
  assert.ok(z.hp<z.max);
  const before=z.star,kills=z.kills;
  b.hit(mech,1e7,z);b.hit(mech,1e7,z);b.turn(mech);
  assert.equal(z.star,before+1);assert.equal(z.kills,kills+1);
  assert.equal(mech.dead,true);assert.equal(mech.incubate,0);assert.equal(mech.team,'merc');
  assert.equal(b.stats.mechsDestroyed,1);assert.equal(b.pools.length,0);
  assert.equal(b.packs.length,6,'Existing drop survives alongside five mech packs');
  const salvage=b.packs.filter(p=>p.mechPack);
  assert.deepEqual(salvage.map(p=>p.rank),[1,1,1,1,1]);
  assert.ok(salvage.every(p=>p.sourceRank===mech.star));
  assert.ok(salvage.every(p=>p.weapon&&p.ability&&p.ammo));
  assert.ok(salvage.every(p=>!p.inherited));
  assert.equal(b.packs.find(p=>!p.mechPack),underfoot);
  assert.equal(b.events.filter(e=>e.key==='wreck').length,1);
}
{
  // A large wave must finish through all four doors without dropping a
  // single reinforcement, stacking another boss or allocating a huge list.
  const b=ready(40);const {amount,entries}=arrive(b);
  assert.equal(amount,247);assert.ok(b.units.length<=72&&b.units.length>1);
  assert.equal(b.pendingWave.remaining,amount-(b.units.length-1));
  for(const [i,u] of b.units.entries())for(const v of b.units.slice(0,i))
    assert.ok(Math.hypot(u.x-v.x,u.y-v.y)>=bodyGap(u,v)-1e-6);
  for(let i=0;i<50&&b.pendingWave;i++){
    b.units=b.units.filter((u,j)=>u.boss||j>9);b.refresh();
    b.time+=1;b.reinforcements();
    assert.ok(b.units.length<=72);assert.equal(b.wave,40);assert.equal(b.stats.mechs,1);
  }
  assert.equal(b.pendingWave,null);assert.equal(b.stats.backup,0);
  // Congested gates can spill into any clear lane.
  const landings=b.events.filter(e=>e.key==='entry');
  assert.equal(landings.reduce((sum,e)=>sum+e.n,0),amount);
  for(const {pad} of entries)assert.ok(landings.some(e=>e.x===pad.x&&e.y===pad.y));
}
console.log('PASS: 10% endless squad growth, campaign isolation, interrupted calls, unchanged floor loot, 150-tick shield, twin guns, salvage and 247-recruit wave.');
