// Trace real trigger pulls, including the paths after the first impact.
const assert=require('node:assert/strict');
const {Battle,Field,useGear,packWeapons,stats}=require('./sim.js');
const at=(x,y=168)=>({x,y});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,'Expected '+b+', got '+a);
function arena(mods,gun='cryo',seed=71){
  const b=new Battle(0,false,{},seed);
  const wall='#'.repeat(20),floor='#'+'.'.repeat(18)+'#';
  b.units=[];b.started=true;b.next=Infinity;
  b.f=new Field([wall,floor,floor,floor,floor,floor,wall]);
  b.combatRoll=()=>.5;const picks=[.4,.99,.3];b.specRoll=()=>picks.shift()??.99; // Dash, Pin, Mark, then Pin.
  const m=b.spawn(at(90),0,0,'scout');
  for(const ammo of mods){
    b.packs=[b.rollPack({...at(90),mechPack:true,ammo,weapon:gun,ability:'repair',rank:1,ready:0,life:44})];
    b.collectPack(m);
  }
  m.cd=0;m.signatureCD=10;b.packs=[];b.events=[];
  function foe(x,y){
    const z=b.spawn(at(x,y),0,0,'scout');b.hurtMerc(z,1000);b.turn(z);
    z.hp=z.max=50000;z.protection=0;z.traits={};z.genes={};z.cd=100;
    b.packs=[];b.refresh();b.events=[];
    return z;
  }
  return {b,m,foe};
}
const lost=z=>z.max-z.hp;
// Primary gun: the first upgrade follows a straight line and the second
// can bounce from that impact. No return to the first victim or recursion.
{
  const {b,m,foe}=arena(['penetration','ricochet']);
  const front=foe(200),back=foe(282),side=foe(282,230),extra=foe(320,230);
  b.merc(m);
  const shot=stats.scout[1]*1.2*.95;
  close(lost(front),shot);close(lost(back),shot*.5);
  close(lost(side),shot*.4);close(lost(extra),0);
  assert.equal(b.stats.penetrations,1);assert.equal(b.stats.ricochets,1);
  assert.ok(b.events.some(e=>e.key==='penetration'&&e.x===200&&e.tx===282));
  assert.ok(b.events.some(e=>e.key==='ricochet'&&e.ammo&&e.x===282&&e.ty===230));
}
for(const ammo of ['penetration','ricochet'])for(const n of [1,2,12]){
  const {b,m,foe}=arena(Array(n).fill(ammo));
  const front=foe(208),next=foe(258),third=foe(300);
  b.merc(m);
  const ratio=Math.min(1,(ammo==='penetration' ? .5 : .4)*(1+.25*(n-1)));
  close(lost(next),lost(front)*ratio);close(lost(third),0);
}
// Side targets are outside the line. A bounce can reach them even when
// the initial hit kills its target. Neither upgrade can pass through cover.
for(const ammo of ['penetration','ricochet']){
  const {b,m,foe}=arena([ammo]);
  const front=foe(215),side=foe(215,228);front.hp=1;
  b.merc(m);assert.ok(front.dead);
  close(lost(side),ammo==='ricochet'?stats.scout[1]*1.1*.4*.95:0);
}
for(const tile of ['#','D'])for(const ammo of ['penetration','ricochet']){
  const {b,m,foe}=arena([ammo]);
  const row='#....'+tile+'.........#',wall='#'.repeat(row.length);
  b.f=new Field([wall,row,row,row,row,row,wall]);
  const first=foe(228),behind=foe(300);
  b.merc(m);assert.ok(lost(first)>0);close(lost(behind),0);
}
{
  const {b,m,foe}=arena(['penetration','ricochet']);
  const first=foe(198),protectedUnit=foe(241);protectedUnit.protection=3;
  b.merc(m);assert.ok(lost(first)>0);close(lost(protectedUnit),0);
  assert.equal(b.stats.ricochets+b.stats.penetrations,0);
}
// Each pack weapon, including multihit and area fire, gets one upgrade
// chain per discharge. Class specials keep their own rules and cooldowns.
for(const gun of Object.keys(packWeapons)){
  const {b,m,foe}=arena(['penetration','ricochet'],gun);
  foe(154);foe(205);foe(205,223);
  useGear(b,m);
  assert.equal(b.stats.packShots,1,gun);
  assert.equal(b.stats.penetrations,1,gun);assert.equal(b.stats.ricochets,1,gun);
  useGear(b,m);assert.equal(b.stats.packShots,1);
}
// A Scout mark replaces the second piercing shot, leaving the ricochet intact.
{
  const {b,m,foe}=arena(['ricochet']);
  b.specRoll=()=>.2;b.promote(m,1);assert.equal(m.skills.pierce,1);
  const first=foe(265),next=foe(325);b.merc(m);
  assert.equal(first.markedBy,m.id);assert.equal(b.stats.ricochets,1);close(lost(next),lost(first)*.4);
  b.merc(m);assert.equal(b.stats.ricochets,1);
  m.cd=0;b.merc(m);assert.equal(b.stats.ricochets,2);
  close(lost(next),lost(first)*.4);
}
// An independently earned rank perk can extend a normal shot without ammo.
for(const perk of ['multishot','penetration','ricochet']){
  const {b,m,foe}=arena([]);
  const opts=require('./sim.js').mercOptions('scout');
  b.specRoll=()=>(opts.indexOf(perk)+.5)/opts.length;
  b.packs=[b.rollPack({...at(90),life:44,ready:0})];b.collectPack(m);
  assert.deepEqual(m.upgrades,[perk]);assert.deepEqual(m.ammo,{});
  const front=foe(202),back=foe(245),extra=foe(315);
  b.merc(m);
  close(lost(back),lost(front)*1.1*(perk==='penetration'?.5:.4));close(lost(extra),0);
  assert.equal(b.events.filter(e=>e.key===perk).length,1);
  // The perk was acquired at 1★. Promote through a different skill at 2★,
  // then reach 3★ with no additional roll. The perk itself stays at rank 1.
  b.specRoll=()=>(opts.indexOf('dash')+.5)/opts.length;
  for(const star of [2,3]){
    b.promote(m,1);m.cd=0;
    assert.equal(m.skills[perk],1);
    const f=front.hp,r=back.hp;
    b.merc(m);
    close(r-back.hp,(f-front.hp)*(1+star/10)*(perk==='penetration'?.5:.4));
  }
}
// Gold left by another boss after landing stays available to a Merc.
for(const ammo of ['penetration','ricochet']){
  const {b,m,foe}=arena([]);
  const front=foe(200),back=foe(240);
  const pack=b.rollPack({...at(90),mechPack:true,ammo,rank:1,life:44,ready:0});
  b.wave=5;const boss=b.spawnMech();Object.assign(boss,at(90));
  b.packs=[pack];
  b.mechAttack(boss);close(lost(front),0);close(lost(back),0);
  boss.protection=0;b.mechAttack(boss);
  assert.equal(b.events.filter(e=>e.key==='heavy'&&e.boss).length,2);
  close(lost(front),2*12*1.5*.95);close(lost(back),0);
  assert.equal(b.stats.penetrations+b.stats.ricochets,0);
  assert.ok(!pack.used);assert.deepEqual(boss.ammo,{});
  b.collectPack(m);assert.ok(pack.used);assert.equal(m.ammo[ammo],1);
  b.merc(m);
  assert.equal(b.stats.penetrations+b.stats.ricochets,1);
  assert.ok(lost(back)>0);
}
// Ordinary packs boost the mech's rank. Legacy ammo fields are ignored.
for(const ammo of ['penetration','ricochet']){
  const {b,foe}=arena([]);
  const front=foe(390),back=foe(440);
  const pack=b.rollPack({...at(122),weapon:'cryo',ability:'repair',ammo,life:44,ready:0});
  b.wave=5;b.packs=[pack];
  const boss=b.spawnMech();Object.assign(boss,at(90));boss.protection=0;
  // Isolate the first twin-cannon volley from the now independent special attacks.
  boss.castCD=10;
  b.refresh();
  for(let i=0;i<120&&lost(front)===0;i++)b.mechAttack(boss);
  assert.ok(pack.used);assert.deepEqual(boss.ammo,{});assert.equal(boss.gear,0);
  assert.equal(boss.star,6);assert.equal(b.stats.packsConsumed,1);
  assert.equal(b.events.filter(e=>e.key==='heavy'&&e.boss).length,2);
  close(lost(front),2*12*1.6*.95);
  close(lost(back),0);
  assert.equal(b.stats.penetrations+b.stats.ricochets,0);
}
console.log('PASS: multishot, penetration, ricochet, combined shots, walls, closed doors, shields, stacks, class perks, all six pack weapons and mech cannons.');
