// Run with node game/health-test.cjs. All timings use the game's fixed simulation step.
const assert = require('node:assert/strict');
const {Battle, STEP} = require('./sim.js');
const ticks = seconds => Math.round(seconds/STEP);
function advance(b, n) {
  for (let i=0;i<n;i++) b.step();
}
function fixture(...kinds) {
  const b = new Battle(4);
  const selected = kinds.map(([kind,rank]) => {
    const m = b.mercs.find(u => u.kind===kind && u.star===rank);
    assert.ok(m,'Missing '+kind+' rank '+rank);
    return m;
  });
  b.units = selected;
  b.units.forEach((m,i)=>Object.assign(m,b.f.floor[i]));
  b.refresh();
  return b;
}
const basic=['rifle',0], ranked=['rifle',1], heavy=['heavy',0];

{
  const b=fixture(ranked,heavy);
  for(const u of b.mercs)u.protection=3;
  assert.equal(b.deploy(b.mercs[0]),false,'Shielded units cannot seed the horde');
  assert.ok(!b.started && !b.gas.length);
}

{
  const b=fixture(basic,ranked,heavy),[m,v,h]=b.mercs;
  assert.equal(m.hp,100);
  assert.ok(v.hp>100 && h.hp>100);
  assert.ok(b.deploy(v));
  assert.ok(!b.deploy(m));
  assert.ok(b.mercs.every(u=>u.hp===u.max));
  advance(b,ticks(.2)-1);
  assert.ok(b.mercs.every(u=>u.hp===u.max));
  assert.ok(!b.turning.length && !b.packs.length && !b.zeds.length);
  advance(b,1);
  assert.equal(b.mercs.length,0);
  assert.deepEqual(b.turning,[m,v,h]);
  assert.ok(b.turning.every(u=>u.hp===0&&u.incubate===5));
  assert.equal(b.packs.length,3);
  assert.ok(!b.zeds.length && !b.done);
  advance(b,ticks(4)-ticks(.2));
  assert.equal(b.gas.length,0);
  assert.equal(b.packs.length,3);
  assert.equal(b.bitten,3);
}

{
  const b = fixture(basic), m = b.mercs[0];
  assert.ok(b.deploy(m));
  advance(b,ticks(.2));
  assert.equal(m.hp,0);
  advance(b,ticks(5)-1);
  assert.equal(b.converted,0);
  assert.equal(m.team,'merc');
  assert.ok(m.incubate>0 && !b.done);
  advance(b,1);
  assert.equal(m.team,'zombie');
  assert.equal(m.hp,m.max);
  assert.ok(m.hp>0);
  assert.equal(b.converted,1);
  assert.equal(b.done,'win');
}

{
  // A merc can move out before a pulse. Closed doors block even a lethal dose.
  const b = new Battle();
  const m = b.mercs.find(u=>u.kind==='rifle' && !u.star);
  b.units=[m];
  b.refresh();
  const door=[...b.f.doors.keys()][0];
  const [near,far]=b.f.edges[door].map(i=>b.f.center(i));
  assert.ok(Math.hypot(far.x-near.x,far.y-near.y)<b.startRadius && !b.f.visible(near,far));
  Object.assign(m,near);
  assert.ok(b.deploy(near));
  Object.assign(m,b.f.floor.at(-1));
  advance(b,ticks(1));
  assert.equal(m.hp,m.max);
  Object.assign(m,far);
  advance(b,ticks(1));
  assert.equal(m.hp,m.max);
  b.f.doors.delete(door);
  advance(b,ticks(.2));
  assert.equal(m.hp,0);
  assert.ok(m.incubate===5 && b.packs.length===1 && !b.converted);
}

{
  const b = fixture(basic,heavy), [m,z]=b.mercs;
  b.started=true;
  b.hurtMerc(z,101*z.hp);
  b.turn(z);z.protection=0; // Exercise bites and death gas after protection.
  b.refresh();
  z.x=m.x+21;
  const previous=b.packs.length;
  z.cd=0;
  b.zombie(z);
  assert.ok(m.hp>0 && m.hp<m.max && z.cd>0);
  assert.ok(!m.incubate && b.mercs.includes(m));
  assert.equal(b.packs.length,previous);
  const wound=m.hp;
  b.zombie(z);
  assert.equal(m.hp,wound,'Bites must respect attack cooldown');
  m.cd=0;
  b.merc(m);
  assert.ok(z.hp<z.max,'A wounded merc must still fight back');
  for(let i=0;i<10 && m.hp>0;i++){
    z.cd=0;
    b.zombie(z);
  }
  assert.equal(m.hp,0);
  assert.equal(m.incubate,5);
  assert.equal(b.packs.length,previous+1);
  advance(b,ticks(1));
  const left=m.incubate;
  b.hurtMerc(m,1000);
  assert.equal(m.incubate,left,'Further damage must not reset the countdown');
  assert.equal(m.hp,0);
  assert.equal(b.packs.length,previous+1,'Drop gear only once');
}

