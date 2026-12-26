// Assert real effects at the two sides of a non-milestone boundary.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mitigation,fieldSkills,mercOptions,tentacleStats}=require('./sim.js');
const near=(n,want)=>assert.ok(Math.abs(n-want)<1e-6,n+' should be '+want);
function scene(){
 const b=new Battle(0,false,{},912,false);
 const wall='#'.repeat(22),row='#'+'.'.repeat(20)+'#';
 b.f=new Field([wall,row,row,row,row,row,row,row,wall]);
 b.units=[];b.refresh();b.started=true;b.next=Infinity;b.combatRoll=()=>.5;
 const add=(kind,x,z=false)=>{
   const u=b.spawn({x,y:168},0,0,kind);
   if(z){u.hp=0;b.turn(u);u.protection=0}
   u.hp=u.max=10000;u.signatureCD=99;u.cd=0;u.genes={};u.traits={};
   b.packs=[];b.grenades=[];b.events=[];b.refresh();
   return u;
 };
 return {b,add};
}
for(const [kind,id] of Object.entries(fieldSkills)){
 for(const k of Object.keys(fieldSkills))assert.equal(mercOptions(k).includes(id),k===kind);
 for(const star of [2,3,5,10]){
   const {b,add}=scene(),u=add(kind,128),amp=1+star*.1;
   u.star=star;u.skills={[id]:1};
   if(kind==='commander'){
     const r=188*amp,ally=add('medic',128+r-.5),outside=add('scout',128+r+.5);
     ally.chill=ally.slow=outside.chill=outside.slow=1;b.commandAuras();
     near(u.commandRange,r);near(ally.orderClean,.4*amp);
     near(ally.slow,1-.4*amp*STEP);near(ally.chill,1-.4*amp*STEP);
     near(outside.slow,1);near(outside.chill,1);near(outside.commanded,0);continue;
   }
   const shot=kind==='heavy'||kind==='scout';
   const origin=shot?add('medic',244,true):u;
   if(kind==='cqc'){
     const r=112*amp,ally=add('medic',128+r-.5),danger=add('scout',ally.x+40,true);
     b.fieldPerk(u);near(b.events.at(-1).r,r);near(ally.interceptGuard,Math.min(.95,.60*amp));
     assert.ok(u.fieldCD>0&&ally.interceptUntil>b.time);continue;
   }
   const r=({heavy:67,scout:46,medic:124,cqc:64})[kind]*amp;
   const inside=add('medic',origin.x+r-.5,kind!=='medic');
   const outside=add('medic',origin.x+r+.5,kind!=='medic');
   inside.hp=outside.hp=5000;inside.sprinting=1;
   b.fieldPerk(u,origin);near(b.events[0].r,r);assert.ok(u.fieldCD>0);
   if(shot){
     near(inside.slow,(kind==='scout'?1.15:.5)*amp);near(outside.slow,0);
     if(kind==='scout')near(inside.sprinting,0);
   }else{
     near(inside.hp,5000+(kind==='medic'?19:-14*(1-mitigation(inside)))*amp);
     near(outside.hp,5000);
   }
 }
}
for(const star of [2,3,5,10]){
 const amp=1+star/10;
 {
   const {b,add}=scene(),z=add('heavy',128,true),m=add('medic',160);
   z.star=star;z.evolutions={ruptureSlam:1};z.classCD=0;
   const other=add('medic',128+103*amp-.2),far=add('medic',128+103*amp+.2);
   b.classStrike(z,m);near(b.events[0].r,103*amp);
   near(m.max-m.hp,8*amp*(1-mitigation(m)));
   near(other.max-other.hp,26*amp*(1-mitigation(other)));near(far.hp,far.max);
 }
 {
   const {b,add}=scene(),z=add('medic',128,true),a=add('scout',225+98*amp-.2),far=add('heavy',225+98*amp+.2);
   z.star=star;z.evolutions={harvest:1};z.poolCD=0;z.summonCD=9;
   a.hp=far.hp=5000;b.pools=[{x:225,y:168,life:8,ready:0,thrall:true}];b.witch(z);
   near(a.hp,5000-25*amp*(1-mitigation(a)));near(far.hp,5000);assert.ok(b.pools[0].used);
 }
 {
   const {b,add}=scene(),z=add('scout',128,true),a=add('medic',128+71*amp-.2),far=add('scout',128+71*amp+.2);
   z.star=star;z.evolutions={icefall:1};z.cd=10;z.leap={life:STEP};z.classCD=10;
   b.zombie(z);near(a.max-a.hp,9*amp*(1-mitigation(a)));near(a.slow,.65*amp);near(far.hp,far.max);
 }
 {
   const {b,add}=scene(),z=add('cqc',128,true),m=add('medic',128+166*amp-.2);
   z.star=star;z.evolutions={strangle:1};z.classCD=0;
   near(tentacleStats(z).range,166*amp);assert.ok(b.tentacle(z));near(m.stun-m.grab.remaining*STEP,.68*amp);near(m.tether.heal,18*amp);
 }
 for(const [skill,base] of [['flurry',.18],['arcblade',.55],['skewer',.6]]){
   const {b,add}=scene(),m=add('cqc',128),z=add('scout',158,true),a=add('scout',186,true);
   m.star=star;m.skills={[skill]:1};b.sword(m);
   const hit=(z.max-z.hp)/(1+(skill==='flurry'?base*amp:0));
   assert.ok(hit>0);
   if(skill==='flurry')near(hit,require('./sim.js').swordStats(m).damage*(1-mitigation(z)));
   else near(a.max-a.hp,hit*base*amp);
 }
}
console.log('PASS: Class-exclusive field powers, secondary blade hits, stun, range and potency at 2, 3, 5 and 10 stars.');
