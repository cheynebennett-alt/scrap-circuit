// Exercise roles through live player settings and their default weapons.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,playableKinds,stats,roles,mercBackup,mitigation,biteInterval,evolvedHealth}=require('./sim.js');
const pt=(x,y=120)=>({x,y});
function arena(){
 const b=new Battle(0,false,{},3201,true);
 b.f=new Field(['############','#..........#','#..........#','#..........#','#..........#','############']);
 b.units=[];b.refresh();b.started=true;b.next=Infinity;b.combatRoll=()=>.5;
 const spawn=(x,kind,y=120)=>b.spawn(pt(x,y),0,0,kind);
 const enemy=(x,kind='scout',y=120)=>{
  const z=spawn(x,kind,y);b.hurtMerc(z,z.max*200);b.turn(z);
  z.protection=0;b.packs=[];b.grenades=[];b.refresh();return z;
 };
 return {b,spawn,enemy};
}
const [gun,scout,medic,cqc]=playableKinds;
for(const k of [scout,medic]){
 assert.ok(stats[k][3]>stats[gun][3]&&stats[k][2]>stats[gun][2]);
 assert.ok(stats[k][4]<stats[gun][4]);
}
for(const k of [gun,medic]){
 assert.ok(stats[scout][3]>stats[k][3]&&stats[scout][0]>stats[k][0]&&stats[scout][1]>stats[k][1]);
 assert.ok(biteInterval({kind:scout})<biteInterval({kind:k}));
}
for(const rank of [0,1,2,8,16,32,50,64,100,128,200,1000]){
 const hp=kind=>evolvedHealth({kind,star:rank,shared:true});
 assert.ok(hp('heavy')>hp('scout')&&hp('heavy')>hp('medic'));
}
for(const kind of playableKinds){
 const {b,spawn,enemy}=arena(),u=spawn(82,kind),z=enemy(kind===cqc?119:241);
 u.cd=0;b.events=[];b.merc(u);
 assert.equal(b.stats.grenades,Number(kind===gun));
 assert.equal(z.hp,z.max-stats[kind][1]*(1-mitigation(z)));
 assert.equal(u.cd,stats[kind][2]);
 assert.equal(b.events.filter(e=>e.key===(kind===gun?'heavy':kind===scout?'sniper':kind===cqc?'slash':'rifle')).length,1);
 const count=b.grenades.length;
 b.defeatMerc(u);b.defeatMerc(u);
 assert.equal(b.grenades.length,count+Number(kind===gun));
 if(kind===gun){
   const g=b.grenades.at(-1);assert.equal(g.x,u.x);assert.equal(g.y,u.y);assert.ok(g.death);
   assert.ok(g.life>0&&g.life<5);
 }
}
for(const kind of playableKinds){
 const {b,spawn,enemy}=arena(),u=spawn(90,kind),z=enemy(386);
 u.cd=0;b.merc(u);
 assert.equal(z.hp<z.max,kind===scout,'Only a Scout can snipe at this distance');
}
{
 const {b,spawn,enemy}=arena(),u=spawn(180,scout),z=enemy(211),other=enemy(239),distant=enemy(283);
 u.build=u.cd=0;u.cd=3;b.merc(u);assert.equal(b.traps.length,1);
 const trap=b.traps[0];assert.ok(trap.frost);
 trap.arm=0;z.x=197;z.cd=2;z.sprinting=1;
 b.zombie(z);assert.equal(trap.life,0);assert.ok(z.slow>0&&other.slow>0&&!distant.slow);
 assert.equal(z.sprinting,0);assert.equal(b.events.filter(e=>e.key==='frostTrap').length,1);
}
{
 const {b,spawn}=arena(),u=spawn(170,medic),a=spawn(120,gun),c=spawn(210,scout),remote=spawn(410,medic);
 b.refresh();for(const m of [a,c,remote])m.hp=5;
 b.merc(u);assert.ok(a.hp>5&&c.hp>5);assert.equal(remote.hp,5);
 assert.equal(b.stats.triage,1);assert.equal(u.triageCD,9);
 const total=a.hp+c.hp;b.merc(u);assert.equal(a.hp+c.hp,total);
}
// A lone Medic facing a Witch cannot repeat self-heals indefinitely.
{
 const {b,spawn}=arena(),m=spawn(170,medic);
 b.refresh();m.hp=10;b.merc(m);assert.equal(m.hp,24);
 m.medicCD=0;b.merc(m);assert.equal(m.hp,24);
 const ally=spawn(200,scout);ally.hp=1;b.refresh();m.triageCD=9;
 b.merc(m);assert.equal(ally.hp,31);
 ally.hp=ally.max;m.medicCD=0;b.merc(m);assert.equal(m.hp,38);
}
for(const [rank,extra] of [[2,0],[3,2],[4,3],[20,8],[10000,4604]]){
 const b=new Battle(0,false,{},12,true);
 const caller=b.mercs.find(u=>u.kind===medic&&!u.star);b.specRoll=()=>.41;b.promote(caller,rank);
 assert.equal(mercBackup(caller),extra);
 if(extra===0)for(const u of b.mercs)if(u!==caller&&u.kind===medic)u.incubate=1;
 b.time=b.next;b.reinforcements();assert.equal(b.call.caller,caller);
 assert.equal(b.call.amount,Math.min(6+extra,72-b.units.length));b.defeatMerc(caller);b.reinforcements();
 assert.equal(b.call,null);assert.equal(b.jams,1);
}
{
 const b=new Battle(6);b.units=b.units.filter(u=>u.kind!=='medic');b.refresh();
 b.time=b.next;b.reinforcements();assert.ok(b.call&&!b.call.caller);
 b.time=b.call.arrival;b.reinforcements();assert.equal(b.wave,1);
}
console.log('PASS: Four-class weapons, firing ranges, Brute HP, frost trap, death grenade, triage, backup and interruption.');
