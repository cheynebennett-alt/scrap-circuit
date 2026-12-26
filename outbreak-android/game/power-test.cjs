// Measure fire, healing and ammunition after real pickups. Ordinary pickups
// only affect rank. Test five starter kits in each previously unequipped Mech.
const assert=require('node:assert/strict');
const {collectForMech}=require('./fixture.cjs');
const {Battle,Field,strength,useGear,stats}=require('./sim.js');
const close=(a,b,what)=>assert.ok(Math.abs(a-b)<1e-7,what+': got '+a+', expected '+b);
const pos=({x,y})=>({x,y});
const floor=b=>b.packs.filter(p=>!p.used&&p.life>0);
function encounter(n,ammo){
  const b=new Battle(6,false,{},117);
  b.units=[];b.refresh();b.time=10;b.wave=5;
  const wall='#'.repeat(33),row='#'+'.'.repeat(31)+'#';
  b.f=new Field([wall,row,row,row,wall]);
  b.specRoll=()=>.99; // Isolate gear damage below by suppressing extra combat shots.
  b.combatRoll=()=>.5;
  const centre=b.mechPoint();
  function target(dx,dy){
    const z=b.spawn({x:centre.x+dx,y:centre.y+dy},0,0,'scout');
    b.hurtMerc(z,z.max*101);b.turn(z);
    z.hp=z.max=50000;z.traits={};z.genes={};z.damageFactor=1;z.protection=0;
    return z;
  }
  const front=target(206,0),second=ammo==='penetration'?target(266,0):target(206,60);
  b.refresh();
  b.packs=[]; // Ignore the two targets' conversion drops.
  // Issue identical gold kits to isolate the duplicate bonus.
  function forceKit(){
    let roll=0;
    b.gearRoll=()=>[0,.2][roll++%2];
    b.ammoRoll=()=>ammo==='penetration'?0:.99;
  }
  forceKit();
  const boss=b.spawnMech();b.refresh();
  assert.equal(boss.star,b.wave);
  collectForMech(b,boss,Array.from({length:n},()=>({weapon:'rail',ability:'repair',ammo})));
  const bossRank=n===8?203:200;
  b.promote(boss,bossRank-boss.star);
  assert.equal(boss.star,bossRank);
  function checkPower(u,copies){
    Object.assign(u,centre);b.refresh();
    u.skills={dash:1}; // Pure equipment measurement, no milestone damage.
    // Vigor on boss destruction recalculates both targets' maximum HP.
    for(const dummy of [front,second]){assert.ok(!dummy.dead);dummy.hp=dummy.max=50000}
    const combined=1+.25*(copies-1);
    const ammoRatio=Math.min(1,(ammo==='penetration'?.5:.4)*combined);
    // One visible zombie outside laser and siphon ranges.
    second.protection=3;
    u.gearCD.rail=u.gearCD.repair=0;
    // Leave enough missing health to measure the full heal.
    u.hp=u.max/10;
    const hp=u.hp,before=front.hp,scale=strength(u.star);
    // A second call before cooldown must not apply either effect again.
    useGear(b,u);
    useGear(b,u);
    close(before-front.hp,13*.95*scale*combined,'rail damage');
    close(u.hp-hp,12*scale*combined,'repair');
    u.hp=u.max;
    // A second zombie behind the first isolates penetration. Moving it
    // sideways isolates ricochet. No class specials or extra targets.
    second.protection=0;u.signatureCD=10;u.cd=0;
    const firstHP=front.hp,secondHP=second.hp;
    b.merc(u);
    const shot=stats.scout[1]*.95*scale;
    close(firstHP-front.hp,shot,'primary damage');
    close(secondHP-second.hp,shot*ammoRatio,ammo);
  }
  assert.equal(boss.gear,0);assert.equal(boss.packsTaken,n);
  boss.protection=0;
  const hp=front.hp;
  useGear(b,boss);assert.equal(front.hp,hp);
  b.gearRoll=b.ammoRoll=()=>assert.fail('A starter kit was rerolled');
  b.hurtMerc(boss,boss.max*101);
  const drops=floor(b);
  assert.equal(drops.length,5);
  assert.equal(new Set(drops.map(p=>p.x+','+p.y)).size,5);
  for(const [i,p] of drops.entries()){
    assert.ok(p.mechPack);assert.equal(p.rank,40+Number(n===8&&i<3));
    assert.deepEqual([p.sourceId,p.sourceRank,p.shareIndex,p.shareCount],[boss.id,boss.star,i+1,5]);
    assert.deepEqual([p.weapon,p.ability,p.ammo],['rail','repair',ammo]);
    assert.equal(p.inherited,undefined);
  }
  b.gearRoll=b.ammoRoll=()=>assert.fail('Existing equipment was rerolled');
  function pickup(m,p){
    Object.assign(m,pos(p));b.time=Math.max(b.time,p.ready);
    const origin=pos(front);
    Object.assign(front,pos(p));b.collectPack(front);Object.assign(front,origin);
    assert.ok(!p.used,'Zombie took mech salvage');
    const count=b.recovered,before=m.star;
    b.collectPack(m);b.collectPack(m);
    assert.ok(p.used);assert.equal(b.recovered,count+1);assert.equal(m.star,before+(p.mechPack?p.rank:1));
  }
  function check(m,copies,rank){
    assert.equal(m.star,rank);
    assert.equal(m.gear,copies);
    assert.deepEqual(m.weapons,{rail:copies});
    assert.deepEqual(m.abilities,{repair:copies});
    assert.deepEqual(m.ammo,{[ammo]:copies});
    checkPower(m,copies);
  }
  return {b,drops,pickup,check,forceKit};
}
for(const ammo of ['penetration','ricochet']){
  for(const n of [1,5,8]){
    const {b,drops,pickup,check}=encounter(n,ammo);
    for(const p of drops){
      const m=b.spawn(p,0,0,'scout');
      if(p===drops[0]){
        b.collectPack(m);assert.ok(!p.used,'Picked up before landing');
      }
      pickup(m,p);check(m,1,p.rank);
    }
    assert.equal(floor(b).length,0);
  }
  // Reunite all ten kits from two bosses and verify both ammo caps.
  {
    const {b,drops,pickup,check,forceKit}=encounter(1,ammo);
    const m=b.spawn(drops[0],0,0,'scout');
    // Secure all five kits before the next landing can reclaim them.
    let total=0,copies=0;
    for(const p of drops){
      pickup(m,p);check(m,++copies,total+=p.rank);
    }
    assert.equal(total,200);assert.equal(floor(b).length,0);b.wave=10;
    forceKit();
    const later=b.spawnMech();
    assert.equal(later.star,10);assert.equal(later.gear,0);
    collectForMech(b,later,[{weapon:'rail',ability:'repair',ammo}]);
    b.promote(later,205-later.star);assert.equal(later.star,205);
    b.gearRoll=b.ammoRoll=()=>assert.fail('A starter kit was rerolled');
    later.protection=0;b.hurtMerc(later,later.max*101);
    const other=floor(b).filter(p=>p.sourceId===later.id);
    assert.equal(other.length,5);assert.equal(floor(b).length,5);
    for(const p of other){
      pickup(m,p);check(m,++copies,total+=p.rank);
    }
    check(m,10,405);
    // An ordinary pack cannot improve equipment, even with old save fields.
    const fake={...pos(m),ready:b.time,life:44,rank:99,weapon:'rail',ability:'repair',ammo,inherited:{gear:100}};
    b.packs.push(fake);pickup(m,fake);check(m,10,406);
  }
}
console.log('PASS: Real mech pickups, starter kits, rail damage, healing, ammo caps, stacked kits from two bosses and star-only Merc packs.');
