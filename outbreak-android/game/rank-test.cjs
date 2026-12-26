// V129. Test earned stars and repeated card ranks as independent axes.
// Include non-milestone stars so a rank-only implementation cannot pass.
const assert=require('node:assert/strict');
const {Battle,Field,rankWeight,rankAmp,grenadeStats,deathCloudStats,mitigation,mercOptions,swordStats,tentacleStats,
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
near(pullRadius(0,200),30);
for(const [rank,amp] of [[1,1],[2,1.1],[3,1.2],[4,1.3],[8,1.7]]){
 near(rankWeight(rank),amp);near(rankAmp(rank),amp);
 for(const star of [0,1,2,3,4,5,8,17,128,200]){
   const scale=1+star*.1,combined=amp*scale;
   near(pullRadius(rank,star),54*combined);near(12/moltTime(rank,star),combined);
   const z={kind:'scout',star,max:500,evolutions:{bone:rank,speed:rank}};
   near(boneMax(z),30*combined);near(travelSpeed(z),96*(1+.12*combined));
   for(const kind of ['heavy','scout','medic','cqc']){
     const cloud=deathCloudStats({kind,star,evolutions:{cloud:rank}});
     const base=deathCloudStats({kind,star:0,evolutions:{cloud:1}});
     for(const prop of ['life','damage','radius'])near(cloud[prop],base[prop]*combined);
   }
   for(const key of ['fuse','shrapnel']){
     const grenade=grenadeStats({kind:'heavy',star,skills:{[key]:rank}});
     const base=grenadeStats({kind:'heavy',star:0,skills:{[key]:1}});
     for(const prop of ['damage','radius'])near(grenade[prop],base[prop]*combined);
     near(grenade.burnDamage,3*scale);near(grenade.burnDuration,3*scale);
   }
   for(const key of ['medic','stimulant','focus','dash']){
     const unit=(star,n)=>({kind:key==='focus'||key==='dash'?'scout':'medic',star,skills:{[key]:n}});
     for(const measure of ({medic:[triageRadius,aidReach],stimulant:[triageRadius,aidReach],focus:[mercRange],dash:[dashReach]})[key])
       near(measure(unit(star,rank)),measure(unit(0,1))*combined);
   }
   near(backupPower({kind:'medic',star,skills:{command:rank}}),star<3?0:2*combined);
   const sword=swordStats({star,skills:{edge:rank,lunge:rank}});
   const basic=swordStats({star:0,skills:{}});
   near(sword.damage,basic.damage*scale+4*combined);
   near(sword.lunge,55*combined);near(sword.rate,basic.rate/scale);
   const hook=tentacleStats({star,traits:{},genes:{},evolutions:{strangle:rank}});
   near(hook.range,166*scale);near(hook.stun,.68*scale);near(hook.tether,18*combined);
   near(hook.cooldown,7/scale);
 }
 // Real secondary hits. The last zombie stands one unit inside the
 // upgraded reach. Each skill uses its own rank and a single impact.
 for(const star of [0,2,3,4])for(const [key,base,range] of [['ricochet',.4,90],['penetration',.5,110],['multishot',.4,354]]){
   const {b,unit}=lane(),s=unit('scout',96),a=unit('scout',208,true);
   const combined=amp*(1+star*.1);
   const c=unit('scout',(key==='multishot'?s.x:a.x)+range*combined-1,true);
   b.promote(s,star);s.skills={[key]:rank};b.merc(s);
   near(c.max-c.hp,(a.max-a.hp)*base*combined);assert.ok(c.hp<c.max);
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
 b.units=[m];b.refresh();b.specRoll=()=>.41;b.promote(m,3);assert.equal(m.skills.command,1);
 // Squad leader rolls only once here. 2 × 1.3 = 2.6 per call.
 let extras=0;
 for(let i=0;i<5;i++){
   b.time=b.next=i*25;b.reinforcements();extras+=b.call.bonus;
   assert.equal(extras,Math.floor(2.6*(i+1)));
   b.time=b.call.arrival;b.reinforcements();b.units=[m];b.refresh();
   near(m.backupCredit,2.6*(i+1)-extras);
 }
 assert.equal(extras,13);
}
{
 const {b,unit}=lane(),m=unit('scout',96),keys=mercOptions('scout');
 b.specRoll=()=>(keys.indexOf('dash')+.5)/keys.length;
 b.promote(m,1);m.dashCD=3/1.1;b.promote(m,1);near(m.dashCD,3/1.2);
 b.promote(m,1);assert.equal(m.skills.dash,1);near(m.dashCD,3/1.3);
 b.promote(m,5);assert.equal(m.skills.dash,2);near(m.dashCD,3/1.8/1.1);
}
console.log('PASS: per-star potency and area, repeat ranks, cloud duration, shot boundaries, sword, tentacle, timers, Medic radius and fractional calls.');