for(const source of ['bloom','carrier']){
  const b=fixture(basic,['flame',0]), [m,z]=b.mercs;
  b.started=true;
  if(source==='bloom'){
    b.cool.bloom=0;
    assert.ok(b.ability('bloom',m));
  }else{
    b.hurtMerc(z,101*z.hp);
    b.turn(z);z.protection=0; // Exercise bites and death gas after protection.
    b.refresh();
    b.hit(z,1e6,null);
  }
  // Hold position here to measure all pulses. A free merc can escape a death cloud.
  b.retreat=()=>{};
  assert.equal(b.gas.length,1);
  assert.equal(m.hp,100);
  advance(b,ticks(1));
  assert.equal(m.hp,100-25*.95);
  assert.ok(!m.incubate);
  advance(b,ticks(source==='bloom'?2.2:1.6));
  assert.equal(m.hp,100-(source==='bloom'?80:65)*.95);
  assert.ok(!m.incubate);
}

{
  // A survivor leaves the Carrier's cloud once the attacker falls.
  const b=fixture(basic,['flame',0]), [m,z]=b.mercs;
  b.started=true;
  b.hurtMerc(z,101*z.hp);b.turn(z);z.protection=0;b.refresh();
  b.hit(z,1e6,null);
  const p={x:m.x,y:m.y};
  advance(b,ticks(.2));
  assert.equal(m.order,'retreat');
  assert.ok(Math.hypot(m.x-p.x,m.y-p.y)>0);
  advance(b,ticks(2.4));
  assert.ok(m.hp>35 && m.hp<100);
}

{
  // Combining pre-existing damage with gas should cause one defeat at exactly zero HP.
  const b=fixture(basic), m=b.mercs[0];
  b.started=true;
  b.hurtMerc(m,81.75/.95);
  b.cool.bloom=0;
  assert.ok(b.ability('bloom',m));
  advance(b,ticks(.6));
  assert.equal(m.hp,4);
  assert.ok(!m.incubate && !b.packs.length);
  advance(b,ticks(.2));
  assert.equal(m.hp,0);
  assert.equal(m.incubate,5);
  advance(b,ticks(3));
  assert.ok(Math.abs(m.incubate-2)<1e-6);
  assert.equal(b.packs.length,1);
}
console.log('PASS: merc HP, timed opening gas, cover, bite cooldown, Bloom, carrier gas, gear drops and five-second conversion.');

// Hold mutations constant to measure the per-star slopes independently of
// random rolls. Fallout and Rupture modify the base before rank is applied.
for(const slot of [7,13])for(const level of [0,1,2,6,7,10,20,200])for(const enhanced of [false,true]){
  const b=new Battle(0,false,{},500+level),z=b.spawn(b.f.floor[0],slot);
  b.units=[z];b.promote(z,level*2);b.hurtMerc(z,101*z.max);b.turn(z);z.protection=0;b.refresh();
  assert.equal(z.star,level);z.genes={};z.traits={};
  if(enhanced){z.genes.fallout=2;z.traits.rupture=2}
  b.hit(z,101*z.max,null);
  assert.equal(b.gas.length,1);
  const g=b.gas[0],bomber=slot===7,scale=1+level/10;
  const baseRadius=bomber?(enhanced?114:78):(enhanced?90:66);
  const baseTime=bomber?(enhanced?2.6:2):2.6;
  assert.ok(g.residue&&!g.opening);
  assert.ok(Math.abs(g.radius-baseRadius*scale)<1e-8);
  assert.ok(Math.abs(g.damage-(bomber?2:5)*scale)<1e-8);
  assert.ok(Math.abs(g.max-baseTime*scale)<1e-8);
  const lifetime=Math.ceil(g.max/STEP-1e-7);
  for(let i=0;i<lifetime-1;i++)b.gasStep();
  assert.equal(b.gas.length,1);b.gasStep();
  assert.equal(b.gas.length,0);
}
console.log('PASS: Carrier and Plague Bomber cloud radius, damage and lifetime through 200 stars with and without upgrades.');
