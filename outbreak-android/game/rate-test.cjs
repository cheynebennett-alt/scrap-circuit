// Fixed combat rolls isolate rank from weapon variance, skills and lab boosts.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,signatureCooldown}=require('./sim.js');
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+' expected '+expected);
const at=x=>({x,y:120});
function arena(slot=0,star=0,distance=24){
  const b=new Battle(0,false,{},1001);
  b.units=[];b.next=Infinity;b.started=true;b.combatRoll=()=>.5;
  const wall='#'.repeat(18),line='#'+'.'.repeat(16)+'#';
  b.f=new Field([wall,line,line,line,wall]);
  const m=b.spawn(at(100),slot),z=b.spawn(at(100+distance),slot);
  b.promote(m,star);b.promote(z,star);b.hurtMerc(z,z.max*101);b.turn(z);
  assert.equal(z.team,'zombie');assert.equal(z.star,star);
  m.skills={};z.traits={};z.genes={};
  m.cd=z.cd=z.protection=0;m.build=10;
  m.hp=m.max=z.hp=z.max=1e9;
  b.packs=[];b.events=[];b.refresh();
  return {b,m,z};
}
// Real action timers on all seven weapon classes and their converted forms.
for(const star of [0,1,2,5,10,20,200,10000]){
  const speed=1+star/10;
  close(signatureCooldown(star),5/speed);
  for(const [slot,delay] of [[0,.7],[2,.7],[1,.5],[7,.7],[4,.63],[10,1.34],[13,.54]]){
    const {b,m,z}=arena(slot,star);
    b.merc(m);
    close(m.cd,delay/speed);
    b.zombie(z);
    close(z.cd,.68/speed);
    if(slot===2||slot===10)close(z.classCD,3/speed);
    if(slot===13)close(z.classCD,5/speed);
  }
  const {b,m,z}=arena(4,star,120),ally=b.spawn(at(162),0);
  ally.hp=1;m.signatureCD=1;b.refresh();b.merc(m);
  close(m.medicCD,5/speed);
  assert.ok(ally.hp>1);
  const heavy=arena(2,star);
  heavy.m.skills.shield=1;heavy.m.build=0;
  heavy.b.zombie(heavy.z);heavy.b.merc(heavy.m);
  close(heavy.m.build,11/speed);close(heavy.m.guardCD,6/speed);
  const runner=arena(1,star,180);
  runner.b.zombie(runner.z);close(runner.z.classCD,4/speed);
  const bomber=arena(7,star,120),other=bomber.b.spawn(at(240),0);
  bomber.b.hurtMerc(other,1000);bomber.b.turn(other);other.protection=0;
  bomber.b.refresh();assert.ok(bomber.b.throwGrenade(bomber.m));
  close(bomber.m.grenadeCD,12/speed);
  close(bomber.b.grenades[0].life,4.2);
  assert.ok(b.ability('rally',z));close(b.cool.rally,6);close(b.mark.life,5);
}
// Preserve progress on a multi-star promotion and keep buff durations separate.
{
  const {b,m,z}=arena();
  Object.assign(m,{cd:.5,dashCD:3,signatureCD:4,chill:1});
  b.promote(m,10);
  close(m.cd,.25);close(m.dashCD,1.5);close(m.signatureCD,2);close(m.chill,1);
  Object.assign(z,{cd:.5,classCD:2,arcCD:1,frenzy:3,protection:2});
  for(let i=1;i<=10;i++){
    b.pools=[{x:z.x,y:z.y,rank:10,ready:0,life:10}];b.zombie(z);
    assert.equal(z.star,i);close(z.cd,.5/(1+i/10));
  }
  close(z.cd,.25);close(z.classCD,1);close(z.arcCD,.5);
  close(z.frenzy,3);close(z.protection,2);
}
// A 200-star Scout fires 42 shots per second in a 30-tick simulation.
// Count real attacks with a stationary target, including fractional intervals.
for(const star of [1,10,200,1000])for(const firing of [true,false]){
  const {b,m,z}=arena(1,star,firing?120:24);
  if(firing)b.zombie=()=>{};
  else b.merc=()=>{};
  const seconds=4;
  let hits=0;
  for(let i=0;i<=Math.round(seconds/STEP);i++){
    b.step();
    hits+=b.events.filter(e=>e.key===(firing?'rifle':'hit')).length;
    b.events=[];
  }
  const delay=(firing?.5:.68)/(1+star/10);
  assert.equal(hits,1+Math.floor(seconds/delay+1e-8),'Sustained '+(firing?'shots':'bites')+' at '+star+' stars');
  const target=firing?z:m,attacker=firing?m:z;
  assert.equal(attacker.star,star,'No promotion for nonlethal hits');
  target.hp=1;attacker.cd=STEP/10;
  b.step();
  assert.equal(b.events.filter(e=>e.key===(firing?'rifle':'bite')).length,1,'No repeat attack on dead or turning target');
  assert.equal(attacker.star,star+(firing?star:1),'A lethal volley pays once, even at sub-frame rates');
  assert.equal(attacker.kills,1);
}
console.log('PASS: +10% per star on all shot and bite rates, ability cooldowns, mid-recharge promotions and sub-frame volleys.');
