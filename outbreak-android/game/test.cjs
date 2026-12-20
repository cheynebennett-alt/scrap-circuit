// No frameworks or network dependencies. Run with node game/test.cjs.
const assert=require('node:assert/strict'), {Battle,STEP}=require('./sim.js');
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
const best=(b,r)=>b.f.floor.reduce((p,q)=>b.covers(q,r).length>b.covers(p,r).length?q:p,b.mercs[0]);
{
 const b=new Battle(),first=best(b,b.startRadius),n=b.covers(first,b.startRadius).length;
 frame(b,1000);assert.equal(b.time,0);assert.equal(b.wave,0);
 assert.equal(b.deploy({x:0,y:0}),false);
 assert.ok(b.deploy(first));assert.equal(b.turning.length,n);assert.equal(b.mercs.length,16-n);
 assert.ok(!b.deploy(first));frame(b,149);assert.equal(b.converted,0);
 frame(b,1);assert.equal(b.converted,n);assert.ok(b.zeds.length);assert.ok(b.ability('surge'));assert.ok(!b.ability('surge'));
 assert.ok(b.ability('rally',first));frame(b,151);assert.equal(b.mark,null);
}
{
 const b=new Battle();b.units=b.units.slice(0,1);b.refresh();
 let m=b.mercs[0],f=b.f;
 const [i,g]=[...f.doors][0], [a,z]=f.edges[i].map(k=>f.center(k));assert.ok(a&&z);
 Object.assign(m,a);assert.ok(!f.visible(a,z));b.packs=[{...z,rank:2,ready:0,life:40}];b.started=true;b.gas=[{x:-500,y:-500,radius:8,life:10}];
 frame(b,140);assert.equal(b.recovered,1);assert.equal(m.star,2);assert.ok(!f.doors.has(i));assert.ok(b.breaches);
}
{
 const b=new Battle();b.started=true;
 b.gas=[{x:-500,y:-500,radius:1,life:100}];
 const radio=b.info[5]*30;
 frame(b,radio-1);assert.equal(b.call,null);frame(b,1);assert.ok(b.call.caller);
 frame(b,90);assert.equal(b.wave,1);assert.equal(b.units.length,22);
 frame(b,radio);assert.equal(b.wave,2);assert.equal(b.units.length,30);
 frame(b,Math.round((b.next-b.time)/STEP));assert.ok(b.call);b.infect(b.call.caller);frame(b,1);assert.equal(b.jams,1);assert.equal(b.call,null);
}
let totals={waves:0,gear:0,pools:0,wins:0,losses:0};
for(let n=0;n<14;n++){
 const stage=n%7,b=new Battle(stage,n%2,{},1000+n);
 const p=best(b,b.startRadius);
 assert.ok(b.deploy(p));
 for(let i=0;i<30*70&&!b.done;i++){
  if(i%30===0&&n%2&&b.mercs.length){
    if(!b.cool.bloom)b.ability('bloom',best(b,b.bloomRadius));
    b.ability('surge');
    if(b.converted>=7)b.mutate('rush');
  }
  frame(b,1);
  assert.ok(b.units.length<=72);
  if(i%20===0)for(let u of b.units)assert.ok(b.f.clear(u.x,u.y,9.99),'Unit inside wall');
 }
 totals.waves+=b.wave;totals.gear+=b.recovered;totals.pools+=b.absorbed;
 if(b.done==='win')totals.wins++;if(b.done==='loss')totals.losses++;
}
assert.ok(totals.waves&&totals.gear&&totals.pools&&totals.wins);
console.log('PASS',connected,'layouts, gas, incubation, pack retrieval through door, repeat waves, radio interruption, rally, surge and 14 battles.',totals);
