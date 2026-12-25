// Isolate each mastery, including its real effects, protection and trigger.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,masteries,useMasteries,roles}=require('./sim.js');
const slots={rifle:0,heavy:2,scout:1,grenadier:7,medic:4,sniper:10,flame:13};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' expected '+b);
const wall='#'.repeat(14),line='#'+'.'.repeat(12)+'#';
function scene(kind,side,rank){
  const b=new Battle(0,false,{},711);
  b.f=new Field([wall,line,line,line,wall]);b.units=[];b.started=true;
  const make=(team,x,slot=0,level=0)=>{
    const v=b.spawn({x,y:120},slot);
    b.promote(v,team==='merc'?level:level*2);
    if(team==='zombie'){b.hurtMerc(v,v.max*101);b.turn(v);v.protection=0}
    v.cd=0;v.max=50000;v.hp=v.max;return v;
  };
  const enemy=side==='merc'?'zombie':'merc';
  const u=make(side,180,slots[kind],rank),ally=make(side,162);
  const a=make(enemy,208),c=make(enemy,235);
  u.hp=25000;
  Object.assign(ally,{hp:15000,cd:1,signatureCD:4,classCD:4,slow:1,chill:1,burn:2});
  if(kind==='medic'&&side==='zombie'||kind==='sniper'&&side==='zombie')a.chill=.25;
  if(kind==='flame'&&side==='merc')a.burn=1;
  b.refresh();b.packs=[];b.events=[];
  assert.equal(u.star,rank);
  return {b,u,ally,a,c};
}
const state=({b,u,ally,a,c})=>JSON.stringify([
  ...[u,ally,a,c].map(v=>[v.hp,v.slow,v.chill,v.frenzy,v.burn,v.ward,v.cd,v.classCD,v.guardCD,v.signatureCD]),
  b.gas.length
]);
const names=new Set();
assert.deepEqual(Object.keys(masteries).sort(),Object.keys(roles).sort());
for(const kind of Object.keys(roles))for(const side of ['merc','zombie']){
  const list=masteries[kind][side];
  assert.deepEqual(list.map(x=>x.star),[3,7]);
  for(const [i,skill] of list.entries()){
    assert.ok(skill.name&&skill.desc&&skill.seconds>0);names.add(skill.name);
    const locked=scene(kind,side,skill.star-1);
    locked.u.masteryCD[1-i]=4;
    assert.equal(useMasteries(locked.b,locked.u),0);
    for(const rank of [skill.star,200]){
      const ctx=scene(kind,side,rank),{b,u,ally,a,c}=ctx;
      u.masteryCD[1-i]=4;
      const before=state(ctx);
      assert.equal(useMasteries(b,u),1,skill.name);
      assert.notEqual(state(ctx),before,skill.name+' should change combat');
      assert.equal(b.stats.masteries,1);
      close(u.masteryCD[i],skill.seconds/(1+rank/10));
      assert.equal(u.masteryCD[1-i],4);
      const event=b.events.find(e=>e.key==='mastery');
      assert.ok(event&&event.msg===skill.name&&event.side===side&&event.color);
      assert.ok(Number.isFinite(event.tx)&&Number.isFinite(event.ty));
      assert.equal(useMasteries(b,u),0,'Cannot fire again during cooldown');
      assert.equal(b.stats.masteries,1);
      for(const v of [u,a,c,ally])assert.ok(v.hp>0&&v.hp<=v.max);
    }
  }
  const {b,u,ally,a,c}=scene(kind,side,7);
  for(const key of ['protection','entry','incubate','dead','boss']){
    u[key]=1;
    assert.equal(useMasteries(b,u),0,'Ineligible caster '+key);
    u[key]=0;
  }
  a.protection=c.protection=3;assert.equal(useMasteries(b,u),0);
  a.protection=0;ally.protection=3;assert.equal(useMasteries(b,u),0,'No solo bonus');
  ally.protection=c.protection=0;
  b.f=new Field([wall,line,'#...#........#',line,wall]);
  a.x=253;c.x=272;
  for(const v of [u,a,c])assert.ok(b.f.clear(v.x,v.y));
  assert.ok(!b.f.visible(u,a)&&!b.f.visible(u,c));
  assert.equal(useMasteries(b,u),0,'No mastery through cover');
  assert.deepEqual(u.masteryCD,[0,0]);
  assert.equal(b.stats.masteries,0);
}
assert.equal(names.size,28);
// Trigger as part of the regular simulation, then add stars mid-recharge.
for(const side of ['merc','zombie']){
  const {b,u}=scene('grenadier',side,7);
  // The isolated target fixture uses inflated HP. Remove its artificial
  // wound so a real promotion never carries it into a smaller HP pool.
  u.hp=u.max;
  b.step();
  assert.equal(b.stats.masteries,2);
  const timers=u.masteryCD.slice();
  assert.ok(timers.every(v=>v>0));
  if(side==='merc')b.promote(u,3);
  else for(let n=1;n<=3;n++){
    b.pools.push({x:u.x,y:u.y,ready:0,rank:3,life:8});
    b.zombie(u);
    assert.equal(u.star,7+n);
  }
  assert.equal(u.star,10);
  b.step();
  assert.equal(b.stats.masteries,2);
  for(let i=0;i<2;i++)close(u.masteryCD[i],timers[i]*1.7/2-STEP);
}
// Casting both in one simulation step must use class synergies, and only
// real HP loss after the 99% armour cap is eligible for life drain.
{
  const {b,u,a,c}=scene('flame','merc',7);
  a.burn=0;
  assert.equal(useMasteries(b,u),2);
  for(const v of [a,c]){
    assert.ok(v.burn>0);
    close(v.max-v.hp,19*1.7*.95);
  }
}
{
  const {b,u,ally,a,c}=scene('rifle','zombie',200);
  a.star=200;c.protection=1;
  assert.equal(useMasteries(b,u),1);
  close(a.max-a.hp,16*21*.01);
  close(ally.hp-15000,a.max-a.hp);
  assert.equal(c.hp,c.max);assert.equal(u.masteryCD[1],0);
}
// Conversion discards both cooldowns and switches the two unlocked powers.
{
  const {b,u}=scene('scout','merc',14);
  u.masteryCD=[1,2];
  b.hurtMerc(u,u.max*101);b.turn(u);
  assert.equal(u.team,'zombie');assert.equal(u.star,7);
  assert.deepEqual(u.masteryCD,[0,0]);
  assert.equal(useMasteries(b,u),0);
}
console.log('PASS: 28 group masteries, unlocks, protected targets, cover, independent timers, synergy, armour and conversion.');
