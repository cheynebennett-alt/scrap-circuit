// Run with node game/mech-test.cjs. Simulate actual radio countdowns, then
// use the same fixed clock as play for shield, destruction and drop timing.
const assert=require('node:assert/strict');
const {Battle,STEP}=require('./sim.js');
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
  // Intercepting an incoming order must not summon a mech or vacuum gear.
  const b=ready(5);const m=b.spawn(b.f.floor[0],0);b.refresh();
  b.time=b.next;b.reinforcements();b.hurtMerc(m,1e6);
  b.time=b.call.arrival;b.reinforcements();
  assert.equal(b.wave,4);assert.equal(b.jams,1);assert.equal(b.packs.length,1);
  assert.equal(b.stats.mechs,0);assert.equal(b.stats.packsConsumed,0);
  b.refresh();arrive(b);assert.equal(b.wave,5);assert.equal(b.stats.packsConsumed,1);
}
for(const wide of [false,true]){
  const b=ready(5,wide);
  const c=b.mechPoint(),ally=b.spawn(b.f.floor[0],1);
  const pack=(i,rank,ready=0)=>({...b.f.floor[i],ready,rank,life:40});
  b.packs=[pack(0,4),pack(51,2,999),{...pack(8,7),used:true},{...pack(10,8),life:0}];
  ally.loot=b.packs[0];const essence=pack(22,3);b.pools=[essence];b.refresh();
  arrive(b);
  const mech=b.mercs.find(u=>u.boss);
  assert.equal(b.stats.packsConsumed,2);assert.equal(mech.gear,2);
  assert.equal(mech.star,7);assert.ok(Math.abs(mech.max-440*1.7)<1e-8);assert.equal(ally.loot,null);
  assert.equal(b.packs.length,0);assert.deepEqual(b.pools,[essence]);
  const e=b.events.find(e=>e.key==='mech');
  assert.equal(e.rank,2);assert.deepEqual(e.packs.map(p=>p.rank),[1,1]);
  const z=b.spawn({x:c.x+64,y:c.y},0);
  b.hurtMerc(z,1e6);b.turn(z);z.protection=0;
  b.units=[mech,z];b.refresh();b.pools=[];b.gas=[];b.started=true;b.next=Infinity;
  b.packs=[pack(5,1)];b.events=[];
  for(let i=0;i<149;i++){
    b.step();b.hit(mech,1e7,z);b.hurtMerc(mech,1e7);
    assert.equal(mech.hp,mech.max);assert.equal(mech.x,c.x);assert.equal(mech.y,c.y);
    assert.ok(mech.protection>0);assert.equal(z.hp,z.max);
    assert.equal(b.covers(mech,1000).length,0);
  }
  assert.equal(b.packs.length,1,'Absorption only happens on arrival');
  b.step();assert.equal(mech.protection,0);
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
  assert.ok(salvage.every(p=>p.weapon&&p.ability));
  assert.equal(salvage.reduce((sum,p)=>sum+p.inherited.gear,0),2);
  assert.equal(b.packs.find(p=>!p.mechPack).rank,1);
  assert.equal(b.events.filter(e=>e.key==='wreck').length,1);
}
{
  // A large wave must finish through all four doors without dropping a
  // single reinforcement, stacking another boss or allocating a huge list.
  const b=ready(40);const {amount,entries}=arrive(b);
  assert.equal(amount,247);assert.equal(b.units.length,72);
  assert.equal(b.pendingWave.remaining,amount-71);
  for(let i=0;i<50&&b.pendingWave;i++){
    b.units=b.units.filter((u,j)=>u.boss||j>9);b.refresh();
    b.time+=1;b.reinforcements();
    assert.ok(b.units.length<=72);assert.equal(b.wave,40);assert.equal(b.stats.mechs,1);
  }
  assert.equal(b.pendingWave,null);assert.equal(b.stats.backup,0);
  for(const {pad,amount:n} of entries)
    assert.equal(b.events.filter(e=>e.key==='entry'&&e.x===pad.x&&e.y===pad.y).reduce((s,e)=>s+e.n,0),n);
}
console.log('PASS: 10% endless squad growth, campaign isolation, interrupted calls, centre drops, pack absorption, 150-tick shield, twin guns, salvage and 247-recruit wave.');
