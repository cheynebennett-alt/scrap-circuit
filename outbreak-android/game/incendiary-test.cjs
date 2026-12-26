// Verify actual thrown grenades, including flight, conversion and death drops.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mitigation}=require('./sim.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`Expected ${b}, saw ${a}`);
function tick(b,n){for(let i=0;i<n;i++)b.hazards()}
function arena(stars,bandolier=false){
  const b=new Battle(0,false,{},91);
  const wall='#'.repeat(100),row='#'+'.'.repeat(98)+'#';
  b.f=new Field([wall,row,row,row,row,row,wall]);b.units=[];b.started=true;
  const value=bandolier ? .4 : .2,opening=[value,0,.99];
  b.specRoll=()=>opening.shift()??value; // One grenade perk, then shield and suppress before repeats.
  const m=b.spawn({x:90,y:120},0);
  b.promote(m,stars);
  function leaper(x){
    const z=b.spawn({x,y:120},1);
    b.hurtMerc(z,z.hp*101);b.turn(z);z.protection=0;
    z.hp=z.max=100000;
    b.refresh();
    return z;
  }
  const a=leaper(240),c=leaper(272);
  b.events=[];
  assert.ok(b.throwGrenade(m));
  const g=b.grenades[0];
  assert.equal(g.life,4.2);close(g.x,a.x);
  return {b,m,a,c,g,leaper};
}
for(const stars of [0,1,3,6,7,10,50,200])for(const bandolier of [false,true]){
  const {b,m,a,c,g,leaper}=arena(stars,bandolier);
  const scale=1+stars/10,rolls=stars?1+Math.floor(Math.log2(stars)):0,bonus=rolls?1/3:0,amp=1+Math.max(0,rolls-3)*.1;
  close(g.radius,(86+(bandolier?20*bonus:0))*scale*amp);
  close(g.damage,(39+(bandolier?0:24*bonus))*scale*amp);
  const justOutside=leaper(g.x+g.radius+.1);
  c.x=g.x+g.radius-.1;
  const protectedUnit=leaper(287);protectedUnit.protection=2;
  // A promotion or conversion in flight must not re-scale any part.
  b.promote(m,10);b.hurtMerc(m,101*m.max);
  // The new death grenade resolves separately from the one in flight.
  const death=b.grenades.find(p=>p.death);
  assert.ok(death&&death.owner===m&&death.life===1.6);
  assert.ok(death.radius>g.radius&&death.damage>g.damage);
  b.grenades=[g];b.turn(m);b.refresh();
  tick(b,125);assert.equal(a.burn,0);close(a.hp,a.max);
  tick(b,1);assert.equal(b.grenades.length,0);
  close(a.max-a.hp,g.damage*(1-mitigation(a)));
  close(a.burnDamage,3*scale);close(a.burn,3*scale);close(c.burn,3*scale);
  close(justOutside.hp,justOutside.max);assert.equal(justOutside.burn,0);
  close(protectedUnit.hp,protectedUnit.max);assert.equal(protectedUnit.burn,0);
  const hp=a.hp;
  tick(b,14);close(a.hp,hp);
  tick(b,1);close(hp-a.hp,3*scale*(1-mitigation(a)));
  close(justOutside.burn,2*scale);close(justOutside.burnDamage,a.burnDamage);
  tick(b,Math.round(3*scale/STEP)-16);assert.ok(a.burn>0);
  tick(b,1);close(a.burn,0);
}
// A rank-10 blast crosses the old cap. Its fire spreads 100 units per
// hop with the original pulse, dropping to four then two seconds.
{
  const {b,g,a,c,leaper}=arena(10);
  c.x=g.x+g.radius-1;
  const near=leaper(c.x+99),far=leaper(c.x+198),beyond=leaper(c.x+297);
  tick(b,126);close(c.burn,6);assert.equal(near.burn,0);
  tick(b,15);close(near.burn,4);close(near.burnDamage,6);assert.equal(far.burn,0);
  tick(b,15);close(far.burn,2);close(far.burnDamage,6);
  tick(b,15);assert.equal(beyond.burn,0);
  b.ignite(a,{kind:'heavy',star:0});close(a.burn,4.5);close(a.burnDamage,6);
}
// Solid cover stops both blast and spread.
{
  const {b,a,c,g,leaper}=arena(10);
  const wall='#'.repeat(14),row='#'+'.'.repeat(12)+'#';
  b.f=new Field([wall,row,row,'#....#.......#',row,row,wall]);
  Object.assign(g,{x:229,y:161});Object.assign(a,{x:229,y:161});
  Object.assign(c,{x:257,y:133});

  assert.ok(!b.f.visible(g,c));tick(b,141);
  assert.ok(a.burn>0);
  close(c.hp,c.max);assert.equal(c.burn,0);
}
// A death grenade uses the defeated gunner's rank, even with an active
// reload. It fires exactly once at their feet and confers no posthumous XP.
for(const stars of [0,10,200]){
  const {b,m,c,a}=arena(stars);
  c.protection=2;
  a.x=m.x+30;
  b.hurtMerc(m,m.max*101);b.hurtMerc(m,m.max*101);
  assert.equal(m.incubate,5);assert.equal(b.stats.deathGrenades,1);
  assert.equal(b.grenades.length,2);
  const g=b.grenades.find(x=>x.death);
  assert.equal(g.owner,m);assert.equal(g.x,m.x);assert.equal(g.y,m.y);
  close(g.radius,86*(1+stars/10)*(1+Math.max(0,Math.floor(Math.log2(stars))-2)/10));close(g.max,1.6);
  tick(b,47);close(a.hp,a.max);
  tick(b,1);assert.equal(b.grenades.length,1);assert.ok(!b.grenades[0].death);
  close(a.max-a.hp,g.damage*(1-.55*30/g.radius)*(1-mitigation(a)));
  close(a.burn,3*(1+stars/10));close(c.hp,c.max);
  a.hp=.01;tick(b,15);assert.ok(a.dead);
  assert.equal(m.star,stars);assert.equal(m.kills,0);
}
console.log('PASS: Heavy Gunner throws, death grenades, conversion, ranked fire, spread, shields and cover.');
