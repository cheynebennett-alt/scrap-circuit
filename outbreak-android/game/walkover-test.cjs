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
    const p=b.rollPack({x:c.x+dx,y:c.y+dy,ready:0,life:Infinity,weapon:'rail',ability:'pulse',ammo:'penetration',...props});
    b.packs.push(p);return p;
  }
  const step=n=>{for(let j=0;j<n;j++){b.step();b.events.length=0}};
  return {b,z,c,pack,step};
}
{
  const {b,z,c,pack,step}=corridor();
  const boss=b.spawnMech();
  // Other bosses can leave fresh gold after the landing sweep. The
  // existing Mech cannot claim these by walking over them.
  const wreck=pack(40,0,{mechPack:true}),relay=pack(40,0,{mechPack:true,sourceId:999});
  assert.equal(boss.loot,null);
  // New ordinary drops after the automatic sweep still need to be reached.
  const side=pack(48,24,{ready:12}),far=pack(-300),delayed=pack(28,0,{ready:9});
  const first=pack(47),second=pack(47,0,{weapon:'laser',ability:'repair',ammo:'ricochet'});
  const third=pack(91,0,{ready:8});
  b.refresh();b.assign();
  step(149);assert.equal(boss.star,5);assert.equal(boss.x,c.x);assert.equal(boss.gear,0);
  step(23);assert.equal(boss.protection,0);assert.equal(boss.order,'salvage');assert.equal(boss.loot,first);
  assert.equal(boss.x,c.x+23);assert.equal(boss.gear,0,'Outside the pickup radius');
  step(1);assert.ok(first.used);assert.ok(!second.used);assert.equal(boss.star,6);
  step(1);assert.ok(second.used);assert.equal(boss.star,7);assert.equal(boss.packsTaken,2);assert.equal(boss.gear,0);
  step(65);assert.ok(b.time<8);assert.ok(!third.used);
  step(1);assert.equal(b.time,8);assert.ok(third.used);assert.equal(boss.star,8);
  assert.equal(boss.max,440*1.8);assert.equal(boss.hp,boss.max);
  assert.deepEqual([boss.weapons,boss.abilities,boss.ammo],[{},{},{}]);
  step(35);assert.ok(b.time>9);
  assert.deepEqual(b.packs,[wreck,relay,side,far,delayed]);
  assert.equal(b.stats.packsConsumed,3);assert.equal(b.recovered,0);
  assert.equal(boss.packsTaken,3);assert.equal(boss.gear,0);assert.equal(boss.star,8);
  b.hit(boss,1e8,z);
  const drops=b.packs.filter(p=>p.sourceId===boss.id);
  assert.equal(drops.length,5);
  assert.deepEqual(drops.map(p=>p.rank),[2,2,2,1,1]);
  assert.equal(drops.reduce((sum,p)=>sum+p.rank,0),boss.star);
  for(const p of drops){
    assert.equal(p.life,Infinity);assert.equal(p.sourceRank,8);
    assert.ok(!p.inherited&&p.weapon&&p.ability&&p.ammo);
  }
}
{
  // A pack dropped on the landing tile after arrival waits until the Mech has
  // finished booting and has no target in sight, even if a shot is cooling.
  const {b,c,z,pack,step}=corridor();
  const boss=b.spawnMech(),drop=pack(0);
  b.refresh();step(149);assert.ok(!drop.used);
  z.x=c.x+170;step(1);
  assert.equal(boss.order,'fire');assert.ok(!drop.used);
  step(1);assert.equal(boss.order,'fire');assert.ok(!drop.used);
  z.x=c.x+800;
  step(1);assert.ok(drop.used);assert.equal(boss.star,6);
  assert.equal(boss.order,'salvage');assert.equal(boss.x,c.x);
}
{
  const {b,c,pack}=corridor(),boss=b.spawnMech();boss.protection=0;b.refresh();
  const item=pack(20);
  const visible=b.f.visible;b.f.visible=()=>false;b.mechAttack(boss);b.f.visible=visible;
  assert.ok(!item.used,'Cannot collect through cover');
  const turning=b.spawn({x:c.x+20,y:c.y+50},0);b.hurtMerc(turning,1e6);
  b.mechAttack(boss);assert.ok(!item.used,'Respect nearby turning bodies');
  b.turn(turning);b.refresh();b.mechAttack(boss);
  assert.ok(item.used);assert.equal(boss.packsTaken,1);assert.equal(boss.gear,0);
}
{
  // A pack behind the mech wins over a distant zombie. An enemy entering
  // cannon range interrupts salvage immediately, even during reload.
  const {b,c,z,pack,step}=corridor();
  const boss=b.spawnMech(),far=pack(-190),near=pack(-80);
  boss.protection=0;b.refresh();step(12);
  assert.equal(boss.order,'salvage');assert.equal(boss.loot,near);
  assert.equal(boss.x,c.x-12);
  z.x=boss.x+240;boss.cd=.6;
  b.mechAttack(boss);assert.equal(boss.order,'fire');assert.equal(boss.loot,null);
  assert.equal(boss.x,c.x-12);assert.ok(!near.used);
  const hp=z.hp;boss.cd=0;b.mechAttack(boss);assert.ok(z.hp<hp);
  z.x=c.x+900;
  step(45);assert.ok(near.used);assert.equal(boss.packsTaken,1);assert.equal(boss.gear,0);assert.ok(!far.used);
  step(1);assert.equal(boss.loot,far);
  // A regular Merc gets there first. The Mech must discard the stale goal.
  const ally=b.spawn(far,1);b.collectPack(ally,far);
  assert.equal(far.life,Infinity);assert.ok(far.used);assert.equal(ally.star,1);
  step(1);
  assert.equal(boss.loot,null);assert.equal(boss.order,'pursue');assert.ok(!b.packs.includes(far));
}
{
  // No living target is required. Never pursue gas, locked wrecks,
  // stale or delayed items, existing merc assignments or distant drops.
  const {b,c,z,pack}=corridor();
  const boss=b.spawnMech();boss.protection=0;
  const ally=b.spawn({x:c.x-110,y:c.y},0);
  b.units=[boss,ally];b.refresh();
  const claimed=pack(-78);ally.loot=claimed;claimed.collector=ally.id;
  const delayed=pack(49,0,{ready:8}),outside=pack(241);
  pack(-25,0,{used:true});pack(-32,0,{life:0});pack(-36,0,{mechPack:true});
  const gas=pack(-45);b.cloud(gas,12,2);
  b.mechAttack(boss);
  assert.equal(boss.order,'guard');assert.equal(boss.x,c.x);assert.equal(boss.loot,null);
  assert.equal(ally.loot,claimed);assert.equal(boss.gear,0);
  b.time=8;b.mechAttack(boss);assert.equal(boss.loot,delayed);
  for(let n=0;n<25;n++)b.mechAttack(boss);
  assert.ok(delayed.used);assert.equal(boss.packsTaken,1);assert.equal(boss.gear,0);
  assert.ok(!gas.used&&!outside.used&&!claimed.used);
  // A pack guarded by an enemy outside the mech's own firing radius
  // is unsafe. Resume normal pursuit instead.
  b.units.push(z);z.x=c.x+295;b.refresh();
  b.mechAttack(boss);assert.equal(boss.order,'pursue');assert.equal(boss.loot,null);
}
{
  // Both are within range. A merc farther from the pack must not prevent
  // the mech from targeting it, even if the merc was assigned first.
  const {b,c,pack}=corridor(),boss=b.spawnMech(),p=pack(30);boss.protection=0;
  const m=b.spawn({x:c.x+125,y:c.y},0);b.refresh();b.assign();
  assert.equal(m.loot,p);
  b.mechAttack(boss);assert.equal(boss.order,'salvage');assert.equal(boss.loot,p);
  for(let n=0;n<6;n++)b.mechAttack(boss);
  assert.ok(p.used);assert.equal(boss.packsTaken,1);assert.equal(boss.gear,0);
  b.collectPack(m);assert.equal(m.gear,0);
}
{
  // A distant ally can receive a map-wide reservation in assign().
  // The nearby mech must still seek the pack and get there first.
  const {b,c,pack,step}=corridor(),boss=b.spawnMech(),p=pack(-65);boss.protection=0;
  const m=b.spawn({x:c.x+620,y:c.y},0);b.refresh();b.assign();
  assert.equal(m.loot,p);step(1);
  assert.equal(boss.order,'salvage');assert.equal(boss.loot,p);
  step(44);assert.ok(p.used);assert.equal(boss.packsTaken,1);assert.equal(boss.gear,0);assert.equal(m.gear,0);
}
for(const route of ['door','short','long','sealed']){
  const {b,z}=corridor();
  const rows=Array.from({length:9},(_,i)=>i===0||i===8?'#############':'#...........#');
  for(let i=1;i<8;i++){
    if(route==='long'&&i===1||route==='short'&&i!==4)continue;
    rows[i]=route==='door'&&i===4?'#......D....#':'#......#....#';
  }
  b.f=new Field(rows);
  const c=b.mechPoint(),boss=b.spawnMech();boss.protection=0;
  const target=b.rollPack({x:c.x+96,y:c.y,life:Infinity,ready:0});
  b.packs=[target];
  if(route==='door')Object.assign(z,{x:c.x+200,y:c.y});
  else b.units=[boss];
  b.refresh();b.mechAttack(boss);
  if(route==='long'||route==='sealed'){
    assert.equal(boss.order,'guard');assert.equal(boss.loot,null);
    assert.equal(boss.x,c.x);assert.ok(!target.used);
  }else{
    assert.equal(boss.order,'salvage');assert.equal(boss.loot,target);
    for(let n=0;n<240&&!target.used&&boss.order!=='fire';n++)b.mechAttack(boss);
    if(route==='door'){
      assert.equal(b.breaches,1);assert.equal(boss.order,'fire');
      assert.ok(!target.used);assert.ok(z.hp<z.max);
    }else{
      assert.ok(target.used);assert.equal(boss.packsTaken,1);assert.equal(boss.gear,0);
      assert.ok(b.f.visible(boss,target),'Cannot pick up through a wall');
    }
  }
}
console.log('PASS: active mech salvage, cannon priority, pursuit, door and wall routes, timers, safety, reservations and one-star pickups.');
