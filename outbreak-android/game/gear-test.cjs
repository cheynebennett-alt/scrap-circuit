// Real drops and acquisitions: verify jobs share the same tick, not a gun slot.
const assert=require('node:assert/strict');
const {Battle,Field,packWeapons,packAbilities,useGear,mitigation}=require('./sim.js');
const at=(x,y=120)=>({x,y});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' expected '+b);
const weapons=Object.keys(packWeapons),powers=Object.keys(packAbilities);
assert.equal(weapons.length,6);assert.equal(powers.length,6);
assert.equal(new Set([...weapons,...powers]).size,12);
function court(seed=2019){
  const b=new Battle(0,false,{},seed);b.units=[];b.next=Infinity;b.started=true;
  const wall='#'.repeat(14),line='#'+'.'.repeat(12)+'#';
  b.f=new Field([wall,line,line,line,wall]);
  b.combatRoll=()=>.5;b.specRoll=()=>.99;
  return b;
}
function enemy(b,x,y=120){
  const z=b.spawn(at(x,y),0,0,'scout');
  b.hurtMerc(z,400);b.turn(z);z.protection=0;z.cd=z.springCD=100;z.traits={};z.genes={};
  z.max=z.hp=10000;
  return z;
}
function give(b,u,weapon,ability,rank=1){
  const p={...at(u.x,u.y),ready:0,rank,weapon,ability,life:40,mechPack:true};
  const before=u.star;
  b.packs.push(p);b.collectPack(u);assert.equal(p.used,true);
  b.collectPack(u);assert.equal(u.star,before+1);
}
// Randomness comes from an isolated stream. Inspecting the pack and picking
// it up must not change either item, or advance class or combat randomness.
{
  const b=court(),c=court(),pairs=new Set();
  for(let i=0;i<1000;i++){
    const p=b.rollPack({mechPack:true});
    pairs.add(p.weapon+'-'+p.ability);
    assert.deepEqual(p,c.rollPack({mechPack:true}));
    assert.deepEqual({...p},b.rollPack(p));
  }
  assert.equal(pairs.size,36);
  const u=b.spawn(at(180),1),m=b.spawn(at(180),0);
  b.hurtMerc(u,200);const p=b.packs[0];
  assert.ok(!p.weapon&&!p.ability&&!p.ammo);
  b.collectPack(m);assert.equal(m.gear,0);
  b.time=p.ready;b.collectPack(m);assert.equal(m.gear,0);
  assert.ok(!p.used && u.incubate>0,'Wait while the pack is beside a turning merc');
  b.turn(u);b.refresh();b.collectPack(m);assert.equal(m.gear,0);
  assert.equal(m.packsTaken,1);assert.equal(m.star,1);
}
for(const weapon of weapons)for(const ability of powers){
  const b=court(),m=b.spawn(at(180),0),ally=b.spawn(at(144,142),0);
  const z=enemy(b,242),z2=enemy(b,268);
  b.refresh();b.packs=[];b.promote(m,7);give(b,m,weapon,ability);
  assert.equal(m.star,8);assert.equal(m.gear,1);
  m.hp-=50;m.cd=0;ally.cd=12;ally.signatureCD=11;
  b.events=[];b.step();
  for(const key of ['heavy','signature','packShot','packCast','mastery'])
    assert.ok(b.events.some(e=>e.key===key),weapon+' + '+ability+' missing '+key);
  assert.equal(b.stats.packShots,1);assert.equal(b.stats.packCasts,1);
  assert.equal(b.stats.masteries,2);assert.ok(m.masteryCD.every(t=>t>0));
  close(m.gearCD[ability],packAbilities[ability].seconds/1.8);
  close(m.gearCD[weapon],packWeapons[weapon].seconds/1.8-(ability==='haste'?.3*1.8:0));
  assert.ok(z.hp<z.max&&z2.hp<z2.max);
  if(ability==='barrier')assert.ok(m.ward>0&&mitigation(m)>.5);
  if(ability==='repair'||ability==='siphon')assert.ok(m.hp>m.max-50);
  if(weapon==='cryo')assert.ok(z.slow>0);
  const cd=m.gearCD[weapon];give(b,m,weapon,ability);
  assert.equal(m.weapons[weapon],2);assert.equal(m.abilities[ability],2);
  close(m.gearCD[weapon],cd*1.8/1.9);
  const finalRank=m.star;
  b.hurtMerc(m,m.max*101);b.turn(m);assert.equal(m.star,finalRank);
  assert.equal(m.gear,0);assert.deepEqual(m.weapons,{});assert.deepEqual(m.abilities,{});
  assert.deepEqual(m.gearCD,{});assert.deepEqual(m.masteryCD,[0,0]);
}
{
  const b=court(),u=b.spawn(at(160),0),z=enemy(b,210);
  b.refresh();b.packs=[];
  weapons.forEach((w,i)=>give(b,u,w,powers[i]));
  u.hp-=25;u.protection=1;useGear(b,u);assert.equal(b.stats.packShots,0);
  u.protection=0;z.protection=2;u.hp=u.max;useGear(b,u);assert.equal(b.stats.packShots,0);
  z.protection=0;u.hp-=50;useGear(b,u);assert.equal(b.stats.packShots,6);
  assert.equal(b.stats.packCasts,6);assert.equal(Object.keys(u.gearCD).length,12);
}
{
  const b=court(),u=b.spawn(at(150),0),z=enemy(b,300);
  b.f=new Field(['##########','#...#....#','#...#....#','#...#....#','##########']);
  b.refresh();b.packs=[];give(b,u,'rail','siphon');u.hp-=20;
  useGear(b,u);assert.equal(z.hp,z.max);assert.equal(u.gearCD.rail,0);
  z.x=182;useGear(b,u);close(z.max-z.hp,21*1.1*.95);
}
{
  const b=new Battle(6);b.units=[];b.refresh();b.wave=5;
  const centre=b.mechPoint(),z=enemy(b,centre.x+55,centre.y);
  b.packs=weapons.map((weapon,i)=>({...centre,weapon,ability:powers[i],rank:1,life:13,ready:5}));
  const originals=structuredClone(b.packs);
  const boss=b.spawnMech();b.refresh();assert.equal(boss.gear,0);assert.equal(boss.star,11);
  assert.equal(b.packs.length,0);assert.equal(boss.packsTaken,6);
  // Drop fresh ordinary packs after the landing pulse.
  b.packs=structuredClone(originals);assert.deepEqual(b.packs,originals);useGear(b,boss);assert.equal(z.hp,z.max);
  // Firing in place after the shield drops is not a walk over the stack.
  b.time=5;boss.protection=0;boss.hp-=100;b.mechAttack(boss);useGear(b,boss);
  assert.deepEqual(b.packs,originals);assert.equal(boss.gear,0);
  assert.equal(b.stats.packShots,0);assert.equal(b.stats.packCasts,0);
  assert.equal(b.events.filter(e=>e.key==='heavy'&&e.boss).length,2);

  // Legacy fields on ordinary packs cannot grant equipment.
  const m=b.spawn(centre,0);b.refresh();
  for(const p of b.packs){b.collectPack(m);assert.ok(p.used)}
  assert.equal(m.star,6);assert.equal(m.gear,0);assert.equal(m.packsTaken,6);
  m.hp-=100;useGear(b,m);
  assert.equal(b.stats.packShots,0);assert.equal(b.stats.packCasts,0);
  assert.deepEqual([m.weapons,m.abilities,m.ammo],[{},{},{}]);
  const expectedWeapons={},expectedAbilities={};
  b.hurtMerc(boss,boss.max*101);
  // Vigor changes the dummy's maximum HP. Reinflate it before firing every item.
  assert.ok(z.max<10000&&z.hp>0);z.hp=z.max=10000;
  const wreck=b.packs.filter(p=>p.mechPack);
  assert.equal(wreck.length,5);
  for(const p of wreck){
    assert.equal(p.inherited,undefined);assert.equal(p.rank,p.shareIndex===1?3:2);
    assert.ok(p.mechPack);b.time=p.ready;
    m.x=p.x;m.y=p.y;b.collectPack(m);
    assert.ok(p.used);
    expectedWeapons[p.weapon]=(expectedWeapons[p.weapon]||0)+1;
    expectedAbilities[p.ability]=(expectedAbilities[p.ability]||0)+1;
  }
  assert.equal(m.star,17);assert.equal(m.gear,5);assert.equal(m.packsTaken,11);
  assert.deepEqual(m.weapons,expectedWeapons);
  assert.deepEqual(m.abilities,expectedAbilities);
  m.ward=0;
  Object.assign(m,centre);
  b.events=[];m.hp-=100;useGear(b,m);
  assert.equal(b.stats.packShots,Object.keys(expectedWeapons).length);
  assert.equal(b.stats.packCasts,Object.keys(expectedAbilities).length);
  assert.equal(b.events.filter(e=>e.key==='heavy'&&e.boss).length,0);
}
console.log('PASS: all 36 equipment pairs alongside primary fire, signature and two class masteries. Stacks, cover, conversion, mech shield, untouched packs and all 12 merc items verified.');
