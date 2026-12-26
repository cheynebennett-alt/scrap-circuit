// No frameworks or network dependencies. Run with node game/test.cjs.
const assert=require('node:assert/strict'), {Battle,STEP,phasesThrough,bodyGap}=require('./sim.js');
let connected=0;
for(let seed=0;seed<40;seed++)for(let i=0;i<7;i++)for(let landscape of [false,true]){
  const b=new Battle(i,landscape,{},seed),f=b.f;
  let d=f.field(f.cell(f.exits[0]));
  for(let p of [...f.exits,...f.floor])assert.ok(d[f.cell(p)]<9999,'Unreachable tile');
  for(let u of b.units)assert.ok(f.clear(u.x,u.y));
  assert.equal(new Set(b.units.map(u=>f.cell(u))).size,b.units.length);
  connected++;
}
const frame=(b,n)=>{for(let i=0;i<n;i++){b.step();b.events.length=0}};
function best(b,r){
 let tile,score=0;
 for(const p of b.f.floor){
  const inRange=b.covers(p,r);
  // Prefer a cluster that will actually seed the horde.
  const count=b.started?inRange.length:inRange.filter(u=>b.willTurn(u)).length;
  const value=count*100+inRange.length;
  if(count && value>score){tile=p;score=value}
 }
 assert.ok(tile,'No valid gas target');
 return tile;
}
{
 const b=new Battle(),first=best(b,b.startRadius);
 frame(b,1000);assert.equal(b.time,0);assert.equal(b.wave,0);
 assert.equal(b.deploy({x:0,y:0}),false);
 assert.ok(b.deploy(first));assert.equal(b.turning.length,0);assert.equal(b.mercs.length,16);
 assert.ok(!b.deploy(first));assert.ok(!b.ability('frenzy'));
 frame(b,Math.round(5/STEP));assert.equal(b.converted,0);
 for(let i=0;i<Math.round(10/STEP)&&!b.converted;i++)frame(b,1);
 assert.ok(b.zeds.length);assert.ok(b.ability('frenzy'));assert.ok(!b.ability('frenzy'));
 assert.ok(b.ability('golem',first));frame(b,151);assert.equal(b.frenzy,0);
}
{
 const b=new Battle();b.units=b.units.slice(0,1);b.refresh();
 let m=b.mercs[0],f=b.f;
 const [i,g]=[...f.doors][0], [a,z]=f.edges[i].map(k=>f.center(k));assert.ok(a&&z);
 Object.assign(m,a);assert.ok(!f.visible(a,z));b.packs=[{...z,rank:2,ready:0,life:40}];b.started=true;b.gas=[{x:-500,y:-500,radius:8,life:10}];
 frame(b,140);assert.equal(b.recovered,1);assert.equal(m.star,1);assert.ok(!f.doors.has(i));assert.ok(b.breaches);
}
{
 const b=new Battle();b.started=true;
 b.gas=[{x:-500,y:-500,radius:1,life:100}];
 const radio=b.info[5]*30;
 frame(b,radio-1);assert.equal(b.call,null);frame(b,1);assert.ok(b.call.caller);
 frame(b,90);assert.equal(b.wave,1);assert.equal(b.units.length,22);
 frame(b,radio);assert.equal(b.wave,2);assert.equal(b.units.length,30);
 frame(b,Math.round((b.next-b.time)/STEP));assert.ok(b.call);
 const caller=b.call.caller;
 b.hurtMerc(caller,1);frame(b,1);assert.equal(b.call.caller,caller);assert.equal(b.jams,0);
 b.hurtMerc(caller,2*caller.hp);frame(b,1);assert.equal(b.jams,1);assert.equal(b.call,null);
}
// Exercise every map and both orientations using the live shared path.
for(const active of [false,true]){
 const count=active?42:14;
 const totals={waves:0,gear:0,pools:0,wins:0,losses:0,leaps:0,thralls:0};
 for(let n=0;n<count;n++){
  const stage=n%(active?6:7),b=new Battle(stage,n%2,{},1000+n,true);
  const p=best(b,b.startRadius);
  assert.ok(b.deploy(p));
  for(let i=0;i<30*70&&!b.done;i++){
   if(i%30===0&&(active||n%2)&&b.mercs.length){
     if(!b.cool.wither){
       const m=b.mercs.filter(u=>b.willTurn(u)&&!u.virus).sort((a,c)=>c.star-a.star)[0];
       if(m)b.ability('wither',m);
     }
     if(!b.cool.golem&&b.zeds.length)b.ability('golem',b.zeds[0]);
     b.ability('frenzy');
   }
   while(b.offer)assert.ok(b.chooseEvolution(b.offer.ids[(n+b.evolutionPath.length)%3]));
   frame(b,1);assert.ok(b.units.length<=72);
   if(i%20===0)for(const [j,u] of b.units.entries()){
     assert.ok(b.f.clear(u.x,u.y,9.99),'Unit inside wall');
     for(let k=0;k<j;k++){
       const v=b.units[k];
       if(!phasesThrough(u,v))assert.ok(Math.hypot(u.x-v.x,u.y-v.y)+1e-5>=bodyGap(u,v));
     }
   }
  }
  totals.leaps+=b.stats.pounces;totals.thralls+=b.stats.summons;
  totals.waves+=b.wave;totals.gear+=b.recovered;totals.pools+=b.absorbed;
  if(b.done==='win')totals.wins++;if(b.done==='loss')totals.losses++;
 }
 assert.ok(totals.waves&&totals.gear&&totals.pools&&totals.leaps&&totals.thralls);
 console.log('PASS',count,active?'active campaigns':'mixed battles',JSON.stringify(totals));
 if(active)assert.ok(totals.wins,'Live horde must be able to win without lab upgrades');
}
console.log('PASS',connected,'layouts, gas, incubation, pack retrieval through door, repeat waves, radio interruption, Blood Golem, Wither and Frenzy.');

require('./commands-test.cjs');
require('./phasing-test.cjs');
require('./witch-test.cjs');
require('./rewards-test.cjs');
require('./collision-test.cjs');
require('./health-test.cjs');
require('./evolution-test.cjs');
require('./merc-test.cjs');
require('./random-test.cjs');
require('./class-test.cjs');
require('./protection-test.cjs');
require('./duel-test.cjs');
require('./durability-test.cjs');
require('./movement-test.cjs');
require('./signature-test.cjs');
require('./tactics-test.cjs');
require('./growth-test.cjs');
require('./mech-test.cjs');
require('./walkover-test.cjs');
require('./rate-test.cjs');
require('./armour-test.cjs');
require('./gear-test.cjs');
require('./mastery-test.cjs');
require('./salvage-test.cjs');
require('./power-test.cjs');
require('./relay-test.cjs');
require('./ammo-test.cjs');
require('./ballistics-test.cjs');
require('./avoidance-test.cjs');

require('./incendiary-test.cjs');

require('./choice-test.cjs');
require('./powers-test.cjs');
require('./rank-test.cjs');

require('./cqc-test.cjs');
require('./ai-test.cjs');
require('./field-test.cjs');
require('./permanent-test.cjs');
require('./gold-test.cjs');

require('./inheritance-test.cjs');
require('./wave-test.cjs');

require('./boss133-test.cjs');
require('./class133-test.cjs');
require('./dominion-test.cjs');
