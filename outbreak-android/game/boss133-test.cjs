// Deterministic Mech scenarios. Exercise the live turn loop as well as
// controlled damage, counterplay and exact phase edges.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,bodyGap,useGear}=require('./sim.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);
function setup(wave=5,seed=43){
  const b=new Battle(6,false,{},seed,true),wall='#'.repeat(23),lane='#'+'.'.repeat(21)+'#';
  b.f=new Field([wall,...Array(12).fill(lane),wall]);
  b.units=[];b.refresh();b.started=true;b.wave=wave;b.next=Infinity;
  const boss=b.spawnMech(),c=b.mechPoint();boss.protection=0;
  const add=(x,y=0)=>{
    const z=b.spawn({x:c.x+x,y:c.y+y},0,0,'rifle');
    z.summoned=true;z.hp=0;b.turn(z);z.protection=0;z.max=z.hp=10000;
    b.refresh();return z;
  };
  const z=add(120);b.events=[];
  const frames=n=>{for(let i=0;i<n;i++)b.mechAttack(boss)};
  const aim=()=>{boss.castCD=0;frames(1);assert.ok(boss.cast);return boss.cast};
  const fire=()=>{const ticks=Math.round(boss.cast.life/STEP);frames(ticks);assert.equal(boss.cast,null)};
  const wound=p=>b.hurtMerc(boss,boss.max*p/(1-Math.min(.99,.05*boss.scale)),0,z);
  return {b,boss,z,c,add,frames,aim,fire,wound};
}
const names=['Siege','Inferno','Cryo','Harvester','Titan'];
const first=['Orbital barrage','Flame sweep','Cryo mortar','Magnetic crush','Siege battery'];
for(const [i,name] of names.entries()){
  const {b,boss,z,aim,frames,fire}=setup((i+1)*5);
  assert.equal(boss.variant,name+' Mech');assert.deepEqual(boss.modules,[name]);
  boss.cd=10;if(i===4)boss.batteryCD=10;
  const c=aim();assert.equal(c.name,first[i]);assert.equal(c.max,i===0||i===2||i===4?2:1.5);
  frames(Math.round(c.max/STEP)-1);assert.equal(z.hp,z.max);
  fire();
  if(i===1){assert.equal(boss.ordnance[0].type,'jet');frames(1);assert.ok(z.burn>0)}
  if(i===2){assert.equal(boss.ordnance[0].type,'ice');frames(1);assert.ok(z.slow>0)}
  if(i===3)assert.ok(Math.hypot(z.x-boss.x,z.y-boss.y)<=bodyGap(z,boss)+6);
  assert.ok(z.hp<z.max);
  assert.equal(b.stats.mechs,1);
}
for(const wave of [30,35,40,45,50,55,95,100,500]){
  const {boss}=setup(wave),apex=wave%50===0;
  assert.equal(boss.variant,apex?'Apocalypse Mech':'Elite Mech');
  assert.equal(new Set(boss.modules).size,apex?5:wave>50?3:2);
  assert.deepEqual(boss.modules,setup(wave).boss.modules);
}
{
  const {b,boss,z,wound,frames}=setup(25);
  wound(.3);assert.equal(boss.phase,'Assault');assert.equal(boss.armourBroken,1);
  assert.equal(boss.drones.length,2);
  const max=boss.max;
  wound(.04);near(boss.hp/max,.68);near(boss.drones[0].hp/max,.035);
  frames(30);near(boss.hp/max,.70);
  wound(.4);assert.equal(boss.drones.length,0);near(boss.hp/max,.39);
  wound(.05);assert.equal(boss.phase,'Meltdown');assert.equal(boss.armourBroken,2);
  const ratio=boss.hp/boss.max;
  b.awardKill(boss,{team:'zombie',star:40});
  assert.equal(boss.star,65);near(boss.hp/boss.max,ratio);assert.equal(boss.killStars,40);
  assert.equal(boss.drones.length,0);
  assert.ok(z.hp>0);
}
{
  const {boss,wound,frames}=setup();
  wound(.31);frames(180);assert.equal(boss.drones.length,0);near(boss.hp/boss.max,.81);
  assert.equal(boss.phase,'Assault');
}
{
  const {b,boss,z,frames}=setup();
  for(let i=0;i<8;i++)b.hurtMerc(boss,1,0,z,i<5?'Bite':'Impact');
  assert.equal(boss.adapt.name,'Bite');
  const hp=boss.hp;
  b.hurtMerc(boss,10,0,z,'Bite');near(hp-boss.hp,10*.925*.75);
  frames(120);assert.equal(boss.adapt,null);
}
{
  // Mid-warning taunt should redirect the shot. A wall must stop it.
  const {b,boss,z,add,aim,fire}=setup();
  boss.cd=10;boss.sequence=1;
  const c=aim();assert.equal(c.name,'Rail cannon');
  const g=add(0,90);g.golem=true;b.refresh();
  const rear=add(0,135),hidden=add(0,255);
  b.f.doors.set(b.f.cell({x:g.x,y:g.y+96}),{});
  fire();
  assert.equal(z.hp,z.max);assert.ok(g.hp<g.max&&rear.hp<rear.max);
  assert.equal(hidden.hp,hidden.max);assert.ok(c.taunted);
}
{
  const {b,boss,z,frames,aim,fire,wound,add}=setup(10);
  wound(.35);
  const first=add(60);
  assert.equal(aim().name,'Armoured charge');fire();
  const hp=z.hp;
  frames(18);assert.ok(!boss.rush&&boss.x>z.x&&z.hp<hp&&first.hp<first.max);
  for(const a of [z,first])assert.ok(Math.hypot(boss.x-a.x,boss.y-a.y)>=bodyGap(boss,a)-1e-6);
  assert.equal(aim().name,'Minefield');fire();
  assert.ok(boss.ordnance.some(p=>p.type==='mine'));
  const p=boss.ordnance[0];z.x=p.x;z.y=p.y;
  frames(1);assert.ok(z.burn>0&&!boss.ordnance.includes(p));
  assert.equal(aim().name,'Flame sweep');
  assert.ok(b.units.includes(boss));
}
{
  const {b,boss,z,wound,aim,fire,frames}=setup();
  wound(.7);assert.equal(boss.phase,'Meltdown');
  assert.equal(aim().name,'EMP shockwave');fire();assert.ok(z.cd>0);
  assert.equal(boss.overheat,3);
  const before=boss.hp;
  wound(.01);near(before-boss.hp,.015*boss.max);
  const hp=z.hp;boss.cd=0;
  boss.gear=1;boss.weapons={rail:1};boss.gearCD={rail:0};
  useGear(b,boss);frames(90);
  assert.equal(z.hp,hp);assert.equal(boss.overheat,0);frames(1);assert.ok(z.hp<hp);
}
{
  // Full arena leaves the Golem's place free through the next wave.
  const {b,boss}=setup();
  assert.equal(b.golemReserve(),1);
  const safe=b.f.floor.filter(p=>Math.hypot(p.x-boss.x,p.y-boss.y)>180);
  for(const p of safe){
    if(b.units.length>=71)break;
    b.spawn(p,1);
  }
  b.refresh();
  assert.equal(b.units.length,71);
  assert.ok(b.ability('golem'));b.refresh();
  assert.equal(b.golemReserve(),0);assert.ok(b.guardian);
  assert.equal(b.units.length,72);
}
{
  // Full boot time remains protected even when the first lock begins.
  const {b,boss,z}=setup(5);
  b.zombie=()=>{};boss.protection=5;
  for(let i=0;i<149;i++)b.step();
  assert.equal(boss.cast.name,'Orbital barrage');
  assert.equal(z.hp,z.max);assert.equal(boss.order,'boot');
  b.step();assert.ok(!boss.protection&&boss.cast&&z.hp<z.max);
}
{
  // Drive complete fixed ticks without manual attack triggers.
  const {b,boss,z}=setup(5);
  b.zombie=()=>{};z.max=z.hp=1e6;z.traits={};
  const seen=new Set();
  for(let i=0;i<480;i++){
    b.step();if(boss.cast)seen.add(boss.cast.name);
    b.events=[];
  }
  assert.ok(seen.has('Orbital barrage')&&seen.has('Rail cannon'));
  assert.ok(!boss.dead);assert.ok(z.hp<z.max);
}
console.log('PASS: Mech variants, all phases and specials, drone repair, adaptive armour, vents, charge collisions, reactive Golem taunt, terrain, percentage HP on promotion and reserved space.');
