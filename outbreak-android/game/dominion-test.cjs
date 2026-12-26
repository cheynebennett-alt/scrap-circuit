// v133 cross-system tests: both sides share this simulation with the Android game.
const assert=require('node:assert/strict');
const {Battle,Field,evolutionCards,schoolOf,evolutionSchools,formTier,legendaryInfo,canSplit,commandStats,healUnit,mitigation}=require('./sim.js');
function scene(seed=4242){
 const b=new Battle(6,false,{},seed,true);
 b.f=new Field(['####################',...Array(12).fill('#..................#'),'####################']);
 b.units=[];b.wave=5;b.time=10;b.tick=300;b.next=Infinity;b.started=true;b.refresh();
 function roll(){while(b.offer)assert.ok(b.chooseEvolution(b.offer.ids[0]))}
 function m(kind,x=400,y=280,stars=0){
   const v=b.spawn({x,y},1,0,kind);
   if(stars)b.promote(v,stars);
   b.refresh();return v;
 }
 function z(kind,x,y,stars=0){
   const v=m(kind,x,y,stars);v.hp=0;b.turn(v);v.protection=0;b.refresh();roll();return v;
 }
 return {b,m,z,roll};
}
for(const [school,g] of Object.entries(evolutionSchools)){
 for(const k of g.ids){assert.ok(evolutionCards[k]);assert.equal(schoolOf(k),school)}
 assert.deepEqual(formTier(g.ids.slice(0,3)),{lord:school,ascended:false});
 assert.deepEqual(formTier(g.ids.slice(0,6)),{lord:school,ascended:true});
}
assert.equal(Object.values(evolutionSchools).flatMap(s=>s.ids).length,43);
assert.deepEqual(formTier(['mend','carrier','speed','hunger','cloud','shatter']),{lord:'death',ascended:true});
{
 const {b,m,z}=scene(),chief=m('commander',220,222),ally=m('medic',270,220),far=m('cqc',630,270);
 const foe=z('scout',400,220);
 chief.skills={fortify:1,inspire:1,standard:1,rally:1};
 b.commandAuras();
 assert.equal(ally.commanded,commandStats(chief).damage);assert.ok(ally.orderRate>.07);
 assert.ok(mitigation(ally)>.05);assert.equal(far.commanded,0);
 const hp=foe.hp;b.hit(foe,10,ally);
 assert.ok(Math.abs(hp-foe.hp-10*(1+ally.commanded)*(1-mitigation(foe)))<1e-6);
 const clone=m('commander',256,300);clone.skills={...chief.skills};
 b.commandAuras();assert.equal(ally.commanded,commandStats(chief).damage);
 chief.hp=0;b.turn(chief);clone.stun=1;b.refresh();b.commandAuras();
 assert.equal(ally.commanded,0);assert.equal(chief.team,'zombie');assert.equal(chief.commandRange,0);
}
for(const stars of [0,1,2,3,19,200,999]){
 const {b,z,roll}=scene();
 const c=z('commander',186,224,stars),friend=z('commander',186,252,9);
 const meal=z('medic',214,224,7),before=b.converted;
 b.consume(c);roll();assert.ok(meal.dead);assert.ok(!friend.dead);
 assert.equal(c.star,stars+7);assert.equal(c.kills,0);assert.equal(b.pools.length,0);
 c.revived=true;
 b.hit(c,1e19);b.hit(c,1e19);b.refresh();
 assert.equal(b.converted,before);assert.equal(b.pools.length,0);
 const pair=b.zeds.filter(u=>u.fragment);assert.equal(pair.length,2);
 assert.deepEqual(pair.map(u=>u.star),[Math.ceil((stars+7)/2),Math.floor((stars+7)/2)]);
 assert.ok(pair.every(u=>u.kind==='commander'&&!canSplit(u)&&u.team==='zombie'));
 for(const child of pair){child.protection=0;b.hit(child,1e19)}
 b.refresh();assert.equal(b.zeds.length,1);assert.equal(b.pools.length,2);
}
for(const rank of [0,1,9]){
 const {b,z}=scene(),c=z('commander',400,280,rank);b.hit(c,1e7);b.refresh();
 assert.equal(b.zeds.length,2);assert.equal(b.zeds.reduce((sum,z)=>sum+z.star,0),rank);
 const young=b.zeds[0];assert.ok(!canSplit(young));
 young.protection=0;
 const food=z('scout',young.x-28,young.y,2);b.consume(young);assert.ok(food.consumed&&canSplit(young));
 b.hit(young,1e8);b.refresh();assert.equal(b.zeds.length,3);
}
{
 const {b,z,m}=scene(),c=z('commander',160,165,15);
 for(let i=0;i<71;i++)m('scout',330+(i%10)*48,100+Math.floor(i/10)*48);
 b.hit(c,1e9);b.refresh();
 assert.equal(b.brood.length,1);assert.equal(b.zeds[0].star+b.brood[0].star,15);
 b.mercs[0].dead=true;b.releaseBrood();b.refresh();
 assert.equal(b.brood.length,0);assert.equal(b.zeds.length,2);assert.equal(b.zeds[1].star,7);
}
{
 const {b,z,m}=scene(),a=z('scout',180,180,2),v=m('medic',210,180),w=m('scout',260,185);
 a.evolutions={bleed:1,necrosis:1,pandemic:1,festering:1,carrier:1,shatter:1,talons:1};
 for(let i=0;i<3;i++)b.infectBite(a,v);
 assert.equal(v.bleed.stacks,3);assert.ok(v.frozen>0&&v.stun>0&&v.rot>0);
 v.hp-=50;const rec=healUnit(v,40);assert.ok(rec<40&&rec>0);
 b.tick+=30;b.statusTick();assert.ok(w.toxin);
 const start=w.hp;b.defeatMerc(v,a);assert.ok(w.hp<start&&v.shedding);
 a.evolutions={resurrect:1,overheal:1};b.hit(a,1e7);assert.ok(a.revived&&!a.dead);
 healUnit(a,a.max*3);assert.ok(a.overShield>0);a.protection=0;b.hit(a,1e7);assert.ok(a.dead);
}
{
 const {b,z,m}=scene(),ally=z('heavy',215,200);
 const victim=m('medic',400,300),next=m('scout',480,300);
 const before=ally.max;Object.assign(b.cool,{golem:22,wither:22,frenzy:15});
 for(let i=1;i<=5;i++){
   b.wave=i*5;const boss=b.spawnMech();boss.protection=0;
   b.hurtMerc(boss,boss.max*1e4);b.hurtMerc(boss,1e9);b.refresh();
   assert.equal(b.bossDNA,5*i);assert.equal(b.bossHistory.length,i);assert.equal(b.moon,10);
   assert.equal(b.cool.golem,Math.max(0,22-i*5));
   assert.equal(b.packs.length,5);
   if(i<5)assert.ok(!b.offer);
 }
 assert.ok(ally.max>before&&b.boons.vigor===2&&b.boons.haste===1);
 assert.equal(b.offer.type,'legend');assert.equal(new Set(b.offer.ids).size,3);
 const tick=b.tick;b.step();assert.equal(tick,b.tick);
 const id=b.offer.ids[1];assert.ok(b.chooseEvolution(id));assert.ok(ally.legends[id]);
 assert.equal(b.offer,null);assert.equal(Object.keys(legendaryInfo).length,7);
 for(const key in legendaryInfo)b.legends[key]=true;
 b.titanShield(ally);assert.ok(ally.titanHP>0);
 b.hit(ally,1e9);assert.ok(!ally.dead);assert.equal(b.undyingWave,b.wave);
 b.infectHost(victim,1);b.defeatMerc(victim);assert.equal(next.virus.power,.9);
 assert.equal(new Set(b.legendOptions()).size,3);
}
console.log('PASS: Commander aura, Consumer contact, split inheritance, crowded map, Lord forms, new statuses and five consecutive Mech rewards.');
