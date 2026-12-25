// Regression fixtures for movement, line of sight and wave progression.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,stats,playableKinds,campaignGoals}=require('./sim.js');

function corner(){
  const b=new Battle();
  b.f=new Field(['##########','#........#','#........#','#...#....#',
    '#........#','#........#','##########']);
  b.units=[];b.refresh();b.started=true;
  return b;
}
function convert(b,x,y){
  const z=b.spawn({x,y},0);
  b.hurtMerc(z,1e6);b.turn(z);z.protection=z.cd=0;b.packs=[];b.refresh();
  return z;
}

// A closer opponent on the far side of a wall must not hide a real threat.
{
  const b=corner(),hidden=b.spawn({x:204.2,y:133.9},0),open=b.spawn({x:148.9,y:156.2},0);
  const z=convert(b,181.9,156.2);
  assert.ok(!b.f.visible(z,hidden)&&b.f.visible(z,open));
  b.zombie(z);
  assert.ok(open.hp<open.max&&hidden.hp===hidden.max);
}
{
  const b=corner(),scout=b.spawn({x:181.5,y:168},0,0,'scout');
  const hidden=convert(b,250.5,168),open=convert(b,101,168);
  assert.ok(!b.f.visible(scout,hidden)&&b.f.visible(scout,open));
  scout.build=0;b.merc(scout);
  assert.equal(scout.order,'retreat');
  assert.equal(b.traps.length,1);assert.ok(b.traps[0].frost);
}

// A wall can make a pack safe. A shot aimed before stepping behind cover
// must be rechecked from the new position.
{
  const b=corner(),m=b.spawn({x:96,y:120},0),z=convert(b,250.5,168);
  const p={x:181.5,y:168,ready:0,life:20,rank:1};
  assert.ok(b.f.visible(m,p,10)&&!b.f.visible(z,p));
  b.packs=[p];b.assign();assert.equal(m.loot,p);
}
{
  const b=corner(),m=b.spawn({x:165,y:149},0,0,'medic'),z=convert(b,300,120);
  const p={x:160,y:210,ready:0,life:20,rank:1};
  assert.ok(b.f.visible(m,z));
  b.packs=[p];b.assign();m.cd=0;b.merc(m);
  assert.equal(m.order,'salvage');assert.ok(!b.f.visible(m,z));assert.equal(z.hp,z.max);
}
{
  const b=corner(),m=b.spawn({x:90,y:120},0);
  convert(b,390,120);
  b.packs=[{x:190,y:120,life:10,ready:0,rank:3}];
  m.slow=1;m.chill=2;m.wither=.08;
  b.assign();b.merc(m);
  assert.equal(m.order,'salvage');
  assert.ok(Math.abs((m.x-90)/STEP-stats[m.kind][3]*1.25*.55*.42*.92)<1e-7);
}

// Specialist and elite leaders must arrive through real doors under the
// same protection rules, without changing the announced squad size.
for(const wave of [1,2,5,10,15]){
  const b=new Battle(6);
  b.units=[];b.refresh();b.wave=wave-1;b.time=b.next;b.reinforcements();
  const {arrival,amount}=b.call;b.time=arrival;b.reinforcements();
  const squad=b.mercs.filter(m=>!m.boss);
  assert.equal(squad.length,amount);
  assert.deepEqual(new Set(squad.map(m=>m.kind)),new Set(playableKinds));
  assert.equal(b.mercs.length-squad.length,Number(wave%5===0));
  assert.equal(b.events.filter(e=>e.key==='entry').length,4);
  assert.ok(squad.every(m=>m.protection===3));
  const leader=squad[0];
  if(wave===1)assert.equal(leader.star,0);
  else assert.ok(leader.star>=(wave%5===0?5:2));
  assert.equal(b.events.find(e=>e.key==='wave').elite,wave%5===0);
}
assert.deepEqual(campaignGoals(0),{seconds:55,losses:6});
assert.deepEqual(campaignGoals(5),{seconds:80,losses:16});
console.log('PASS: corner target selection, moved shots, safe gear, debuffs, campaign goals and elite waves.');
