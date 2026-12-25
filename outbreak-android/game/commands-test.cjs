// Exercise all three commands on the same fixed clock used by Android.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mitigation,healthFactor,bodyGap}=require('./sim.js');
const at=(x,y=120)=>({x,y});
const near=(v,n)=>assert.ok(Math.abs(v-n)<1e-6, v+' should equal '+n);
function arena(){
 const b=new Battle(0,false,{},2019,true);
 const wall='#'.repeat(15),lane='#.............#';
 b.f=new Field([wall,lane,lane,lane,lane,wall]);
 b.units=[];b.refresh();b.started=true;b.next=Infinity;b.cool.wither=0;
 const merc=(x,k='scout',y=120)=>{
   const u=b.spawn(at(x,y),1,0,k);b.refresh();return u;
 };
 const zed=(x,k='scout',y=120)=>{
   const u=merc(x,k,y);u.hp=0;b.turn(u);u.protection=0;b.refresh();return u;
 };
 const frame=n=>{for(let j=0;j<n;j++){b.step();b.events=[]}};
 return {b,merc,zed,frame};
}
{
 const {b,merc,frame}=arena();
 const first=merc(100,'heavy'),second=merc(255),far=merc(475);
 b.promote(first,200);first.ward=9;first.blockFraction=.99;
 assert.ok(!b.ability('wither',at(600)));assert.equal(b.cool.wither,0);
 assert.ok(b.ability('wither',at(106)));assert.ok(!b.ability('wither',second));
 assert.strictEqual(first.virus.power,1);assert.ok(!second.virus);
 frame(30);near(first.hp,first.max*.8);
 // The first dose cannot be shrugged off by armour, healing or ranking up.
 first.hp=first.max;b.promote(first,1);frame(119);
 assert.ok(first.hp>0&&first.virus&&!first.incubate&&!b.done);
 frame(1);assert.equal(first.incubate,5);assert.ok(!first.virus);
 near(second.virus.power,.8);near(second.virus.life,5);near(second.hp,second.max);
 frame(149);assert.ok(second.virus&&second.hp>second.max*.2);
 frame(1);near(second.hp,second.max*.2);assert.ok(!second.virus&&!far.virus);
 b.defeatMerc(second);assert.ok(!far.virus,'Expired infections do not travel');
}
{
 const {b,merc}=arena(),start=merc(330),nearer=merc(272),last=merc(136);
 const protectedUnit=merc(307),boss=merc(349);
 boss.boss=true;protectedUnit.protection=3;
 assert.ok(!b.witherTarget(at(585)));assert.equal(b.witherTarget(start),start);
 assert.ok(b.ability('wither',start));b.hurtMerc(start,1e6);
 near(nearer.virus.power,.8);assert.ok(!protectedUnit.virus&&!boss.virus&&!last.virus);
 b.hurtMerc(nearer,1e6);near(last.virus.power,.64);
 assert.equal(b.stats.jumps,2);
 // This additional target was outside the first two jumps.
 const next=merc(65);last.hp=.001;b.tick++;b.virusStep();
 near(next.virus.power,.512);near(next.virus.life,5);assert.equal(b.stats.jumps,3);
 b.defeatMerc(last);assert.equal(b.stats.jumps,3);
}
{
 const {b,merc,zed,frame}=arena();
 assert.ok(!b.ability('golem'));assert.ok(!b.ability('frenzy'));
 const z=zed(145),a=zed(255),c=zed(475),m=merc(610);
 const open=b.f;
 b.f=new Field(['#######','#######','###.###','#######']);z.x=168;
 assert.ok(!b.ability('golem'));assert.equal(b.cool.golem,0);
 b.f=open;z.x=145;
 assert.ok(b.ability('golem'));const g=b.zeds.find(z=>z.golem);
 assert.ok(g&&g.summoned&&g.max===300);assert.equal(b.stats.golems,1);
 b.cool.golem=0;assert.ok(!b.ability('golem'));
 for(const ally of [a,z,c])ally.hp=10;
 const raw=40,net=raw*(1-mitigation(g));b.hit(g,raw,m);
 near(g.hp,300-net);near(z.hp,10+net);near(a.hp,10+net);near(c.hp,10);
 // Last hit is capped at the remaining HP, not at incoming damage.
 g.hp=4;a.hp=a.max-1;const rank=m.star;
 b.hit(g,500,m);near(z.hp,14+net);near(a.hp,a.max);near(c.hp,10);
 near(b.stats.bloodHealing,2*net+5);
 assert.ok(g.dead&&!b.pools.length);assert.equal(m.star,rank);
 assert.ok(b.ability('golem'));
 const fresh=b.zeds.find(u=>u.golem);
 assert.ok(Math.hypot(z.x-fresh.x,z.y-fresh.y)>=bodyGap(z,fresh));
 assert.equal(b.converted,3);
}
{
 const {b,merc,zed}=arena();
 const z=zed(168),m=merc(440);
 b.promoteZombie(z,8);while(b.offer)b.chooseEvolution(b.offer.ids[0]);
 b.f=new Field(['############','#...#......#','#...#......#','#...#......#','############']);
 assert.ok(b.ability('golem'));
 const g=b.zeds.find(u=>u.golem);assert.equal(g.star,8);near(g.max,300*healthFactor(8));
 assert.ok(b.f.visible(z,g)&&Math.hypot(z.x-g.x,z.y-g.y)<40);
 // Move the zombie across the wall but keep it within healing range.
 z.x=262;assert.ok(!b.f.visible(g,z)&&Math.hypot(z.x-g.x,z.y-g.y)<145);
 z.hp=2;b.hit(g,40,m);near(z.hp,2);
 b.pools=[{...at(g.x,g.y),rank:1,ready:0,life:44}];b.zombie(g);
 assert.ok(!b.pools[0].used);assert.equal(g.star,8);
}
{
 const {b,merc,zed,frame}=arena();
 const z=zed(144,'heavy');merc(600);z.cd=2;
 assert.ok(b.ability('frenzy'));near(z.cd,1.25);
 const old=z.x;frame(1);near(z.x-old,32*.75*1.6*STEP);
 frame(118);assert.ok(b.frenzy>0);frame(1);assert.equal(b.frenzy,0);
 assert.ok(!b.ability('frenzy'));
 for(const retired of ['rally','surge','bloom'])assert.ok(!b.ability(retired,at(340)));
}
console.log('PASS: Wither timing and 100/80/64/51.2% spread, interrupts, Golem healing, LOS, fatal hits, Frenzy and targeting.');
