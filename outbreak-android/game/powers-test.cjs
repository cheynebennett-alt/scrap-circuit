// Exercise the shared evolutions through legal card offers and normal combat.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,mitigation,strength,evolutionStar,schoolOf}=require('./sim.js');
const powers=['venom','bone','magnet','dread','gift','link','pack','molt','echo'];
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' should be '+expected);

function arena(seed){
  const b=new Battle(0,false,{},seed);
  const wall='#'.repeat(17),lane='#....#..........#';
  b.f=new Field([wall,lane,lane,lane,wall]);
  b.units=[];b.refresh();b.started=true;b.next=Infinity;b.choicesEnabled=true;
  b.combatRoll=()=>.5;
  return b;
}
function merc(b,x,star=0,slot=0,y=120){
  const m=b.spawn({x,y},slot);
  if(star)b.promote(m,star);
  m.cd=m.signatureCD=99;
  b.refresh();return m;
}
function turn(b,x,star=0,slot=1){
  // A Leaper at bite distance has no automatic area damage, healing or slow.
  const z=merc(b,x,star,slot);
  b.hurtMerc(z,200*z.max);b.turn(z);b.refresh();b.packs=[];
  z.protection=0;z.cd=z.signatureCD=99;
  return z;
}
function offer(id){
  for(let n=1;n<=180;n++){
    const b=arena(Math.imul(n,2654435761)>>>0),z=turn(b,216,2);
    assert.ok(b.chooseEvolution('speed'));
    if(!b.offer.ids.includes(id))continue;
    assert.ok(b.chooseEvolution(id));assert.equal(z.evolutions[id],1);
    assert.equal(b.offer,null);return {b,z};
  }
  assert.fail('Never offered '+id);
}
// Drive the normal offer generator through each possible random bin.
// No cards are injected. Only an actual offer can be accepted, ensuring
// fourth ranks and repeated powers remain reachable with the new pacing.
function samples(b){
  const draw=b.pickRoll,options=[];
  for(let i=0;i<32;i++){
    b.pickRoll=()=>(i+.5)/32;
    b.offer=null;b.prepareChoice();
    assert.deepEqual(b.offer.ids.map(id=>schoolOf(id)),['blood','unholy','frost']);
    options.push(b.offer);
  }
  b.pickRoll=draw;
  return options;
}
function advance(b,z,id){
  const threshold=evolutionStar(b.evolutionPath.length);
  b.promoteZombie(z,threshold-z.star);
  assert.equal(b.offer.star,threshold);
  b.offer=samples(b).find(deal=>deal.ids.includes(id));
  assert.ok(b.offer,'Missing '+id+' at '+threshold+'★');
  assert.ok(b.chooseEvolution(id));
  assert.equal(b.offer,null);
}
function stack(b,z,id,check=()=>{}){
  // Same-school powers skip the next deal. Choose a filler at 4/16/64★
  // and take ranks two, three and four at 8/32/128★.
  for(let rank=2;rank<=4;rank++){
    advance(b,z,id==='bone'?'vitality':'speed');
    check();
    advance(b,z,id);check();
    assert.equal(z.evolutions[id],rank);
  }
}
function bite(b,z,m){
  const before=m.hp;
  z.cd=0;b.zombie(z);z.cd=99;
  assert.ok(m.hp<before,'Expected the primary bite to land');
  return before-m.hp;
}
function steps(b,n){for(let i=0;i<n;i++)b.step()}
const second=Math.round(1/STEP);
// At the initial 2★ offer the new card is at rank one. The next earned
// star must improve this same card even without another choice.
const starBonus=u=>1+.1*u.star;

