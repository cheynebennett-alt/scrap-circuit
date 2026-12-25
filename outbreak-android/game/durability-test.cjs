// Exercise real promotions, conversions, pickups and damage paths.
const assert=require('node:assert/strict');
const {Battle,Field,mercHealth,hordeHealth,healthFactor,rankResistance,mitigation,stats,playableKinds}=require('./sim.js');
const close=(actual,expected,label)=>assert.ok(Math.abs(actual-expected)<1e-8,
  label+' expected '+expected+', got '+actual);
const at=x=>({x,y:120});
function arena(upgrades={}){
  const b=new Battle(0,false,upgrades);
  b.f=new Field(['############','#..........#','#..........#','#..........#','############']);
  b.units=[];b.refresh();b.started=true;
  b.combatRoll=()=>.5;
  b.evolution=()=>0; // Use the first class trait consistently.
  return b;
}
function convert(b,star=0,slot=1){
  const u=b.spawn(at(150),slot);
  b.promote(u,star);
  b.hurtMerc(u,101*u.max);
  b.turn(u);b.refresh();b.packs=[];
  assert.equal(u.team,'zombie');
  assert.equal(u.star,star);
  assert.equal(u.hp,u.max);
  assert.equal(u.protection,3);
  return u;
}
function pickup(b,u,rank){
  const item={x:u.x,y:u.y,rank,ready:0,life:5};
  if(u.team==='merc'){b.packs.push(item);b.collectPack(u)}
  else{b.pools.push(item);u.cd=1;b.zombie(u)}
  assert.ok(item.used);
}

// Keep the attacking Scout or Leaper at zero stars. Compare real shots and
// bites with no weapon variance, armour traits, squad effects or lab boosts.
function damage(star,shot){
  const b=arena(),m=b.spawn(at(120),1),z=convert(b,shot?star:0);
  if(!shot)b.promote(m,star);
  z.protection=0;
  const victim=shot?z:m;
  if(shot){m.cd=0;b.merc(m)}
  else{z.cd=0;b.zombie(z)}
  return victim.max-victim.hp;
}
assert.equal(rankResistance(0),.05);
assert.equal(healthFactor(0),1);
const shot=stats.scout[1],bite=damage(0,false)/(1-rankResistance(0));
assert.ok(bite>0);
close(damage(0,true),shot*.95,'Starting sniper damage');

for(const star of [1,2,5,6,20,100,187,188,189,200,10000]){
  const resist=rankResistance(star);
  close(resist,Math.min(.99,.05+.005*star),'Armour at '+star+' stars');
  if(star<=188)assert.ok(resist>rankResistance(star-1));
  else assert.equal(resist,rankResistance(star-1));
  assert.ok(healthFactor(star)>healthFactor(star-1));
  close(damage(star,true),shot*(1-resist),'Shot at '+star+' stars');
  close(damage(star,false),bite*(1-resist),'Bite at '+star+' stars');
}

// Siphon and Leech each use the HP removed after armour. Multiple bites
// can land in a single frame, and blocked damage must never be harvested.
for(const leech of [false,true]){
  const b=arena(),m=b.spawn(at(120),1),z=convert(b,200);
  b.promote(m,200);z.protection=0;z.cd=0;z.hp-=500;z.lifeSteal=100;
  if(leech)b.mutation='leech';
  const start=z.hp;
  b.zombie(z);
  assert.ok(m.hp<m.max&&m.hp>0);
  close(z.hp-start,(m.max-m.hp)*(leech ? .2 : .1),'Bite recovery');
}
// A wounded merc receives the max HP increase straight away, even for a
// promotion earned by kills and star pickups. No hidden healing of old wounds.
{
  const b=arena(),m=b.spawn(at(120),1);
  b.hurtMerc(m,35);
  for(let i=1;i<=2;i++){
    const z=convert(b);z.protection=0;
    b.hit(z,1e6,m);
    assert.equal(m.star,i);assert.equal(m.kills,i);
    b.hit(z,1e6,m);
    assert.equal(m.star,i,'No credit for hitting a corpse');
  }
  close(m.max,mercHealth(m.kind,2),'Health after two kills');
  close(m.hp,m.max-35*.95,'Wound after two kills');
  pickup(b,m,4);
  assert.equal(m.star,3);
  close(m.max,mercHealth(m.kind,3),'One star from a veteran pack');
  close(m.hp,m.max-35*.95,'Wound after a pack');
  const hp=m.hp;
  b.hit(m,20,null);
  close(hp-m.hp,20*(1-rankResistance(3)),'Resistance after a pack');
}

