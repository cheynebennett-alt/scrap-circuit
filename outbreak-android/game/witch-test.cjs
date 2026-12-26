// Exercise the Witch at the same 30 Hz as play, with live turn and reward paths.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,bodyGap,mitigation}=require('./sim.js');
const pos=(x,y=120)=>({x,y});
function arena(wall=false,shared=true){
  const b=new Battle(0,false,{},78,shared);
  b.f=new Field(['############','#..........#',wall?'#...#......#':'#..........#','#..........#','############']);
  b.units=[];b.started=true;b.next=Infinity;b.refresh();
  const merc=(x,y,kind='scout')=>b.spawn(pos(x,y),0,0,kind);
  const witch=merc(120,120,'medic');witch.hp=0;b.turn(witch);b.refresh();
  witch.angle=0;
  return {b,witch,merc};
}
const essence=(x,y=120)=>({...pos(x,y),ready:0,life:32,rank:1});
const summon=b=>b.units.filter(u=>u.summoned&&!u.dead);
const cast=(b,w)=>{w.protection=0;b.witch(w);b.refresh()};
const pulse=b=>{b.auras();b.necroticStep()};
for(const shared of [false,true]){
  // A Thrall has no class genes or innate trait to announce on pickup.
  const {b,witch:w}=arena(false,shared);
  cast(b,w);const [t]=summon(b);
  for(let n=1;n<=2;n++){
    b.pools.push(essence(t.x,t.y));b.zombie(t);
    assert.equal(t.star,n);assert.equal(b.absorbed,n);
    assert.ok(b.events.some(e=>e.key==='pickup'&&e.msg==='ESSENCE +1★'));
    if(shared)assert.ok(b.chooseEvolution(b.offer.ids[0]));
  }
}
{
  const {b,witch:w,merc}=arena();
  const m=merc(474);m.cd=50;b.refresh();
  const initial=[b.score,b.converted,b.chain,b.bitten,b.packs.length];
  b.witch(w);assert.equal(summon(b).length,0,'No casting in spawn protection');
  w.protection=0;b.step();
  const [t]=summon(b);
  assert.ok(t&&t.team==='zombie'&&t.star===0&&t.witchId===w.id);
  assert.equal(b.stats.summons,1);assert.ok(w.summonCD>0);
  assert.deepEqual([b.score,b.converted,b.chain,b.bitten,b.packs.length],initial);
  assert.ok(b.events.some(e=>e.key==='summon'));
  assert.equal(b.offer,null);assert.equal(b.zeds.length,2);
  assert.ok(Math.hypot(w.x-t.x,w.y-t.y)>=bodyGap(t,w)-1e-6);
  // A summoned unit that earns levels can still never award Merc stars.
  b.promoteZombie(t,7);while(b.offer)assert.ok(b.chooseEvolution(b.offer.ids[0]));
  assert.equal(t.evolvedThrough,3);assert.equal(t.star,7);
  const stars=m.star,before=m.kills;
  b.hit(t,200*t.max,m);b.hit(t,200*t.max,m);
  assert.ok(t.dead);assert.equal(m.star,stars);assert.equal(m.kills,before+1);
  assert.deepEqual(b.pools.map(p=>p.rank),[1]);
  const p=b.pools[0];
  b.refresh();b.witch(w);assert.ok(!p.used);
  b.time=p.ready;b.witch(w);assert.ok(p.used);
  assert.equal(w.star,0);assert.equal(b.absorbed,0);assert.equal(b.stats.pools,1);
  assert.equal(b.necrotic.length,1);assert.ok(w.poolCD>0);
  b.witch(w);assert.equal(b.necrotic.length,1);
}
{
  const {b,witch:w,merc}=arena();
  const ally=merc(156);cast(b,w);w.summonCD=0;cast(b,w);
  w.summonCD=0;cast(b,w);assert.equal(summon(b).length,2);
  for(const u of summon(b))for(const v of b.units)if(u!==v)
    assert.ok(Math.hypot(u.x-v.x,u.y-v.y)>=bodyGap(u,v)-1e-6);
  b.hit(summon(b)[0],100000,ally);
  assert.equal(ally.star,0);assert.equal(b.pools.length,1);
  w.summonCD=0;cast(b,w);assert.equal(summon(b).length,2);
  b.hit(summon(b)[0],100000,ally);
  // Leave the last five places for gate arrivals and a boss. Summoning
  // resumes as soon as enough space is available.
  while(b.units.length<67)merc(468);
  w.summonCD=0;cast(b,w);assert.equal(summon(b).length,1);
  b.units.pop();w.summonCD=0;cast(b,w);assert.equal(summon(b).length,2);
}
{
  const {b,witch:w}=arena();
  b.f=new Field(['#####','#####','##.##','#####','#####']);
  cast(b,w);assert.equal(summon(b).length,0,'Cannot summon through walls');
  assert.equal(b.stats.summons,0);
}
{
  const {b,witch:w,merc}=arena();
  // Each of six Witches has space to raise two. The team can keep ten.
  b.f=new Field(Array.from({length:8},(_,i)=>i===0||i===7?'#'.repeat(26):'#'+'.'.repeat(24)+'#'));
  const witches=[w];
  for(let i=1;i<6;i++){
    const other=merc(120+180*i,120,'medic');
    other.hp=0;b.turn(other);witches.push(other);
  }
  for(const z of witches){
    cast(b,z);z.summonCD=0;cast(b,z);
  }
  assert.equal(summon(b).length,10);
  assert.equal(b.converted,6);assert.equal(b.offer,null);
  b.wave=5;const mech=b.spawnMech(),rank=mech.star;
  mech.protection=0;b.hit(summon(b)[0],100000,mech);
  assert.equal(mech.star,rank);assert.equal(mech.kills,1);
  assert.equal(b.pools.length,1);
}
{
  const {b,witch:w,merc}=arena(true);
  const target=merc(180,165),behind=merc(252),protectedMerc=merc(160,78);
  protectedMerc.protection=2;w.summonCD=10;
  const hidden=essence(252),spent={...essence(140),used:true},expired={...essence(159),life:0};
  b.pools=[hidden,spent,expired];cast(b,w);assert.equal(b.necrotic.length,0);
  const p=essence(180);b.pools.push(p);cast(b,w);
  assert.ok(p.used&&!hidden.used);assert.equal(b.necrotic.length,1);
  w.hp-=29;const hp=w.hp;const start=target.hp;
  pulse(b);
  assert.ok(w.hp>hp&&w.hp<=w.max);
  assert.ok(Math.abs(start-target.hp-7*(1-mitigation(target)))<1e-6);
  assert.ok(target.weak>0&&target.wither>0);
  assert.equal(behind.hp,behind.max);assert.equal(behind.wither,0);
  assert.equal(protectedMerc.hp,protectedMerc.max);assert.equal(protectedMerc.wither,0);
  const after=target.hp;
  for(let i=0;i<14;i++)pulse(b);
  assert.equal(target.hp,after);pulse(b);assert.ok(target.hp<after);
  w.aura=0;target.x=350;pulse(b);
  assert.equal(target.wither,0);assert.equal(target.weak,0);
  for(let i=17;i<Math.round(5/STEP);i++)pulse(b);
  assert.equal(b.necrotic.length,0);
}
{
  const {b,witch:w,merc}=arena();
  const m=merc(210);w.summonCD=10;
  b.promoteZombie(w,1);b.chooseEvolution('speed');b.pools=[essence(180)];cast(b,w);
  const p=b.necrotic[0];
  assert.ok(p.r>76&&p.max>5&&p.power>1);
  m.hp=1;pulse(b);assert.ok(m.incubate>0);
  assert.equal(w.star,2);assert.equal(w.kills,1);
  assert.equal(b.packs.length,1);
  for(let i=0;i<30;i++)pulse(b);
  assert.equal(w.kills,1);assert.equal(b.packs.length,1);
}
// A veteran can identify the summoner. The closer Thrall still draws
// fire when the Witch is outside weapon reach or hidden by a wall.
for(const [level,x,wall,redirect] of [[7,275,false,false],[8,275,false,true],[8,340,false,false],[8,300,true,false]]){
  const {b,witch:w,merc}=arena(wall);
  const m=merc(x,120,'heavy');b.promote(m,level);
  cast(b,w);const [t]=summon(b);
  if(wall)Object.assign(t,pos(258));
  m.cd=0;m.grenadeCD=10;b.events=[];b.merc(m);
  const shot=b.events.find(e=>e.key==='heavy');
  assert.ok(shot);
  assert.equal(shot.tx,redirect?w.x:t.x);
}
console.log('PASS: Witch summoning, collision, shared evolutions, zero-star kills, one-star essence and necrotic fields, armour, cover, wither, healing and kill credit.');