{
  // Later turns and promotions inherit the card at the same threshold.
  for(const id of powers){
    const {b}=offer(id),late=turn(b,80,2,4),catchingUp=turn(b,144,1,2);
    assert.equal(late.evolutions[id],1);
    assert.equal(catchingUp.evolutions[id],undefined);
    b.promoteZombie(catchingUp,1);
    assert.equal(catchingUp.evolutions[id],1);assert.equal(b.offer,null);
  }
}
{
  // Check the first eligible deal after a capped card has left the
  // previous draw. The cap must be respected for every random roll.
  for(const id of powers){
    const {b,z}=offer(id);
    stack(b,z,id);
    advance(b,z,'leeching');
    b.promoteZombie(z,256);
    assert.equal(b.offer.star,512);
    for(const deal of samples(b))assert.ok(!deal.ids.includes(id),id+' offered beyond rank 4');
    assert.ok(b.chooseEvolution(b.offer.ids[0]));
    if(id==='magnet'){
      // At maximum pull range the essence is close enough but behind a wall.
      assert.ok(!b.f.visible(z,{x:304,y:120}));
      b.pools=[{x:304,y:120,ready:0,life:12,rank:1}];b.zombie(z);
      assert.equal(b.absorbed,0);
    }
  }
}
{
  // Repeated bites refresh one poison. The damage is mitigated, ticks at
  // one-second intervals and stops at the third pulse.
  const {b,z}=offer('venom'),m=merc(b,194,4);
  bite(b,z,m);bite(b,z,m);
  const hp=m.hp,loss=3*strength(z.star)*(1-mitigation(m));
  steps(b,second-1);near(m.hp,hp);
  for(let i=1;i<=3;i++){
    steps(b,1);near(m.hp,hp-i*loss);
    steps(b,second-1);near(m.hp,hp-i*loss);
  }
  steps(b,2);near(m.hp,hp-3*loss);
}
{
  const {b,z}=offer('venom'),m=merc(b,194);
  bite(b,z,m);m.hp=1;
  steps(b,second);
  assert.ok(m.incubate>0);assert.equal(z.kills,1);assert.equal(z.star,3);
  assert.equal(b.offer,null,'A kill at 3★ must not interrupt combat');
  steps(b,second);assert.equal(z.kills,1);
}
{
  // A second bite partway through a second cannot postpone a pulse.
  // When the owner dies, the toxin still hurts but cannot pay a dead unit.
  const {b,z}=offer('venom'),m=merc(b,194,4);
  turn(b,540);bite(b,z,m);
  steps(b,second/2);z.x=216;z.y=120;m.x=194;m.y=120;
  bite(b,z,m);m.hp=1;b.hit(z,z.max*10,null);
  steps(b,second/2-1);near(m.hp,1);
  steps(b,1);assert.ok(m.incubate>0);assert.equal(z.kills,0);assert.equal(z.star,2);
  assert.equal(b.offer,null);
}
{
  const {b,z}=offer('bone'),barrier=.06*starBonus(z)*z.max,ratio=1-mitigation(z);
  near(z.boneHP,barrier);
  z.protection=1;b.hit(z,500,null);near(z.boneHP,barrier);z.protection=0;
  b.hit(z,barrier/(2*ratio),null);near(z.boneHP,barrier/2);near(z.hp,z.max);
  b.hit(z,(barrier/2+8)/ratio,null);near(z.boneHP,0);near(z.hp,z.max-8);
  b.promoteZombie(z,1);assert.equal(b.offer,null);near(z.boneHP,0);
  b.promoteZombie(z,1);assert.equal(b.offer.star,4);
  assert.ok(b.chooseEvolution(b.offer.ids.find(id=>id!=='bone')));
  near(z.boneHP,0);near(z.max-z.hp,8);
  const later=turn(b,90,2);near(later.boneHP,.06*starBonus(later)*later.max);
}
{
  // Half the first shield rank is spent. All future growth, including
  // Vitality, preserves this rather than granting free shield refreshes.
  const {b,z}=offer('bone');
  b.hit(z,.03*starBonus(z)*z.max/(1-mitigation(z)),null);
  stack(b,z,'bone',()=>near(z.boneHP,.06*starBonus(z)*z.max*(.5+.1*(z.evolutions.bone-1))));
  assert.equal(z.evolutions.bone,4);
  const recruit=turn(b,120,z.star);near(recruit.boneHP,.078*starBonus(recruit)*recruit.max);
}
{
  // Blood Bath heals on fresh essence, then continues briefly after pickup.
  const {b,z}=offer('mend');merc(b,520);
  b.hit(z,10,null);const wounded=z.hp;
  steps(b,second);near(z.hp,wounded);
  b.hit(z,5,null,true);const burnt=z.hp;
  steps(b,1.5*second-1);near(z.hp,burnt);
  steps(b,1);near(z.hp,burnt);
  b.pools=[{x:z.x,y:z.y,life:Infinity,rank:1,ready:b.time+1}];
  steps(b,1);near(z.hp,burnt+.025*starBonus(z)*z.max*STEP);
  b.pools[0].ready=b.time;steps(b,1);assert.equal(b.absorbed,1);
  z.hp=z.max*.5;const hp=z.hp;steps(b,1);
  near(z.hp,hp+.025*starBonus(z)*z.max*STEP);
}
{
  const {b,z}=offer('magnet');
  const pool=(d,ready=0)=>({x:z.x-d,y:120,rank:1,ready,life:15});
  const outside=pool(66),delayed=pool(48,1),inside=pool(64);
  b.pools=[outside,delayed];b.zombie(z);
  assert.equal(b.absorbed,0);
  b.pools.push(inside);b.zombie(z);
  assert.ok(!outside.used&&!delayed.used&&inside.used);
  assert.equal(b.absorbed,1);assert.equal(z.star,3);assert.equal(b.offer,null);
  // 66 units exceeds the old 64.8 radius and fits the new 70.2 radius.
  b.pools=[outside];b.zombie(z);
  assert.equal(b.absorbed,2);assert.equal(b.offer.star,4);
}
{
  const {b,z}=offer('dread'),nearby=merc(b,64),blocked=merc(b,304),far=merc(b,50);
  const protectedMerc=merc(b,130),slow=merc(b,100);
  nearby.cd=blocked.cd=far.cd=protectedMerc.cd=0;protectedMerc.protection=1;slow.cd=1;
  const damage=z.max/(1-mitigation(z));
  b.hit(z,.48*damage,null);near(nearby.cd,0);
  b.hit(z,.03*damage,null);near(nearby.cd,.35*starBonus(z));near(blocked.cd,0);
  near(far.cd,0);near(protectedMerc.cd,0);near(slow.cd,1);
  // Even after healing through the threshold, a second shriek cannot fire.
  nearby.cd=0;z.hp=z.max;b.hit(z,.6*damage,null);near(nearby.cd,0);
}
{
  const {b,z}=offer('gift'),ally=turn(b,64),blocked=turn(b,304),far=turn(b,50),healthy=turn(b,110);
  for(const u of [ally,blocked,far])u.hp=u.max*.5;
  healthy.hp=healthy.max-1;
  b.hit(z,z.max*10,null);assert.ok(z.dead);
  const healed=(.5+.10*starBonus(z))*ally.max;
  near(ally.hp,healed);near(healthy.hp,healthy.max);
  near(blocked.hp,.5*blocked.max);near(far.hp,.5*far.max);
  b.hit(z,1,null);near(ally.hp,healed);
}
{
  const {b,z}=offer('link'),m=merc(b,205,4),ally=turn(b,64),blocked=turn(b,304),far=turn(b,50);
  z.x=226; // Ally at 162, outlier at 176, reach 172.8.
  ally.hp*=.5;blocked.hp=far.hp=1;z.hp-=8;
  m.ward=1;m.blockFraction=.5;
  const before=ally.hp,loss=bite(b,z,m);
  near(ally.hp-before,.18*starBonus(z)*loss*Math.min(1,ally.max/m.max));near(z.max-z.hp,8);
  near(blocked.hp,1);near(far.hp,1);
}
{
  // A Scout has no Bulwark, so the first and later bites are comparable.
  const {b,z}=offer('pack'),m=merc(b,188,8,1),ally=turn(b,304);
  const solo=bite(b,z,m); // Close, but separated by a wall.
  ally.x=80;near(bite(b,z,m),solo);
  const empowered=(1+.12*starBonus(z))*solo;
  ally.x=96;near(bite(b,z,m),empowered);
  turn(b,150);near(bite(b,z,m),empowered);
}
{
  const {b,z}=offer('molt');merc(b,520);
  z.protection=1;z.burn=2;z.slow=2;b.zombie(z);
  near(z.burn,2);near(z.slow,2);
  z.protection=0;b.zombie(z);near(z.burn,0);near(z.slow,0);
  z.slow=15;b.zombie(z);near(z.slow,15);
  near(z.moltCD,10);
  steps(b,10*second-1);assert.ok(z.slow>0);
  steps(b,1);near(z.slow,0);
  // A new rank changes the recharge time without losing progress.
  steps(b,3*second);near(z.moltCD,7);
  stack(b,z,'molt',()=>near(z.moltCD,.7*12/(starBonus(z)*(1+.1*(z.evolutions.molt-1)))));
  assert.equal(z.evolutions.molt,4);
}
{
  const {b,z}=offer('echo');z.x=200;
  const primary=merc(b,222,10),other=merc(b,125,3),far=merc(b,108),blocked=merc(b,302);
  const immune=merc(b,226,0,0,80);immune.protection=1;
  for(let i=0;i<3;i++)bite(b,z,primary);
  near(other.hp,other.max);
  bite(b,z,primary);
  near(other.max-other.hp,8*strength(z.star)*(1-mitigation(other)));
  for(const u of [far,blocked,immune])near(u.hp,u.max);
}
// Check every rank through the armour cap and the post-cap growth curve.
{
  const {trainedHealth,evolvedHealth,veteranFire,playableKinds}=require('./sim.js');
  for(const kind of playableKinds){
    let last=[0,0,0];
    for(let star=0;star<=400;star++){
      const now=[trainedHealth(kind,star),evolvedHealth({kind,star,shared:true}),strength(star)*veteranFire(kind,star)];
      now.forEach((n,i)=>assert.ok(Number.isFinite(n)&&n>last[i],kind+' '+star+'★ growth '+i));
      last=now;
    }
  }
}

