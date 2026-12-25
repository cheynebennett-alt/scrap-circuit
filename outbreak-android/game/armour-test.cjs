// Check real hit paths after all reductions. The 99% ceiling applies to the
// sum of the effects, allowing 100% only while a spawn shield is active.
const assert=require('node:assert/strict');
const {Battle,Field,mitigation,rankResistance}=require('./sim.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' expected '+b);
function setup(){
  const b=new Battle(6);
  b.units=[];b.refresh();b.next=Infinity;b.started=true;
  b.f=new Field(['############','#..........#','#..........#','#..........#','############']);
  b.combatRoll=()=>.5;b.specRoll=()=>0;b.evolution=()=>0;b.classRoll=()=>.99;
  return b;
}
function zombie(b,slot,stars){
  const z=b.spawn({x:200,y:120},slot);
  b.promote(z,stars);b.hurtMerc(z,101*z.max);b.turn(z);
  z.protection=0;b.packs=[];b.refresh();return z;
}
for(const n of [0,1,10,100,187,188,189,200,10000]){
  const b=setup(),m=b.spawn({x:230,y:120},1),z=zombie(b,1,n);
  b.promote(m,n);const reduction=Math.min(.99,.05+.005*n);
  for(const u of [m,z]){
    close(mitigation(u),reduction);
    const start=u.hp;
    b.hit(u,50,null,true);
    close(start-u.hp,50*(1-reduction));
    assert.ok(u.hp<start);
  }
  const heavy=b.spawn({x:285,y:120},0);
  b.promote(heavy,n);
  const expected=Math.min(.99,.14*(1+n/10));
  close(mitigation(heavy),expected);
  const hp=heavy.hp;b.hurtMerc(heavy,50);
  close(hp-heavy.hp,50*(1-expected));
  m.ward=2;m.blockFraction=.99;
  const start=m.hp;b.hurtMerc(m,100,.99);
  close(start-m.hp,1);assert.equal(m.ward,0);
  close(mitigation(m),rankResistance(n));
}
{
  const b=setup(),m=b.spawn({x:230,y:120},2),z=zombie(b,0,0);
  b.promote(m,10);z.cd=0;
  const before=m.hp;b.zombie(z);
  close(before-m.hp,.37); // a 37-damage bite against a 99% Bulwark
  assert.equal(b.stats.blocks,1);
  z.cd=0;const hp=m.hp;b.zombie(z);close(hp-m.hp,37*(1-.28));
}
{
  const b=setup(),z=zombie(b,2,187);
  assert.ok(z.traits.shell&&z.genes.plate);
  close(mitigation(z),.99);
  b.frenzy=4;
  const hp=z.hp;b.hit(z,100,null);close(hp-z.hp,1);
  b.hit(z,100,null,true);close(hp-z.hp,2);
}
{
  const b=setup();b.wave=5;
  b.packs=[{x:100,y:120,rank:195,life:1,ready:30}];
  const pending=b.packs[0];
  const boss=b.spawnMech();assert.equal(boss.star,6);
  assert.equal(b.packs.length,0);assert.ok(pending.used);assert.equal(pending.rank,195);
  close(mitigation(boss),.08);
  b.promote(boss,194);const hp=boss.hp;b.refresh();
  assert.equal(boss.star,200);close(mitigation(boss),.99);
  b.hurtMerc(boss,100);close(boss.hp,hp);
  boss.protection=0;
  // Conditional blast armour, an active ward and veteran armour stack.
  boss.ward=1;boss.blockFraction=.98;b.hurtMerc(boss,100,.99);close(hp-boss.hp,1);
  b.cloud(boss,12,1,false,0,100);
  for(let i=0;i<6;i++)b.gasStep();
  close(hp-boss.hp,2);
}
console.log('PASS: combined 99% cap on bites, shots, gas, wards, plate, Frenzy and mechs. Spawn immunity remains separate.');
