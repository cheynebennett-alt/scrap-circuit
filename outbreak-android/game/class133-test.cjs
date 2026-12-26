// V133. Role actions are exercised against actual units in an open arena.
// Unit methods are used to isolate individual attacks and their cooldowns.
const assert=require('node:assert/strict');
const {Battle,Field,mitigation,playableKinds,rolePassives,mercOptions}=require('./sim.js');
const near=(actual,want)=>assert.ok(Math.abs(actual-want)<1e-6,actual+' expected '+want);
function scene(){
  const b=new Battle(0,false,{},3001,true);
  const wall='#'.repeat(24),row='#'+'.'.repeat(22)+'#';
  b.f=new Field([wall,...Array(9).fill(row),wall]);
  b.units=[];b.started=true;b.next=Infinity;b.refresh();b.combatRoll=()=>.5;
  function make(kind,x,undead=false,y=240){
    const u=b.spawn({x,y},0,0,kind);
    if(undead){u.hp=0;b.turn(u);u.protection=0;u.traits={};u.genes={};u.damageFactor=1}
    u.hp=u.max=1000;u.cd=0;u.signatureCD=30;u.grenadeCD=30;u.classCD=30;
    b.refresh();b.events=[];return u;
  }
  return {b,make};
}
for(const kind of playableKinds){
  const {b,make}=scene(),m=make(kind,300);
  b.specRoll=()=>0;b.promote(m,4);
  assert.equal(m.specs.length,3);
  assert.deepEqual(m.upgrades,mercOptions(kind).slice(0,3));
  b.promote(m,4);assert.equal(m.skills[m.upgrades[0]],2);
  assert.equal(m.upgrades.length,4);
}
assert.ok(rolePassives.scout.zombie&&rolePassives.medic.merc);
{
  const {b,make}=scene(),m=make('heavy',132),z=make('medic',270,true);
  b.merc(m);const base=z.max-z.hp;
  for(let i=0;i<44;i++)b.merc(m);
  const before=z.hp;m.cd=0;b.merc(m);
  near(before-z.hp,base*1.1);
  z.x=178;b.merc(m);near(m.brace,0);
}
{
  const {b,make}=scene(),s=make('scout',132),z=make('scout',340,true),ally=make('medic',220);
  s.skills.pierce=1;b.merc(s);assert.equal(z.markedBy,s.id);
  let hp=z.hp;b.hit(z,10,s);near(hp-z.hp,9.5);
  hp=z.hp;b.hit(z,10,ally);near(hp-z.hp,9.5*1.15);
  b.time=3;hp=z.hp;b.hit(z,10,ally);near(hp-z.hp,9.5);
}
{
  const {b,make}=scene(),medic=make('medic',320),ally=make('scout',238),z=make('heavy',180,true);
  ally.hp=200;b.merc(medic);
  assert.ok(medic.extractReady>0);
  assert.ok(ally.x>medic.x&&b.f.clear(ally.x,ally.y,14));
  assert.ok(Math.hypot(ally.x-medic.x,ally.y-medic.y)>=28);
  assert.ok(b.events.some(e=>e.key==='dash'));
  const second=make('heavy',237);second.hp=20;b.merc(medic);near(second.x,237);
}
{
  const {b,make}=scene(),s=make('cqc',132),brute=make('heavy',170,true);
  for(let n=1;n<=6;n++){
    const hp=brute.hp;s.cd=0;b.merc(s);
    near(hp-brute.hp,26*(1-mitigation(brute))*(n%3===0?2.5:1));
  }
}
{
  const {b,make}=scene(),s=make('cqc',132),ally=make('medic',218),z=make('scout',248,true);
  s.skills.bladeguard=1;b.fieldPerk(s);
  assert.ok(s.x>132&&s.fieldCD>0&&ally.interceptUntil>0);
  b.zombie(z);near(ally.max-ally.hp,19*.4*.95);
  const hp=ally.hp;z.cd=0;b.zombie(z);near(hp-ally.hp,19*.95);
}
{
  const {b,make}=scene(),source=make('scout',124),z=make('medic',236,true),brute=make('heavy',269,true),far=make('heavy',303,true);
  b.hit(z,100,source);near(z.max-z.hp,85*.95);near(brute.max-brute.hp,15*.86);near(far.hp,far.max);
  brute.protection=1;b.hit(z,100,source);near(far.max-far.hp,15*.86);
  brute.protection=0;const prior=far.hp;b.hit(brute,10,source);near(far.hp,prior);
}
{
  const {b,make}=scene(),m=make('medic',236),a=make('scout',266,true),c=make('scout',206,true);
  a.star=3;b.classBite(a,m,19);near(m.cd,.45*1.3);
  b.classBite(c,m,19);near(m.cd,.45*1.3);
}
{
  const {b,make}=scene(),z=make('medic',128,true),m=make('heavy',284),thrall=make('rifle',226,true);
  z.evolutions.harvest=1;z.summonCD=10;thrall.summoned=true;
  b.hit(thrall,1e6,m);assert.equal(m.star,0);
  assert.equal(b.pools.length,1);assert.ok(b.pools[0].thrall);
  b.witch(z);near(m.hp,m.max);
  b.time=1;b.witch(z);near(m.max-m.hp,25*.86);
  assert.ok(b.pools[0].used);assert.equal(b.necrotic.length,0);
  z.poolCD=0;b.witch(z);near(m.max-m.hp,25*.86);
  b.pools.push({x:210,y:240,life:Infinity,ready:0});b.witch(z);
  assert.equal(b.necrotic.length,1);
}
{
  const {b,make}=scene(),z=make('cqc',132,true),m=make('medic',212),ally=make('scout',248,true),gun=make('scout',330);
  z.classCD=0;z.evolutions.strangle=1;assert.ok(b.tentacle(z));
  b.hit(z,100,gun);near(z.max-z.hp,65*.95);near(m.max-m.hp,35*.95);
  const hp=z.hp;b.evolvedBite(ally,m,5);near(z.hp,hp+18);
  b.evolvedBite(ally,m,5);near(z.hp,hp+18);
  b.time=3;const buddy=make('medic',366,true);
  b.evolvedBite(buddy,m,5);near(z.hp,hp+18);
  m.stun=0;const now=z.hp;b.hit(z,100,gun);near(now-z.hp,95);
}
console.log('PASS: class roles, opening skill variety, mark, extraction, interception, breaker, bulwark, Ambush, Thrall detonation, Meat shield and Blood tether.');
