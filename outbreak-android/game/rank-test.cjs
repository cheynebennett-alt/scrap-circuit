// V128. Hold unit stars constant while changing a single ability rank.
// Test real impacts at the new boundary as well as the displayed base stats.
const assert=require('node:assert/strict');
const {Battle,Field,rankWeight,rankAmp,grenadeStats,deathCloudStats,mitigation,mercOptions,
  triageRadius,aidReach,mercRange,dashReach,backupPower,boneMax,pullRadius,moltTime,travelSpeed}=require('./sim.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' should equal '+b);
function lane(){
 const b=new Battle(0,false,{},763);
 const wall='#'.repeat(24),row='#'+'.'.repeat(22)+'#';
 b.f=new Field([wall,...Array(7).fill(row),wall]);
 b.units=[];b.refresh();b.started=true;b.next=Infinity;b.combatRoll=()=>.5;
 const unit=(kind,x,turn=false)=>{
   const u=b.spawn({x,y:168},0,0,kind);
   if(turn){u.hp=0;b.turn(u);u.protection=0;u.hp=u.max=10000;u.traits={};u.genes={}}
   u.signatureCD=99;u.cd=0;b.refresh();b.packs=[];b.events=[];return u;
 };
 return {b,unit};
}
near(rankWeight(0),0);
for(const [rank,amp] of [[1,1],[2,1.1],[3,1.2],[4,1.3],[8,1.7]]){
 near(rankWeight(rank),amp);near(rankAmp(rank),amp);
 near(pullRadius(rank),54*amp);near(12/moltTime(rank),amp);
 const z={kind:'scout',star:4,max:500,evolutions:{bone:rank,speed:rank}};
 near(boneMax(z),30*amp);near(travelSpeed(z),96*(1+.12*amp));
 for(const kind of ['heavy','scout','medic']){
   const cloud=deathCloudStats({kind,star:4,evolutions:{cloud:rank}});
   const base=deathCloudStats({kind,star:4,evolutions:{cloud:1}});
   for(const prop of ['life','damage','radius'])near(cloud[prop],base[prop]*amp);
 }
 for(const k of ['fuse','shrapnel']){
   const value=n=>grenadeStats({kind:'heavy',star:200,skills:{[k]:n}});
   for(const prop of ['damage','radius'])near(value(rank)[prop],value(1)[prop]*amp);
 }
 for(const k of ['medic','stimulant','command','focus','dash']){
   const unit=n=>({kind:k==='focus'||k==='dash'?'scout':'medic',star:8,skills:{[k]:n}});
   for(const measure of ({medic:[triageRadius,aidReach],stimulant:[triageRadius,aidReach],command:[backupPower],focus:[mercRange],dash:[dashReach]})[k])
     near(measure(unit(rank)),measure(unit(1))*amp);
 }
 // Real secondary hits. The last zombie stands one unit inside the
 // upgraded reach. Each skill uses its own rank and a single impact.
 for(const [key,base,range] of [['ricochet',.4,90],['penetration',.5,110],['multishot',.4,354],['pierce',.55,105]]){
   const {b,unit}=lane(),s=unit('scout',96),a=unit('scout',208,true);
   const c=unit('scout',(key==='multishot'?s.x:a.x)+range*amp-1,true);
   s.skills[key]=rank;b.merc(s);
   near(c.max-c.hp,(a.max-a.hp)*base*amp);assert.ok(c.hp<c.max);
   c.x+=2;const hp=c.hp;s.cd=0;b.merc(s);near(c.hp,hp);
 }
}
{
 const {b,unit}=lane(),z=unit('scout',132,true),m=unit('medic',170),other=unit('medic',261);
 z.evolutions={echo:1};z.echoCount=3;b.evolvedBite(z,m,10);near(other.hp,other.max);
 z.evolutions.echo=2;z.echoCount=3;b.evolvedBite(z,m,10);
 near(other.max-other.hp,8.8*(1-mitigation(other)));near(b.events.at(-1).r,92.4);
}
{
 // Heal a wounded ally in the new annulus. The second, single-target heal is on cooldown.
 const {b,unit}=lane(),m=unit('medic',132),ally=unit('heavy',257);
 m.medicCD=99;m.skills.medic=1;m.hp=ally.hp=10;b.merc(m);near(ally.hp,10);
 m.skills.medic=2;b.merc(m);near(ally.hp,10+22*1.1);
}
{
 const b=new Battle(0,false,{},83),m=b.mercs.find(u=>u.kind==='medic'&&!u.star);
 b.units=[m];b.refresh();b.specRoll=()=>.41;b.promote(m,3);assert.equal(m.skills.command,2);
 let extras=0;
 for(let i=0;i<5;i++){
   b.time=b.next=i*25;b.reinforcements();extras+=b.call.bonus;
   b.time=b.call.arrival;b.reinforcements();b.units=[m];b.refresh();
 }
 assert.equal(extras,11);
}
{
 const {b,unit}=lane(),m=unit('scout',96),keys=mercOptions('scout');
 b.specRoll=()=>(keys.indexOf('dash')+.5)/keys.length;
 b.promote(m,1);m.dashCD=3/1.1;b.promote(m,1);near(m.dashCD,3/1.2/1.1);
 b.promote(m,1);assert.equal(m.skills.dash,2);near(m.dashCD,3/1.3/1.1);
}
console.log('PASS: linear rank potency and area, cloud duration, shot boundaries, timed upgrades, Medic radius and fractional calls.');
