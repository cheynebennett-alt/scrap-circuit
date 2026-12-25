// Run with node game/protection-test.cjs. Exercise the fixed-step simulation.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mitigation}=require('./sim.js');
const ticks=(b,n)=>{for(let i=0;i<n;i++)b.step()};
function arena(){
  const b=new Battle();
  b.f=new Field(['############','#..........#','#..........#','#..........#','############']);
  b.units=[];b.refresh();b.started=true;
  b.evolution=()=>0; // No random leaps, vents or chain hits in timing checks.
  return b;
}
const at=x=>({x,y:120});
function turn(b,u){
  b.hurtMerc(u,101*u.hp);b.turn(u);b.refresh();b.packs=[];
  return u;
}

// Stagger real incubations. Protection starts at conversion and ends exactly
// three simulated seconds later, regardless of when the next merc turns.
{
  const b=arena(),m=b.spawn(at(155),0),witch=b.spawn(at(180),4),other=b.spawn(at(465),0);
  b.refresh();
  assert.ok(b.mercs.every(u=>!u.protection));
  b.hurtMerc(witch,101*witch.hp);b.packs=[];
  ticks(b,30);b.hurtMerc(other,101*other.hp);b.packs=[];
  ticks(b,119);assert.equal(b.zeds.length,0);
  b.step();assert.equal(witch.protection,3);
  ticks(b,30);assert.equal(other.protection,3);
  assert.ok(Math.abs(witch.protection-2)<1e-6);
  ticks(b,59);
  assert.ok(witch.protection>0 && witch.protection<=STEP+1e-6);
  assert.ok(!m.weak && m.hp===m.max && witch.hp===witch.max);
  assert.ok(!b.events.some(e=>['rifle','heavy','sniper','hit','hex'].includes(e.key)));
  Object.assign(witch,at(m.x+20),{y:m.y});
  b.step();
  assert.equal(witch.protection,0);
  assert.ok(m.hp<m.max && witch.hp<witch.max && m.weak>0,'Both sides can attack on tick 90');
  assert.ok(Math.abs(other.protection-1)<1e-6);
}

// A real call through all four doors. The timer includes the entry animation,
// and finding a star pack cannot restart or cancel protection.
{
  const b=new Battle(),initial=b.units.length;
  b.started=true;b.next=0;b.cloud({x:-500,y:-500},1,30);
  b.step();ticks(b,90);
  const arrivals=b.mercs.slice(initial);
  assert.equal(arrivals.length,6);
  assert.equal(new Set(arrivals.map(u=>b.f.cell(u.entry))).size,4);
  assert.ok(arrivals.every(u=>u.protection===3));
  const m=arrivals[0],target=arrivals.at(-1);
  b.packs.push({x:m.x,y:m.y,life:10,ready:0,rank:3});
  b.cloud(target,18,4,true,1);
  ticks(b,89);
  assert.equal(m.gear,0);assert.equal(m.packsTaken,1);assert.equal(m.star,1);
  assert.ok(arrivals.every(u=>!u.entry&&u.protection>0&&u.hp===u.max));
  b.hurtMerc(m,1e6);
  assert.ok(!m.incubate && !target.chill && target.slow<=0);
  // Freeze triage for a tick so the roster's nearby Medic cannot erase
  // the very pulse being measured on the expiration frame.
  for(const a of b.mercs)if(a.kind==='medic')a.medicCD=a.triageCD=a.fieldCD=1;
  b.step();
  assert.ok(arrivals.every(u=>u.protection===0));
  assert.equal(target.hp,target.max-5*(1-mitigation(target)),'Only the gas pulse at expiry applies');
}

// A fresh zombie can walk to essence and evolve without becoming a target.
{
  const b=arena(),m=b.spawn(at(355),0),z=turn(b,b.spawn(at(100),4));
  b.stance='feed';b.pools.push({...at(174),life:10,ready:0,rank:2});
  ticks(b,35);
  assert.equal(b.absorbed,0,'The Witch is still outside pickup range');
  ticks(b,10);
  assert.ok(z.x>130 && b.absorbed===1 && z.star===1 && z.protection>0);
  assert.equal(z.hp,z.max);
  assert.equal(Object.values(z.genes).reduce((a,n)=>a+n,0),1);
  b.pools.push({...at(z.x),life:10,ready:0,rank:200});
  ticks(b,1);
  assert.ok(b.absorbed===2 && z.star===2 && z.protection>0);
  assert.equal(Object.values(z.genes).reduce((a,n)=>a+n,0),2);

  b.hit(z,1e6,m);b.ignite(z,m);
  b.grenades.push({x:z.x,y:z.y,life:STEP,max:1,radius:86,damage:100,owner:m});
  b.traps.push({x:z.x,y:z.y,life:10,arm:0,rank:1,owner:m,frost:true,r:62,damage:9});
  b.step();
  assert.ok(!z.dead && z.hp===z.max && !z.burn && z.slow<=0);
  assert.ok(!b.stats.cinders && !b.stats.hacks && b.traps[0].life>0);
}

// A protected neighbour must neither power a shock nor shield another target.
{
  const b=arena(),m=b.spawn(at(100),0),z=turn(b,b.spawn(at(490),0)),ally=turn(b,b.spawn(at(454),0));
  ticks(b,90);assert.equal(z.protection,0);
  Object.assign(z,at(386));Object.assign(ally,at(425));
  b.grenades=[];m.grenadeCD=100;
  const fresh=turn(b,b.spawn(at(122),4)),r=b.spawn(at(144),0,1);
  b.refresh();b.mutation='overcharge';b.ability('frenzy');
  assert.ok(!b.stats.arcs && m.hp===m.max);
  Object.assign(z,at(170),{cd:0});
  m.cd=0;b.merc(m);
  assert.ok(z.hp<z.max && fresh.hp===fresh.max,'Shooter ignores a nearer protected zombie');
  Object.assign(z,at(133),{cd:0});Object.assign(m,at(103));
  b.zombie(z);
  assert.ok(m.hp<m.max && r.hp===r.max,'Biter ignores a nearer protected merc');
  r.star=4;r.build=r.cd=0;r.kind='scout';b.merc(r);
  assert.ok(!r.firing && !b.stats.traps && !b.stats.ignited);
  b.cool.frenzy=0;assert.ok(!b.ability('frenzy'),'No recasting while active');
  b.frenzy=0;assert.ok(b.ability('frenzy'));
  assert.ok(b.stats.arcs===1 && r.hp===r.max);
  Object.assign(z,at(278));Object.assign(ally,at(310));
  Object.assign(r,at(130),{kind:'heavy',cd:0});
  b.merc(r);
  assert.ok(!r.firing && !b.grenades.length,'Arrivals cannot throw grenades at a cluster');
  Object.assign(m,at(108),{kind:'heavy',cd:0,grenadeCD:0});
  b.merc(m);
  assert.equal(b.grenades.length,1,'An active Heavy Gunner can hit the same cluster');
}
console.log('PASS: three-second conversion and wave protection, combat resumption, pickups, hazards and mixed targets.');
