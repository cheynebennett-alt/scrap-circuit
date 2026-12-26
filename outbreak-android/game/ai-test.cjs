// One-tap guardian, taunt priority and Scout movement at real tick rate.
const assert=require('node:assert/strict');
const {Battle,Field,bodyGap,TAUNT_RADIUS,useGear,mercRange}=require('./sim.js');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function arena(){
  const b=new Battle(0,false,{},181);
  const wall='#'.repeat(28),lane='#'+'.'.repeat(26)+'#';
  b.f=new Field([wall,...Array(9).fill(lane),wall]);
  b.units=[];b.started=true;b.next=Infinity;b.refresh();
  const unit=(x,kind='medic',z=false,y=216)=>{
    const u=b.spawn({x,y},0,0,kind);
    if(z){u.hp=0;b.turn(u);u.protection=0}
    u.cd=0;u.signatureCD=99;
    b.refresh();b.events=[];b.packs=[];return u;
  };
  return {b,unit};
}
{
  const {b,unit}=arena();
  assert.equal(b.ability('golem'),false);assert.equal(b.cool.golem,0);
  const first=unit(100,'scout',true),lead=unit(680,'heavy',true);
  b.promoteZombie(first,4);b.promoteZombie(lead,11);
  const point=b.golemPoint();assert.ok(point);
  assert.ok(b.ability('golem'));
  const g=b.zeds.find(u=>u.golem);
  assert.equal(g.star,lead.star);assert.equal(dist(g,point),0);
  assert.ok(dist(g,lead)<=36&&dist(g,lead)>=bodyGap(lead,g));
  assert.ok(b.f.visible(lead,g,10));assert.ok(dist(first,g)>300);
  b.cool.golem=0;assert.equal(b.ability('golem'),false);
  b.hit(g,1e8,null);assert.ok(g.dead);
  lead.dead=true;assert.ok(b.ability('golem'));
  assert.ok(dist(b.zeds.find(u=>u.golem),first)<=36);
}
{
  const {b,unit}=arena();
  const thrall=unit(144,'scout',true),leader=unit(480,'heavy',true);
  thrall.summoned=true;
  const m=unit(760,'medic');
  const first=b.golemPoint();
  unit(first.x,'medic',false,first.y);
  assert.ok(b.ability('golem'));
  const g=b.zeds.find(u=>u.golem);
  assert.ok(dist(g,leader)<=48&&dist(g,thrall)>200);
  for(const u of b.units)if(u!==g)assert.ok(dist(u,g)>=bodyGap(u,g));
  assert.equal(b.tauntTarget(m),null);
}
for(const kind of ['medic','scout','heavy','mech']){
  const {b,unit}=arena(),leader=unit(490,'heavy',true);
  b.wave=5;
  const m=kind==='mech'?b.spawnMech():unit(300,kind);
  if(kind==='mech'){Object.assign(m,{x:300,y:216,protection:0});b.refresh()}
  assert.ok(b.ability('golem'));const g=b.zeds.find(u=>u.golem);
  const prey=unit(403,'medic',true);prey.hp=7;
  assert.equal(b.tauntTarget(m)?.id,g.id);
  b.merc(m);
  assert.ok(g.hp<g.max,kind+' should shoot the golem');
  assert.ok(prey.hp>7,"The closer zombie should receive healing from the hit");
  if(kind==='heavy')assert.ok(b.grenades.every(x=>dist(x,g)<.1));
  const hp=g.hp;
  m.protection=1;m.cd=0;b.merc(m);assert.equal(g.hp,hp);
  m.protection=0;m.x=g.x-TAUNT_RADIUS-.5;assert.equal(b.tauntTarget(m),null);
  m.x=g.x-TAUNT_RADIUS+.5;assert.equal(b.tauntTarget(m)?.id,g.id);
  b.hit(g,g.hp*1e6,m);assert.equal(b.tauntTarget(m),null);
  assert.ok(leader.hp>0);
}
{
  const {b,unit}=arena(),z=unit(440,'heavy',true),m=unit(270);
  assert.ok(b.ability('golem'));const g=b.zeds.find(u=>u.golem);
  z.hp=z.max=3*g.max;
  m.weapons={laser:1};m.gear=1;
  useGear(b,m);
  assert.ok(g.hp<g.max);assert.equal(z.hp,z.max);
  const wall='#'.repeat(28),lane='#......#'+'.'.repeat(19)+'#';
  b.f=new Field([wall,...Array(9).fill(lane),wall]);
  assert.ok(dist(g,m)<TAUNT_RADIUS&&!b.f.visible(m,g));
  assert.equal(b.tauntTarget(m),null);
}
// Even within sword reach of another target, CQC must close on the Golem.
{
  const {b,unit}=arena(),leader=unit(470,'heavy',true),blade=unit(300,'cqc');
  assert.ok(b.ability('golem'));const g=b.zeds.find(u=>u.golem);
  const decoy=unit(300,'scout',true,253);
  assert.equal(b.tauntTarget(blade)?.id,g.id);
  b.merc(blade);
  assert.ok(blade.x>300&&blade.order==='pursue');assert.equal(decoy.hp,decoy.max);
  for(let j=0;j<90&&g.hp===g.max;j++)b.merc(blade);
  assert.ok(g.hp<g.max&&leader.hp===leader.max&&decoy.hp===decoy.max);
}
// The rifle backs up from beyond the old 94-unit trigger, closing
// almost all the spare range, then holds position while still in sight.
{
  const {b,unit}=arena(),m=unit(684,'scout'),z=unit(835,'heavy',true);
  m.cd=100;
  const start=dist(m,z);
  for(let i=0;i<460;i++){
    b.tick++;b.merc(m);assert.ok(b.f.visible(m,z));assert.ok(dist(m,z)<mercRange(m));
  }
  assert.ok(dist(m,z)>start+140&&dist(m,z)>mercRange(m)-6);
  m.cd=0;b.merc(m);assert.ok(z.hp<z.max);
}
// Against the boundary a lateral escape should beat standing still.
{
  const {b,unit}=arena(),m=unit(59,'scout'),z=unit(226,'heavy',true);
  m.cd=10;const old=dist(m,z);
  for(let i=0;i<120;i++){b.tick++;b.merc(m);assert.ok(b.f.clear(m.x,m.y)&&b.f.visible(m,z))}
  assert.ok(dist(m,z)>old+15);
}
console.log('PASS: automatic leader selection, obstruction, taunt, gear, protection, sight and retreat to sniper range.');
