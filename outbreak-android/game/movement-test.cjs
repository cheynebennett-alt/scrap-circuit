// Compare displacement during actual simulation steps on an open runway.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,stats,playableKinds}=require('./sim.js');
const speeds=Object.fromEntries(playableKinds.map(k=>[k,stats[k][3]]));
const point=x=>({x,y:120});
const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-7,
  label+' expected '+expected+', got '+actual);
function arena(kind,pace=0,star=0){
  const b=new Battle(0,false,{pace},1001);
  const wall='#'.repeat(40),lane='#'+'.'.repeat(38)+'#';
  b.f=new Field([wall,lane,lane,lane,wall]);
  b.units=[];b.started=true;
  const z=b.spawn(point(744),0,0,kind),m=b.spawn(point(1704),0,0,kind);
  assert.equal(m.kind,kind);assert.equal(z.kind,kind);
  b.evolution=()=>.99; // Long jump keeps Adrenaline out of the speed measurement.
  b.promote(z,star);
  // Prepare the same zombie rank even at the 99% armour cap.
  b.hurtMerc(z,101*z.max);b.turn(z);b.refresh();b.packs=[];b.grenades=[];z.summonCD=99;
  assert.equal(z.team,'zombie');
  assert.equal(z.star,star);
  assert.equal(z.protection,3);
  return {b,m,z};
}
function travel(b,u){
  const {x,y}=u;
  for(let i=0;i<Math.round(1/STEP);i++)b.step();
  close(u.y,y,'Straight path');
  return u.x-x;
}

assert.deepEqual(playableKinds,['heavy','scout','medic','cqc','commander']);
assert.ok(speeds.scout>speeds.medic&&speeds.medic>speeds.heavy);
for(const [kind,base] of Object.entries(speeds)){
  const {b,m,z}=arena(kind);
  const speed=kind==='commander'?14:kind==='scout'?96:base*.75;
  close(travel(b,z),speed,kind+' after conversion');
  assert.ok(z.protection>0);
  z.protection=0;m.advance=7;
  const start=m.x;
  close(travel(b,z),speed,kind+' hunting');
  close(start-m.x,base,kind+' merc pursuit');
  assert.equal(m.order,'pursue');
  b.stance='feed';b.pools.push({...point(240),life:10,rank:1,ready:0});
  close(travel(b,z),-speed,kind+' seeking essence');
  b.stance='hunt';b.pools=[];
  close(travel(b,z),speed,kind+' returning to the hunt');
  z.x=108;m.x=1730;m.advance=0;
  assert.ok(b.ability('frenzy'));
  close(travel(b,z),speed*1.6,kind+' Frenzy boost');
  assert.ok(b.frenzy>2.9&&b.frenzy<3.1);
  for(let n=0;n<90;n++)b.step();
  assert.ok(b.frenzy<1e-8);
  close(travel(b,z),speed,kind+' normal movement after Frenzy');

  // Use the maximum lab upgrade and combine every former horde speed boost.
  const {b:boosted,z:veteran,m:target}=arena(kind,4,100);
  boosted.converted=7;boosted.mutate('rush');
  assert.ok(boosted.ability('frenzy'));
  if(kind==='cqc')veteran.classCD=99; // Isolate foot speed from the long-range pull.
  veteran.frenzy=2.25;veteran.springCD=99; // Test foot speed separately from airborne travel.
  const protectedSpeed=travel(boosted,veteran);
  veteran.protection=0;
  const activeSpeed=travel(boosted,veteran);
  close(activeSpeed,protectedSpeed,kind+' boosts before and after protection');
  assert.ok(activeSpeed>=speed*1.6-1e-7,kind+' receives Frenzy movement');

  // All forms gain attack speed too. Keep the same rank and all other boosts.
  const biteInterval=()=>{
    boosted.combatRoll=()=>.5;
    target.x=veteran.x+20;target.hp=target.max=10000;
    veteran.cd=0;boosted.zombie(veteran);
    assert.ok(veteran.cd>0 && target.hp<target.max);
    return veteran.cd;
  };
  const fast=biteInterval();
  boosted.frenzy=0;
  const normal=biteInterval();
  close(fast,normal/1.6,kind+' Frenzy attack rate');

  const trapped=arena(kind);
  trapped.z.protection=0;
  trapped.b.traps.push({...point(trapped.z.x),life:10,rank:1,arm:0,owner:trapped.m,frost:true,r:62,damage:9});
  trapped.b.step();
  assert.ok(trapped.z.slow>0);
  const slowed=travel(trapped.b,trapped.z);
  assert.ok(slowed>0 && slowed<speed,kind+' still slows when snared');
}

// Crowd separation shares the movement budget, even while snared.
for(const snared of [false,true]){
  const {b,z}=arena('heavy');
  const behind=b.spawn(point(z.x-10),0);
  b.hurtMerc(behind,1e6);b.turn(behind);b.refresh();b.packs=[];b.grenades=[];
  if(snared)z.slow=2;
  const limit=.75*speeds.heavy*STEP*(snared ? .32 : 1);
  for(let i=0;i<30;i++){
    const {x,y}=z;
    b.step();
    assert.ok(Math.hypot(z.x-x,z.y-y)<=limit+1e-8,'Crowding must respect walking speed');
  }
}

// Test the Leaper's close-range movement separately from its ordinary pace.
{
  const {b,z,m}=arena('scout');
  z.protection=0;m.x=z.x+200;m.cd=2;z.springCD=1;
  const start=z.x;
  b.step();
  assert.ok(z.sprinting>0 && z.x-start>96*STEP,'Leaper can sprint');
  m.x=z.x+100;z.springCD=0;
  const before=z.x;
  b.step();
  assert.ok(b.stats.pounces===1 && z.x-before>50,'Leaper can pounce');
}
console.log('PASS: Brutes, Witches and Abominations move at 75% of their merc speed. Consumer moves at 14 units/s. Leaper, snares, boosts, protection, feeding and Frenzy verified.');
