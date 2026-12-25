// Exercise both endpoints of a kill, including hazards with a separate owner.
const assert=require('node:assert/strict');
const {Battle,Field,STEP}=require('./sim.js');
const point=x=>({x,y:120});
function arena(){
  const b=new Battle(0,false,{},733);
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
function rewards(u,n){
  assert.equal(u.kills,n,'Kill count for '+u.team);
  assert.equal(u.star,n,'Kill rewards for '+u.team);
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
  rewards(z,1);rewards(other,0);assert.equal(m.star,100);
  // Same unit turns only once. Its old merc kill count cannot carry over.
  assert.equal(m.kills,0);assert.equal(b.packs.length,1);
}
{
  const {b,merc,zombie}=arena(),shooter=merc(160),targets=[zombie(210),zombie(245),zombie(270)];
  b.refresh();for(const z of targets){z.hp=1;z.traits={}}
  b.grenades.push({...point(235),radius:100,damage:40,owner:shooter,life:STEP});
  b.hazards();b.hazards();rewards(shooter,3);
  assert.deepEqual(b.pools.map(p=>p.rank),[1,1,1]);
  assert.equal(Object.values(shooter.skills).reduce((n,c)=>n+c,0),3);
  for(const z of targets)b.hit(z,50,shooter);
  rewards(shooter,3);
  b.hurtMerc(shooter,1e7);b.turn(shooter);
  assert.equal(shooter.star,2);assert.equal(shooter.kills,0);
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
    b.classStrike(z,victim);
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
  const {b,merc,zombie}=arena(),z=zombie(140,13),m=merc(170);
  b.refresh();m.hp=1;b.hit(z,1e6,m);
  const rank=z.star;
  for(let i=0;i<78;i++)b.gasStep();
  assert.ok(m.incubate);assert.equal(z.star,rank);assert.ok(z.dead);assert.equal(z.hp,0);
}
console.log('PASS: One star per kill, multi-kills, conversion, indirect damage, trap and grenade ownership, no posthumous rewards.');
