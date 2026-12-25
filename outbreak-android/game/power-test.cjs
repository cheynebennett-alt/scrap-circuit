// Exercise actual hits and heals. Fractional inventory alone cannot prove
// that a share deals its fraction of the mech's stacked, capped effects.
const assert=require('node:assert/strict');
const {collectForMech}=require('./fixture.cjs');
const {Battle,Field,strength,useGear,stats}=require('./sim.js');
const close=(a,b,what)=>assert.ok(Math.abs(a-b)<1e-7,what+': got '+a+', expected '+b);
const pos=({x,y})=>({x,y});
const floor=b=>b.packs.filter(p=>!p.used&&p.life>0);
function encounter(n,ammo,matching=false){
  const b=new Battle(6,false,{},117);
  b.units=[];b.refresh();b.time=10;b.wave=5;
  const wall='#'.repeat(33),row='#'+'.'.repeat(31)+'#';
  b.f=new Field([wall,row,row,row,wall]);
  b.specRoll=()=>.99; // Scouts take Dash, keeping bonus damage and piercing out of these measurements.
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
  const boss=b.spawnMech();b.refresh();
  assert.equal(boss.star,b.wave);
  collectForMech(b,boss,Array.from({length:n},()=>({weapon:'rail',ability:'repair',ammo})));
  const bossRank=n===8?203:200;
  b.promote(boss,bossRank-boss.star);
  assert.equal(boss.star,bossRank);
  const power=1+.25*(n-1),factor=ammo==='penetration'?.5:.4;
  const fresh=matching?ammo:ammo==='penetration'?'ricochet':'penetration';
  function checkPower(u,fraction,ordinary=0){
    Object.assign(u,centre);b.refresh();
    // Each ordinary duplicate after the first adds 25%. The inherited
    // portion already includes the boss's duplicate bonus and ammo cap.
    const bonus=ordinary?1+.25*(ordinary-1):0;
    const combined=power*fraction+bonus;
    const ammoRatio=Math.min(1,Math.min(1,factor*power)*fraction+factor*bonus);
    // One visible zombie outside laser and siphon ranges.
    second.protection=3;
    u.gearCD.rail=u.gearCD.repair=0;
    // A fresh 1★ recipient can hold the entire recovered stack. Leave
    // enough health missing to measure its full healing without clipping.
    u.hp=u.max/10;
    const hp=u.hp,before=front.hp,scale=strength(u.star);
    // A second call before cooldown must not apply either effect again.
    useGear(b,u);
    useGear(b,u);
    close(before-front.hp,13*.95*scale*combined,'rail damage');
    close(u.hp-hp,12*scale*combined,'repair');
    u.hp=u.max;
    if(u.boss)return;
    // A second zombie behind the first isolates penetration. Moving it
    // sideways isolates ricochet. No class specials or extra targets.
    second.protection=0;u.signatureCD=10;u.cd=0;
    const firstHP=front.hp,secondHP=second.hp;
    b.merc(u);
    const shot=stats.scout[1]*.95*scale;
    close(firstHP-front.hp,shot,'primary damage');
    close(secondHP-second.hp,shot*ammoRatio,ammo);
  }
  assert.equal(boss.gear,n);
  boss.protection=0;checkPower(boss,1);
  // Force the fresh set to match either all or none of the inherited IDs.
  let roll=0;
  b.gearRoll=matching?()=>[0,.2][roll++%2]:()=>.99;
  b.ammoRoll=()=>fresh==='penetration'?0:.99;
  b.hurtMerc(boss,boss.max*101);
  const drops=floor(b);
  assert.equal(drops.length,5);
  assert.equal(new Set(drops.map(p=>p.x+','+p.y)).size,5);
  for(const [i,p] of drops.entries()){
    assert.ok(p.mechPack);assert.equal(p.rank,1);
    assert.deepEqual([p.sourceId,p.sourceRank,p.shareIndex,p.shareCount],[boss.id,boss.star,i+1,5]);
    assert.deepEqual([p.weapon,p.ability,p.ammo],matching?['rail','repair',ammo]:['laser','siphon',fresh]);
    const kit=p.inherited;
    for(const count of [kit.gear,kit.weapons.rail,kit.abilities.repair,kit.ammo[ammo]])
      close(count,n/5,'copies per share');
  }
  b.gearRoll=b.ammoRoll=()=>assert.fail('Existing equipment was rerolled');
  function pickup(m,p){
    Object.assign(m,pos(p));b.time=Math.max(b.time,p.ready);
    const origin=pos(front);
    Object.assign(front,pos(p));b.collectPack(front);Object.assign(front,origin);
    assert.ok(!p.used,'Zombie took mech salvage');
    const count=b.recovered,before=m.star;
    b.collectPack(m);b.collectPack(m);
    assert.ok(p.used);assert.equal(b.recovered,count+1);assert.equal(m.star,before+1);
  }
  function check(m,shares,rank){
    assert.equal(m.star,rank);
    close(m.gear,shares*(1+n/5),'total gear');
    const ordinary=matching?shares:0;
    for(const count of [m.weapons.rail,m.abilities.repair,m.ammo[ammo]])
      close(count,n*shares/5+ordinary,'combined copies');
    if(!matching)for(const count of [m.weapons.laser,m.abilities.siphon,m.ammo[fresh]])
      close(count,shares,'fresh copies');
    checkPower(m,shares/5,ordinary);
  }
  return {b,drops,pickup,check};
}
for(const ammo of ['penetration','ricochet']){
  // A single item, five duplicates (one copy per pack, but only 40%
  // base power each) and eight duplicates (above both ammunition caps).
  for(const n of [1,5,8]){
    {
      const {b,drops,pickup,check}=encounter(n,ammo);
      for(const p of drops){
        const m=b.spawn(p,0,0,'scout');
        if(p===drops[0]){
          b.collectPack(m);assert.ok(!p.used,'Picked up before landing');
        }
        pickup(m,p);check(m,1,1);
      }
    }
    for(const matching of [false,true]){
      const {b,drops,pickup,check}=encounter(n,ammo,matching);
      let m=b.spawn(drops[0],0,0,'scout');
      for(const [i,p] of drops.entries()){
        pickup(m,p);check(m,i+1,i+1);
        if(i!==0&&i!==4)continue;
        // Relay a single fraction, then the reunited set, through death.
        b.hurtMerc(m,m.max*101);b.hurtMerc(m,m.max*101);
        const [relay]=floor(b).filter(q=>q.carrierId===m.id);
        assert.ok(relay?.mechPack);assert.equal(relay.rank,1);
        const next=b.spawn(relay,0,0,'scout');b.time=relay.ready;b.collectPack(next);
        assert.ok(!relay.used,'Picked up through a turning body');
        b.turn(m);b.refresh();assert.equal(m.gear,0);assert.deepEqual(m.shares,{});
        assert.equal(floor(b).length,5-i,'Death or conversion duplicated loot');
        pickup(next,relay);m=next;check(m,i+1,1);
      }
      assert.equal(floor(b).length,0);
    }
  }
  // Outstanding shares survive until the next boss. Two separate
  // mechs each donated a full item, so their combined power must be 2x,
  // even though two ordinary copies would have only a 25% bonus.
  {
    const {b,drops,pickup,check}=encounter(1,ammo);
    const m=b.spawn(drops[0],0,0,'scout');
    pickup(m,drops[0]);b.wave=10;
    const later=b.spawnMech();
    assert.equal(later.star,10);assert.equal(later.gear,0);
    collectForMech(b,later,[{weapon:'rail',ability:'repair',ammo}]);
    b.promote(later,205-later.star);assert.equal(later.star,205);
    b.gearRoll=()=>.99;b.ammoRoll=()=>ammo==='penetration'?.99:0;
    later.protection=0;b.hurtMerc(later,later.max*101);
    const other=floor(b).filter(p=>p.sourceId===later.id);
    assert.equal(other.length,5);assert.equal(floor(b).length,9);
    pickup(m,other[0]);check(m,2,2);
    for(const p of [...drops.slice(1),...other.slice(1)])pickup(m,p);
    check(m,10,10);
    b.promote(m,395);check(m,10,405);
  }
}
console.log('PASS: Real mech pickups. One fifth of rail damage, repair and capped ammo per share. Matching fresh gear, two carrier deaths and merging loot from two bosses verified.');
