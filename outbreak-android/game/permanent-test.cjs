// Lockdown shares must pay out exactly once, including all remainders.
const assert=require('node:assert/strict');
const {Battle,STEP,mechShares,evolutionCount}=require('./sim.js');
for(let rank=1;rank<=10003;rank++){
  for(let sites=1;sites<=5;sites++){
    const shares=mechShares(rank,sites);
    assert.equal(shares.length,Math.min(sites,rank));
    assert.ok(shares.every(x=>Number.isInteger(x)&&x>0));
    assert.equal(shares.reduce((a,c)=>a+c,0),rank);
    assert.ok(Math.max(...shares)-Math.min(...shares)<=1);
  }
}
for(const wide of [false,true]){
  const b=new Battle(6,wide,{},119,true);
  b.started=true;b.units=[];b.refresh();b.next=Infinity;
  const ground=b.f.floor;
  b.wave=5;
  // Eight real drops from turning Mercs. One zombie dies to create essence.
  for(let i=0;i<8;i++){
    const m=b.spawn(ground[i],1,0,'scout');b.hurtMerc(m,m.max*200);
    if(!i){b.turn(m);m.protection=0;b.hit(m,m.max*200,null)}
  }
  assert.equal(b.packs.length,8);assert.equal(b.pools.length,1);
  const essence=b.pools[0],ordinary=[...b.packs];
  b.units=[];b.refresh();
  const first=b.spawnMech();
  assert.equal(first.star,13);assert.equal(first.packsTaken,8);
  assert.ok(ordinary.every(p=>p.used));assert.equal(b.packs.length,0);
  first.protection=0;b.hurtMerc(first,first.max*200);
  const shares=b.packs.slice();
  assert.deepEqual(shares.map(p=>p.rank),[3,3,3,2,2]);
  assert.deepEqual(b.events.find(e=>e.key==='wreck').packs.map(p=>p.rank),[3,3,3,2,2]);
  const m=b.spawn(ground[17],1,0,'medic');b.hurtMerc(m,m.max*200);
  const fresh=b.packs.at(-1);
  assert.ok(!fresh.mechPack);assert.equal(fresh.rank,1);
  // Keep a single conversion in progress to isolate the live clock from
  // attackers, collectors and wave spawns for twenty minutes.
  b.endless=false;b.units=[m];b.refresh();m.incubate=1300;b.events=[];
  const trap={...ground[9],arm:0,life:1};b.traps.push(trap);
  for(let tick=0;tick<1200/STEP;tick++)b.step();
  assert.equal(b.time,1200);assert.equal(b.traps.length,0);
  assert.deepEqual(b.packs,[...shares,fresh]);assert.deepEqual(b.pools,[essence]);
  for(const p of [...b.packs,essence])assert.ok(!p.used&&p.life===Infinity);
  // Gold still on the floor counts toward a later arrival, even after
  // twenty minutes. Recover every star from its new five-way split.
  b.endless=true;b.wave=10;b.units=[];b.refresh();const next=b.spawnMech();
  assert.ok(fresh.used&&shares.every(p=>p.used));assert.equal(next.star,24);
  assert.equal(next.gear,5);assert.equal(next.packsTaken,6);
  assert.equal(b.stats.packsConsumed,14);assert.deepEqual(b.packs,[]);
  assert.equal(b.pools[0],essence);assert.ok(!essence.used);
  next.protection=0;b.hurtMerc(next,next.max*200);
  assert.deepEqual(b.packs.map(p=>p.rank),[5,5,5,5,4]);
  b.time=b.packs[0].ready;
  const carrier=b.spawn(ground[45],1,0,'medic');b.refresh();
  let paid=0;
  for(const p of b.packs){
    carrier.x=p.x;carrier.y=p.y;
    b.collectPack(carrier);b.collectPack(carrier);paid+=p.rank;
    assert.ok(p.used);assert.equal(carrier.star,paid);
    assert.equal(carrier.upgrades.length,evolutionCount(paid));
  }
  assert.equal(carrier.star,24);assert.equal(carrier.gear,5);
  assert.equal(next.star,24);assert.equal(b.recovered,5);
}
console.log('PASS: 50,015 exact level splits. Two 20-minute clocks preserved every pack and essence puddle. No duplicate payouts.');