// Inherited stars replace the merc's old durability. Essence must use the
// current total even when the increase crosses the veteran threshold.
{
  const b=arena({shell:3}),z=convert(b,3);
  close(z.max,hordeHealth(z.kind,3,3),'Inherited HP and horde armour');
  b.hit(z,1e6,null);
  assert.equal(z.hp,z.max);
  b.promoteZombie(z,2);
  pickup(b,z,3);
  assert.equal(z.star,6);
  assert.equal(z.protection,3);
  close(z.hp,hordeHealth(z.kind,6,3),'Protected essence pickup');
  z.protection=0;
  b.hit(z,100,null,true);
  close(z.max-z.hp,100*(1-rankResistance(6)),'Periodic damage after conversion');
  const wound=z.max-z.hp;
  pickup(b,z,1);
  close(z.max,hordeHealth(z.kind,7,3),'Repeated essence pickup');
  close(z.max-z.hp,Math.max(0,wound-42),'Max HP increase plus essence healing');
}

// Frenzy affects movement and attacks. Protection still depends on armour alone.
for(const star of [4,187,188,200]){
  const b=arena(),z=convert(b,star,2);
  assert.ok(z.damageFactor>0 && z.damageFactor<1);
  z.protection=0;
  const base=mitigation({...z,damageFactor:1});
  assert.ok(base>=rankResistance(star));
  const damage=30*(1-base)*z.damageFactor;
  b.hit(z,30,null);
  close(z.max-z.hp,Math.max(.3,damage),'Brute armour');
  assert.ok(b.ability('frenzy'));
  const hp=z.hp;
  b.hit(z,30,null);
  close(hp-z.hp,Math.max(.3,damage),'Brute armour during Frenzy');
}

// Even a single high-ranked target is valid. Neither a ward nor 99% armour
// blunts the first 100% pulse. Normal damage still observes both.
for(const kind of playableKinds)for(const stars of [0,5,188,200,10000]){
  const b=arena(),m=b.spawn(at(120),1,0,kind);
  b.started=false;b.refresh();b.promote(m,stars);
  if(stars===5)b.hurtMerc(m,17);
  m.ward=3;m.blockFraction=.85;
  const hp=m.hp;
  assert.ok(b.willTurn(m) && b.deploy(m));
  for(let i=0;i<5;i++)b.step();
  assert.equal(m.hp,hp);
  b.step();
  assert.equal(m.hp,0);
  assert.equal(m.incubate,5);
  assert.equal(b.packs.length,1);assert.equal(b.packs[0].rank,1);
  assert.equal(b.stats.blocks,0);
}

// Elite garrisons and incoming squads should work without any pickups.
{
  const b=new Battle(5),leader=b.units[6];
  assert.equal(leader.star,4);
  close(leader.hp,mercHealth(leader.kind,4),'Elite garrison');
  b.hurtMerc(leader,leader.hp);
  assert.ok(leader.hp>0 && !leader.incubate,'Resistance can avert a lethal hit');
  b.hurtMerc(leader,1e6);
  assert.equal(leader.incubate,5);
  const wave=arena(),m=wave.spawn(at(120),0,6);
  wave.refresh();
  assert.ok(m.star>0);
  close(m.hp,mercHealth(m.kind,m.star),'Reinforcement HP');
  wave.cloud(m,30,4);
  for(let i=0;i<89;i++)wave.step();
  assert.equal(m.hp,m.max);
  wave.step();
  close(m.max-m.hp,5*(1-mitigation(m)),'Gas on protection expiry');
}
console.log('PASS: rank HP and damage resistance on both teams, conversion, healing, kills, loot and waves through 10,000 stars.');
