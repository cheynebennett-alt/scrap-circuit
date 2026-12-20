// Verify actual thrown grenades, including flight, conversion and returns.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mitigation}=require('./sim.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`Expected ${b}, saw ${a}`);
function tick(b,n){for(let i=0;i<n;i++)b.hazards()}
function arena(stars,bandolier=false){
  const b=new Battle(0,false,{},91);
  const wall='#'.repeat(54),row='#'+'.'.repeat(52)+'#';
  b.f=new Field([wall,row,row,row,row,row,wall]);b.units=[];b.started=true;
  b.specRoll=()=>bandolier ? .9 : 0;
  const m=b.spawn({x:90,y:120},7);
  b.promote(m,stars);
  function walker(x){
    const z=b.spawn({x,y:120},0);
    b.hurtMerc(z,z.hp*101);b.turn(z);z.protection=0;
    z.hp=z.max=100000;
    b.refresh();
    return z;
  }
  const a=walker(240),c=walker(272);
  b.events=[];
  assert.ok(b.throwGrenade(m));
  const g=b.grenades[0];
  assert.equal(g.life,4.2);close(g.x,a.x);
  return {b,m,a,c,g,walker};
}
for(const stars of [0,1,3,6,7,10,50,200])for(const bandolier of [false,true]){
  const {b,m,a,c,g,walker}=arena(stars,bandolier);
  const scale=1+stars/10,bonus=stars/(stars+2);
  close(g.radius,(86+(bandolier?20*bonus:0))*scale);
  close(g.damage,(39+(bandolier?0:24*bonus))*scale);
  const justOutside=walker(g.x+g.radius+.1);
  c.x=g.x+g.radius-.1;
  const protectedUnit=walker(287);protectedUnit.protection=2;
  // A promotion or conversion in flight must not re-scale any part.
  b.promote(m,10);b.hurtMerc(m,101*m.max);b.turn(m);b.refresh();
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
  const {b,g,a,c,walker}=arena(10);
  c.x=g.x+170;
  const near=walker(c.x+99),far=walker(c.x+198),beyond=walker(c.x+297);
  tick(b,126);close(c.burn,6);assert.equal(near.burn,0);
  tick(b,15);close(near.burn,4);close(near.burnDamage,6);assert.equal(far.burn,0);
  tick(b,15);close(far.burn,2);close(far.burnDamage,6);
  tick(b,15);assert.equal(beyond.burn,0);
  b.ignite(a,{kind:'flame',star:0});close(a.burn,4.5);close(a.burnDamage,6);
}
// Cinder neutralises fire and solid cover stops both blast and spread.
{
  const {b,a,c,g,walker}=arena(10);
  const wall='#'.repeat(14),row='#'+'.'.repeat(12)+'#';
  b.f=new Field([wall,row,row,'#....#.......#',row,row,wall]);
  Object.assign(g,{x:229,y:161});Object.assign(a,{x:229,y:161});
  Object.assign(c,{x:257,y:133});
  const ember=walker(185);ember.y=185;ember.traits.cinder=1;
  assert.ok(!b.f.visible(g,c));tick(b,141);
  assert.ok(a.burn>0);assert.equal(ember.burn,0);assert.equal(b.stats.cinders,1);
  close(c.hp,c.max);assert.equal(c.burn,0);
}
// A hacked grenade takes its stealer's multiplier once. The returned
// payload burns mercs only and doesn't persist into the zombie form.
{
  const {b,g,a,m,c}=arena(3);
  a.traits.scrap=1;a.star=10;
  g.life-=.7;b.sabotage(a);assert.ok(g.hacked);
  close(g.radius,2*g.baseRadius);close(g.damage,2*g.baseDamage);
  a.star=200;
  tick(b,30);close(m.burn,6);close(m.burnDamage,6);
  const hp=m.hp;tick(b,15);close(hp-m.hp,6*(1-mitigation(m)));
  assert.ok(!a.burn&&!c.burn);close(a.hp,a.max);close(c.hp,c.max);
  b.hurtMerc(m,m.max*101);b.turn(m);b.refresh();m.protection=0;
  tick(b,30);assert.ok(!m.burn);close(m.hp,m.max);
}
console.log('PASS: uncapped incendiary blast, ranked burns, spread, shields, Cinder, cover, sabotage and conversion.');