// Crossfire needs a teammate with a clear view. Extra allies do not stack.
{
  const b=arena(103),m=merc(b,210,8);
  near(b.crossfire(m),0);
  const ally=merc(b,180);near(b.crossfire(m),0);
  b.promote(m,1);const gain=b.crossfire(m);assert.ok(gain>0);
  b.promote(m,1);near(b.crossfire(m),gain*2);
  ally.x=320;near(b.crossfire(m),0);
  ally.x=180;ally.protection=2;near(b.crossfire(m),0);
  ally.protection=0;ally.incubate=4;near(b.crossfire(m),0);
  ally.incubate=0;ally.boss=true;near(b.crossfire(m),0);ally.boss=false;
  b.promote(m,80);const plateau=b.crossfire(m);
  assert.ok(plateau>gain*2&&plateau<=.5);
  b.promote(m,10);near(b.crossfire(m),plateau);
  merc(b,150);near(b.crossfire(m),plateau);
  const extra=b.crossfire(m)*strength(m.star)*m.firePower;
  b.promote(m,100);near(b.crossfire(m)*strength(m.star)*m.firePower,extra);
  const healthy=turn(b,155),weak=turn(b,180),hidden=turn(b,320);
  weak.hp*=.4;hidden.hp=1;
  assert.equal(b.focusFire(m,healthy,190),weak);
  weak.protection=2;assert.equal(b.focusFire(m,healthy,190),healthy);
}
console.log('PASS: Nine shared powers, live bites, armour, sight, timers, later recipients, rank caps, growth and Crossfire.');
