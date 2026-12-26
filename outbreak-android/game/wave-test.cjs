// Unplaced reinforcements transfer their stars exactly once, to this wave only.
const assert=require('node:assert/strict');
const {Battle,bodyGap,evolutionCount,trainedHealth,veteranFire}=require('./sim.js');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function arena(wave,wide=false,seed=321){
  const b=new Battle(6,wide,{},seed,true);
  b.units=[];b.refresh();b.wave=wave-1;
  return b;
}
function start(b){
  b.time=b.next;b.reinforcements();
  assert.ok(b.call);return b.call;
}
function arrive(b){
  const before=b.uid;
  b.time=b.call.arrival;b.reinforcements();
  assert.ok(!b.call);
  return b.units.filter(u=>!u.boss&&u.id>before);
}
function check(b,group,amount){
  // Compare to the actual original roster, including class ranks, elite
  // leadership and the every-third-recruit veteran bonus.
  const model=arena(b.wave),base=[];
  for(let i=0;i<amount;i++)base.push(model.spawn({x:0,y:0},i,b.wave).star);
  const n=group.length;
  assert.ok(n>0&&n<=amount);
  const stars=base.slice(n).reduce((a,v)=>a+Math.max(1,v),0);
  const summary={requested:amount,arrived:n,folded:amount-n,stars};
  assert.deepEqual(b.lastWave,summary);
  const event=b.events.filter(e=>e.key==='wave').at(-1);
  assert.deepEqual([event.n,event.folded,event.stars],[n,amount-n,stars]);
  assert.equal(group.reduce((a,v)=>a+v.waveBonus,0),stars);
  assert.ok(!('pendingWave' in b));assert.ok(b.units.length<=72);
  for(const [i,m] of group.entries()){
    assert.equal(m.waveBonus,Math.floor(stars/n)+Number(i<stars%n));
    assert.equal(m.star,base[i]+m.waveBonus);
    assert.equal(m.scale,1+m.star/10);
    assert.equal(m.max,trainedHealth(m.kind,m.star));
    assert.equal(m.firePower,veteranFire(m.kind,m.star));
    assert.equal(m.hp,m.max);assert.equal(m.upgrades.length,evolutionCount(m.star));
    assert.ok(m.protection===3&&m.entry.at===b.time&&m.entry.delay<2.72);
    assert.ok(b.f.clear(m.x,m.y)&&b.f.visible(m.entry,m,10));
    for(const v of b.units)if(v!==m)assert.ok(dist(v,m)>=bodyGap(v,m)-1e-6);
  }
}
for(const wide of [false,true])for(const wave of [1,2,5,25,30,31,40,56,67]){
  const b=arena(wave,wide);
  const call=start(b),squad=arrive(b);
  assert.equal(call.amount,Math.round(6*1.1**(wave-1)));
  check(b,squad,call.amount);
  if(wave>=30)assert.ok(b.lastWave.folded>0);
  if(wave%5===0){
    const bosses=b.units.filter(u=>u.boss);
    assert.equal(bosses.length,1);assert.equal(bosses[0].star,wave);
    assert.equal(bosses[0].waveBonus,undefined);
  }
  // Clearing every position must not let old troops trickle in.
  b.units=[];b.refresh();const uid=b.uid;
  for(let i=0;i<8;i++){b.time+=1;b.reinforcements()}
  assert.equal(b.units.length,0);assert.equal(b.uid,uid);assert.equal(b.wave,wave);
}
// One real opening per entrance. In wave 1 the omitted unranked recruits
// give a star each. On later waves the omitted veteran ranks come through.
for(const wave of [1,2,3,4,39]){
  const b=arena(wave);
  b.entrySlot=pad=>b.units.some(u=>dist(u,pad)<30)?null:pad;
  const call=start(b),squad=arrive(b);
  assert.equal(squad.length,4);check(b,squad,call.amount);
}
// A real Medic calls a large team into a nearly full arena. Fractional
// credit, existing defenders and the wave 5 Mech stay separate.
{
  const b=arena(5);
  for(const p of b.f.floor){
    if(b.units.length>=69)break;
    if(dist(p,b.mechPoint())<60||b.f.exits.some(e=>dist(p,e)<32))continue;
    b.spawn(p,1,0,b.units.length?'scout':'medic');
  }
  b.refresh();const medic=b.units[0];
  b.promote(medic,3);medic.skills={command:1};medic.backupCredit=.3;
  const old=b.units.map(m=>m.star);
  const call=start(b);
  assert.equal(call.bonus,2);assert.equal(call.amount,11);assert.equal(call.caller,medic);
  const squad=arrive(b);
  assert.equal(squad.length,1);assert.equal(b.units.length,71);assert.equal(b.golemReserve(),1);
  assert.deepEqual(b.units.slice(0,69).map(m=>m.star),old);
  assert.equal(b.stats.backup,2);assert.ok(Math.abs(medic.backupCredit-.9)<1e-7);
  check(b,squad,call.amount);
  b.time=b.next;b.reinforcements();
  assert.ok(!b.call&&b.next>b.time);
}
// If every door becomes blocked during the call, do not pay the Medic,
// spawn a premature Mech, consume packs or award stars to earlier units.
{
  const b=arena(5),m=b.spawn(b.f.floor[0],1,0,'medic');
  b.promote(m,3);m.skills={command:1};m.backupCredit=.2;b.refresh();
  const drop={...b.f.floor[7],life:Infinity,rank:1,ready:0};
  b.packs=[drop];
  start(b);b.entrySlot=()=>null;
  assert.equal(arrive(b).length,0);assert.equal(b.wave,4);
  assert.equal(m.backupCredit,.2);assert.equal(m.star,3);assert.equal(b.stats.backup,0);
  assert.equal(b.stats.mechs,0);assert.ok(!drop.used&&b.next>b.time);
  delete b.entrySlot;
  const call=start(b);check(b,arrive(b),call.amount);
  assert.equal(b.wave,5);assert.equal(b.stats.mechs,1);assert.ok(drop.used);
}
// No materialised queue or per-omitted-recruit loops, even on huge waves.
for(const wave of [200,300,600]){
  const b=arena(wave),call=start(b),squad=arrive(b);
  assert.ok(call.amount>1e8&&squad.length>0&&squad.length<=71);
  assert.ok(Number.isSafeInteger(b.lastWave.stars));
  assert.ok(squad.every(m=>Number.isSafeInteger(m.star)&&Number.isFinite(m.hp)&&Number.isFinite(m.firePower)));
  assert.equal(squad.reduce((a,m)=>a+m.waveBonus,0),b.lastWave.stars);
}
console.log('PASS: single reinforcement group, equal whole-star bonuses through wave 600, Medic credit, blocked gates and reserved Mech slots.');
