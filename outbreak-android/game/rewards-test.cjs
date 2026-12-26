// Exercise both endpoints of a kill, including hazards with a separate owner.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,trainedHealth,strength,roles,mercOptions}=require('./sim.js');
const point=x=>({x,y:120});
function arena(shared=false){
  const b=new Battle(0,false,{},733,shared);
  b.f=new Field(['############','#..........#','#..........#','#..........#','############']);
  b.units=[];b.refresh();b.started=true;
  const merc=(x,slot=0)=>b.spawn(point(x),slot);
  function zombie(x,slot=0){
    const z=merc(x,slot);
    b.hurtMerc(z,10000);b.turn(z);b.packs.pop();
    z.protection=0;z.cd=0;
    return z;
  }
  return {b,merc,zombie};
}
function rewards(u,kills,stars=kills){
  assert.equal(u.kills,kills,'Kill count for '+u.team);
  assert.equal(u.star,stars,'Kill rewards for '+u.team);
}
const killMessages=b=>b.events.filter(e=>e.key==='promote'&&e.msg.startsWith('KILL')).map(e=>e.msg);
{
  // Shared progression. An assist and a shielded hit give no credit.
  // A 3★ merc finishing a 253★ zombie must now reach 256★.
  const {b,merc,zombie}=arena(true),m=merc(145),helper=merc(185),z=zombie(375);
  b.refresh();b.promote(m,3);b.promoteZombie(z,253);
  while(b.offer)assert.ok(b.chooseEvolution(b.offer.ids[2]));
  const path=b.evolutionPath.slice();assert.equal(path.length,8);
  b.events=[];m.hp-=17;m.cd=.7;
  z.protection=1;b.hit(z,z.max*201,m);rewards(m,0,3);
  z.protection=0;b.hit(z,1,helper);
  // Use a periodic finishing hit to isolate promotion. Direct damage now
  // triggers the veteran's Spiked hide even at the far end of this lane.
  b.hit(z,z.max*201,m,true);b.hit(z,z.max*201,helper);
  rewards(m,1,256);rewards(helper,0);
  assert.deepEqual(killMessages(b),['KILL +253★']);
  assert.equal(m.max,trainedHealth(m.kind,256));
  assert.ok(Math.abs(m.max-m.hp-17)<1e-7,'Existing wounds are preserved');
  assert.equal(m.scale,strength(256));
  assert.ok(Math.abs(m.cd-.7*strength(3)/strength(256))<1e-8);
  assert.equal(Object.values(m.skills).reduce((n,c)=>n+c,0),9);
  assert.ok(Object.keys(m.skills).every(id=>mercOptions(m.kind).includes(id)));
  assert.deepEqual(b.pools.map(p=>p.rank),[1]);
  b.hurtMerc(m,m.max*201);assert.equal(b.packs.at(-1).rank,1);b.turn(m);
  rewards(m,0,256);assert.deepEqual(m.skills,{});
  assert.deepEqual(b.evolutionPath,path);assert.equal(m.evolvedThrough,8);
  assert.equal(b.offer.star,256);assert.equal(b.offer.left,1);
  assert.ok(b.chooseEvolution(b.offer.ids[0]));assert.equal(b.offer,null);
}
{
  const {b,merc,zombie}=arena(),m=merc(240),z=zombie(220,1),other=zombie(380);
  b.refresh();b.promote(m,200);
  b.hit(m,50,other);rewards(other,0);
  m.hp=.01;z.hp-=11;
  b.zombie(z);
  rewards(z,1);rewards(other,0);
  assert.ok(Math.abs((z.max-z.hp)-11)<1e-7,'Kill does not grant the essence heal');
  assert.equal(b.packs[0].rank,1);assert.equal(m.incubate,5);
  b.hit(m,1000,other);b.turn(m);b.hit(m,1,z);
  rewards(z,1);rewards(other,0);assert.equal(m.star,200);
  // Same unit turns only once. Its old merc kill count cannot carry over.
  assert.equal(m.kills,0);assert.equal(b.packs.length,1);
}
{
  const {b,merc,zombie}=arena(),shooter=merc(160),targets=[zombie(210),zombie(245),zombie(270)];
  const levels=[0,5,13];
  b.refresh();
  for(const [i,z] of targets.entries()){b.promoteZombie(z,levels[i]);z.hp=1;z.traits={}}
  b.events=[];
  b.grenades.push({...point(235),radius:100,damage:40,owner:shooter,life:STEP});
  b.hazards();b.hazards();rewards(shooter,3,19);
  assert.deepEqual(killMessages(b),['KILL +1★','KILL +5★','KILL +13★']);
  assert.deepEqual(b.pools.map(p=>p.rank),[1,1,1]);
  assert.equal(Object.values(shooter.skills).reduce((n,c)=>n+c,0),5);
  for(const z of targets)b.hit(z,50,shooter);
  rewards(shooter,3,19);
  b.hurtMerc(shooter,1e7);b.turn(shooter);
  rewards(shooter,0,19);
}
{
  // A rifle ricochet earns the level of the secondary victim independently.
  const {b,merc,zombie}=arena(),m=merc(120),first=zombie(235),next=zombie(280);
  b.promote(m,1);m.skills={ricochet:1};m.cd=0;
  b.promoteZombie(first,3);b.promoteZombie(next,9);
  first.hp=next.hp=.01;b.events=[];b.refresh();b.merc(m);
  assert.equal(b.stats.ricochets,1);rewards(m,2,13);
  assert.deepEqual(killMessages(b),['KILL +3★','KILL +9★']);
}
for(const status of ['alive','turning','dead']){
  // A delayed burn pays the zombie's rank at death, only to a living merc.
  const {b,merc,zombie}=arena(),m=merc(140),z=zombie(235);
  b.refresh();b.promoteZombie(z,2);b.ignite(z,m);b.promoteZombie(z,5);z.hp=.01;
  if(status==='turning')b.hurtMerc(m,1e7);
  if(status==='dead'){m.dead=true;m.hp=0}
  b.events=[];for(let i=0;i<30;i++)b.hazards();
  assert.ok(z.dead);rewards(m,status==='alive'?1:0,status==='alive'?7:0);
  assert.deepEqual(killMessages(b),status==='alive'?['KILL +7★']:[]);
}
{
  const {b,zombie}=arena(),z=zombie(225);
  b.wave=5;const mech=b.spawnMech();mech.protection=0;
  b.refresh();b.promoteZombie(z,40);b.events=[];
  b.hit(z,z.max*201,mech);b.hit(z,z.max*201,mech);rewards(mech,1,45);
  assert.equal(mech.killStars,40);
  assert.deepEqual(killMessages(b),['KILL +40★']);
  assert.equal(b.pools.length,1);assert.equal(b.pools[0].rank,1);
  b.endless=true;
  b.hurtMerc(mech,mech.max*201);
  assert.deepEqual(b.packs.map(p=>p.rank),[9,9,9,9,9]);
}
{
  const {b,merc,zombie}=arena(),z=zombie(160,10),primary=merc(210),a=merc(240),c=merc(275);
  b.refresh();z.traits={arc:1};a.hp=c.hp=1;
  b.specialBite(z,primary);
  rewards(z,2);rewards(primary,0);assert.equal(b.peakRank,2);
  assert.equal(b.turning.length,2);
  assert.equal(Object.values(z.traits).reduce((n,c)=>n+c,0),3);
  assert.equal(Object.values(z.genes).reduce((n,c)=>n+c,0),2);
}
for(const hazard of ['trap','grenade','returned burn','gas','thorns','cinder','smash']){
  const {b,merc,zombie}=arena(),victim=merc(210),z=zombie(184,hazard==='gas'?13:2);
  b.refresh();victim.hp=.1;
  if(hazard==='trap'||hazard==='grenade'){
    z.traits={scrap:1};
    if(hazard==='trap')b.traps.push({...point(210),owner:victim,arm:0,life:5});
    else b.grenades.push({...point(204),owner:victim,damage:44,radius:80,life:2,max:4});
    for(let i=0;i<36;i++)b.hazards();
    assert.equal(b.stats.hacks,1);
  }else if(hazard==='returned burn'){
    b.ignite(victim,z,0,3,1,true);
    for(let i=0;i<30;i++)b.hazards();
  }else if(hazard==='gas'){
    b.cloud(z,74,2.6,false,0,4,true,z);
    for(let i=0;i<30;i++)b.gasStep();
  }else if(hazard==='thorns'){
    z.traits={thorns:1};b.hit(z,1,victim);
  }else if(hazard==='cinder'){
    z.traits={cinder:1};b.ignite(z,victim);
  }else{
    const primary=merc(165);b.refresh();b.classStrike(z,primary);
  }
  assert.equal(victim.incubate,5,hazard);
  rewards(z,1);rewards(victim,0);assert.equal(b.packs.length,1);
}
{
  const {b,merc,zombie}=arena(),z=zombie(140),m=merc(145);
  b.refresh();m.hp=1;
  b.cloud(m,60,1);
  for(let i=0;i<12;i++)b.gasStep();
  rewards(z,0);assert.ok(m.incubate);
  // A pre-conversion burn cannot reward a zombie for killing a teammate.
  b.turn(m);b.refresh();z.hp=1;
  b.hit(z,30,m,true);assert.equal(m.star,0);assert.equal(m.kills,0);
  assert.equal(b.pools[0].rank,1);
}
{
  const {b,merc,zombie}=arena(),z=zombie(140,2),m=merc(170);
  b.refresh();m.hp=1;b.hit(z,1e6,m);
  const rank=z.star;
  for(let i=0;i<78;i++)b.gasStep();
  assert.ok(m.incubate);assert.equal(z.star,rank);assert.ok(z.dead);assert.equal(z.hp,0);
}
console.log('PASS: Full zombie star rewards for mercs, Mechs inherit kill stars, one-star minimum, unchanged zombie rewards, multi-kills, conversion, burns, ricochets and no posthumous rewards.');
