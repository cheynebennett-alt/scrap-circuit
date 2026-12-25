// Run the full battle loop, including cooldowns, shield and pursuit AI.
const assert=require('node:assert/strict');
const {Battle,Field}=require('./sim.js');
function corridor(){
  const b=new Battle(6,true,{},120);
  const wall='#'.repeat(63),lane='#'+'.'.repeat(61)+'#';
  b.f=new Field([wall,lane,lane,lane,wall]);
  const c=b.mechPoint();
  b.units=[];b.started=true;b.next=Infinity;b.wave=5;
  const z=b.spawn({x:c.x+1240,y:c.y},0);
  b.hurtMerc(z,1e5);b.turn(z);z.protection=0;
  b.packs=[];b.refresh();
  function pack(dx,dy=0,props={}){
    const p=b.rollPack({x:c.x+dx,y:c.y+dy,ready:0,life:44,weapon:'rail',ability:'pulse',ammo:'penetration',...props});
    b.packs.push(p);return p;
  }
  const step=n=>{for(let j=0;j<n;j++){b.step();b.events.length=0}};
  return {b,z,c,pack,step};
}
{
  const {b,z,c,pack,step}=corridor();
  const wreck=pack(40,0,{mechPack:true}),relay=pack(40,0,{mechPack:true,carrierId:999});
  const side=pack(48,24),far=pack(-100),delayed=pack(28,0,{ready:9});
  const first=pack(47),second=pack(47,0,{weapon:'laser',ability:'repair',ammo:'ricochet'});
  const third=pack(91,0,{ready:8});
  const before=structuredClone(b.packs),boss=b.spawnMech();b.refresh();b.assign();
  assert.deepEqual(b.packs,before);assert.equal(boss.loot,null);
  step(149);assert.equal(boss.star,5);assert.equal(boss.x,c.x);assert.equal(boss.gear,0);
  step(23);assert.equal(boss.protection,0);assert.equal(boss.order,'pursue');
  assert.equal(boss.x,c.x+23);assert.equal(boss.gear,0,'Outside the pickup radius');
  step(1);assert.ok(first.used);assert.ok(!second.used);assert.equal(boss.star,6);
  step(1);assert.ok(second.used);assert.equal(boss.star,7);assert.equal(boss.gear,2);
  step(65);assert.ok(b.time<8);assert.ok(!third.used);
  step(1);assert.equal(b.time,8);assert.ok(third.used);assert.equal(boss.star,8);
  assert.equal(boss.max,440*1.8);assert.equal(boss.hp,boss.max);
  assert.deepEqual(boss.weapons,{rail:2,laser:1});
  assert.deepEqual(boss.abilities,{pulse:2,repair:1});
  assert.deepEqual(boss.ammo,{penetration:2,ricochet:1});
  step(35);assert.ok(b.time>9);
  assert.deepEqual(b.packs,[wreck,relay,side,far,delayed]);
  assert.equal(b.stats.packsConsumed,3);assert.equal(b.recovered,0);
  assert.equal(boss.gear,3);assert.equal(boss.star,8);
  b.hit(boss,1e8,z);
  const drops=b.packs.filter(p=>p.sourceId===boss.id);
  assert.equal(drops.length,5);
  for(const p of drops){
    assert.equal(p.rank,1);assert.equal(p.sourceRank,8);
    assert.deepEqual(p.inherited.weapons,{rail:.4,laser:.2});
    assert.equal(p.inherited.shares.rail.power,.25);
    assert.equal(p.inherited.shares.repair.power,.2);
  }
}
{
  // A pack under the landing tile must wait for actual movement.
  const {b,c,z,pack,step}=corridor();
  const drop=pack(0),boss=b.spawnMech();
  b.refresh();step(149);assert.ok(!drop.used);
  z.x=c.x+170;step(1);
  assert.equal(boss.order,'fire');assert.ok(!drop.used);
  z.x=c.x+800;
  const walk=b.walk;b.walk=()=>{};step(1);b.walk=walk;
  assert.ok(!drop.used,'A blocked move is not a pickup');
  step(1);assert.ok(drop.used);assert.equal(boss.star,6);
}
{
  const {b,c,pack}=corridor(),boss=b.spawnMech();boss.protection=0;b.refresh();
  const item=pack(20);
  const visible=b.f.visible;b.f.visible=()=>false;b.mechAttack(boss);b.f.visible=visible;
  assert.ok(!item.used,'Cannot collect through cover');
  const turning=b.spawn({x:c.x+20,y:c.y+50},0);b.hurtMerc(turning,1e6);
  b.mechAttack(boss);assert.ok(!item.used,'Respect nearby turning bodies');
  b.turn(turning);b.refresh();b.mechAttack(boss);
  assert.ok(item.used);assert.equal(boss.gear,1);
}
console.log('PASS: actual movement, normal pickup range, timers, cover, conversion danger, one pack per step, exclusive wreckage and gear split.');
