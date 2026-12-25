// Rank scaling must survive promotions, conversions, gear and essence.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mercHealth,hordeHealth,healthFactor,mitigation,stats,playableKinds}=require('./sim.js');
const slots=playableKinds;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,'Expected '+b+', got '+a);
const line='#'+'.'.repeat(15)+'#',wall='#'.repeat(line.length);
const lane=new Field([wall,line,line,line,wall]);
function arena(seed=4154529){
  const b=new Battle(2,false,{},seed);
  b.units=[];b.f=lane;b.next=Infinity;b.started=true;b.refresh();
  return b;
}
function infect(b,z){
  b.hurtMerc(z,101*z.max);b.turn(z);z.protection=0;
  b.packs=[];b.grenades=[];b.refresh(); // Start the fight after all conversion hazards have cleared.
  assert.equal(z.team,'zombie');
}
for(let n=1;n<=10000;n++)close(healthFactor(n),(1+n/10)**2);
for(const kind of slots)close(hordeHealth(kind,0),stats[kind][4]);
for(const slot of slots){
  const b=arena(),m=b.spawn({x:90,y:120},1,0,slot),z=b.spawn({x:690,y:120},1,0,slot);
  const baseM=m.max;
  infect(b,z);const baseZ=z.max;
  for(const hp of [mercHealth,hordeHealth]){
    let prev=hp(m.kind,0);
    for(let n=1;n<=10000;n++){
      const current=hp(m.kind,n);
      assert.ok(current>prev,m.kind+' HP at '+n+' stars');
      if(n>188)close(current/healthFactor(n),prev/healthFactor(n-1));
      prev=current;
    }
  }
  m.hp-=12;z.protection=3;
  for(const rank of [1,2,3,5,6,9,10,50,199,200,201,10000]){
    // Start one star shy of the milestone, then reach it through real pickups.
    const delta=rank-m.star;
    b.promote(m,delta-1);b.promoteZombie(z,delta-1);
    const p={x:m.x,y:m.y,rank:delta,ready:0,life:10};
    b.packs.push(p);b.collectPack(m);
    b.pools.push({...p,used:false,x:z.x,y:z.y});b.zombie(z);
    assert.equal(m.star,rank);assert.equal(z.star,rank);
    close(m.max,mercHealth(m.kind,rank));close(z.max,hordeHealth(z.kind,rank));
    assert.ok(m.max>baseM*(1+rank/10)&&z.max>baseZ*(1+rank/10));
    close(m.hp,m.max-12);close(z.hp,z.max);
    for(const u of [m,z])close(u.scale,1+rank/10);
    // A bite's base damage is independent of the number of class rolls.
    close(b.classBite(z,m,10),10+rank);
  }
  infect(b,m);
  assert.equal(m.star,10000);close(m.scale,1001);close(m.hp,hordeHealth(m.kind,10000));
}
// A full-health veteran survives the opening second of equal-level melee.
// Real attacks, including all class rolls, run on the normal game clock.
for(const star of [100,200])for(const i of slots)for(const j of slots){
  const b=arena(),m=b.spawn({x:380,y:120},1,0,i),z=b.spawn({x:350,y:120},1,0,j);
  b.promote(m,star);b.promote(z,star);infect(b,z);
  m.cd=z.cd=0;
  for(let t=0;t<1/STEP;t++)b.step();
  assert.ok(!z.dead&&!m.incubate&&m.hp>0&&z.hp>0,star+' stars '+m.kind+' vs '+z.kind);
}
// Full-health veterans in open lanes with a five-second rally. The merc can
// shoot first, so a win requires actual survival, not just high bite damage.
for(const i of slots)for(const j of slots){
  const b=arena(),m=b.spawn({x:560,y:120},1,0,i),z=b.spawn({x:250,y:120},1,0,j);
  b.promote(m,3);b.promote(z,200);infect(b,z);m.cd=0;
  assert.equal(z.star,200);assert.equal(m.star,3);
  assert.ok(b.ability('rally',z));
  for(let t=0;t<35/STEP&&!z.dead&&!m.incubate;t++)b.step();
  assert.ok(!z.dead&&z.hp>z.max*.5&&m.incubate,m.kind+' vs '+z.kind);
}
// Burn jumps use the original pulse even when a Heavy Gunner ranks up.
{
  const b=arena(),m=b.spawn({x:100,y:120},0),a=b.spawn({x:250,y:120},1),c=b.spawn({x:290,y:120},1);
  b.promote(m,3);infect(b,a);infect(b,c);b.ignite(a,m);
  const pulse=a.burnDamage;
  assert.ok(pulse>0);
  b.promote(m,197);
  for(let i=0;i<15;i++)b.hazards();
  close(c.burnDamage,pulse);
}
// Only new grenades use ranks earned after the throw. A death grenade
// carries the Heavy Gunner's final payload through conversion to a Brute.
{
  const b=arena(),m=b.spawn({x:100,y:120},0),z=b.spawn({x:250,y:120},1);
  b.promote(m,3);b.promote(z,200);infect(b,z);
  assert.ok(b.throwGrenade(m));const g=b.grenades[0];
  close(g.damage,g.baseDamage*1.3);close(g.radius,g.baseRadius*1.3);
  b.promote(m,197);b.hurtMerc(m,m.max*101);b.turn(m);
  assert.equal(b.grenades.length,2);
  const death=b.grenades[1];
  assert.ok(death.death);close(death.damage,death.baseDamage*21);
  close(death.radius,death.baseRadius*21);close(death.fireScale,21);
  close(g.damage,g.baseDamage*1.3);close(g.fireScale,1.3);
}
// The same ranked attack against the same defender has a fixed slope.
for(const n of [0,1,3,5,6,20,200,1000]){
  const b=arena(),m=b.spawn({x:100,y:120},1),z=b.spawn({x:205,y:120},1);
  b.promote(m,n);b.promote(z,200);infect(b,z);m.cd=0;
  b.combatRoll=()=>.5;b.merc(m);
  close(z.max-z.hp,stats.scout[1]*(1+n/10)*(1-mitigation(z)));
}
console.log('PASS: HP compensates for damage and rate, 18 close veteran fights, nine recruit matchups, fire and grenades.');
