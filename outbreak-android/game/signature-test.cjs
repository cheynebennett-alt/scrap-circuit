// Run with node game/signature-test.cjs. Exercise real promotions and conversions.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,signatures,signatureCooldown,roles}=require('./sim.js');
const slots={heavy:2,scout:1,medic:4,cqc:3,commander:5};
const sides=['merc','zombie'];
const events=(b,key)=>b.events.filter(e=>e.key===key);
function convert(b,u){
  b.hurtMerc(u,u.hp*101);
  b.turn(u);
  assert.equal(u.team,'zombie');
}
function group(kind,side,rank){
  const b=new Battle();
  b.units=[];b.started=true;
  b.f=new Field(['##########','#........#','#........#','#........#','#........#','##########']);
  b.combatRoll=()=>.5;
  const spawn=(team,x,y,type='scout',stars=0)=>{
    const unit=b.spawn({x,y},slots[type]);
    b.promote(unit,stars);
    if(team==='zombie'){convert(b,unit);unit.protection=0}
    assert.equal(unit.star,stars);
    return unit;
  };
  const other=side==='merc'?'zombie':'merc';
  const u=spawn(side,200,144,kind,rank),target=spawn(other,228,144);
  const allies=[spawn(side,182,121),spawn(side,182,167)];
  const enemies=[spawn(other,254,136),spawn(other,251,164),spawn(other,282,145),spawn(other,275,173)];
  for(const a of allies){a.hp=a.max*.5;a.cd=1;a.slow=.7;a.chill=.8}
  // Enough HP to observe statuses even when the test attacker has 200 stars.
  for(const v of enemies){v.hp=v.max=5000;v.cd=0;v.chill=.8;if(other==='zombie')b.ignite(v,u)}
  u.classCD=4;u.medicCD=3;u.hp=u.max*.75;
  b.refresh();b.packs=[];b.events=[];
  return {b,u,target,allies,enemies};
}

// Count the affected fighters, not just the animations. A single volley
// may generate several effects, but only spends one cooldown.
function checkImpact({b,u,allies,enemies},elite){
  const merc=u.team==='merc',count=elite?2:1,scale=1+u.star/10;
  const hurt=enemies.filter(a=>a.hp<a.max);
  const healed=allies.filter(a=>a.hp>a.max*.5);
  switch(u.kind){
    case 'commander':
      if(merc)assert.equal(allies.filter(a=>a.cd===0).length,count);
      else {assert.equal(hurt.length,count);assert.ok(hurt.every(a=>a.cd>0))}
      break;
    case 'rifle':
      if(merc)assert.equal(allies.filter(a=>a.cd===Math.max(0,1-(elite ? .7:.4)*scale)).length,count);
      else assert.equal(allies.filter(a=>!a.slow && a.frenzy===(elite?2.5:1.5)*scale).length,count);
      break;
    case 'cqc':
      assert.equal(hurt.length,count);
      if(merc||elite)assert.ok(hurt.every(a=>a.slow>0));
      if(!merc)assert.ok(hurt.every(a=>a.cd>0));
      break;
    case 'heavy':
      if(merc)assert.equal(allies.filter(a=>a.ward===3*scale && a.blockFraction===Math.min(.99,(elite ? .55 : .4)*scale)).length,count);
      else{
        assert.equal(hurt.length,count);
        assert.ok(hurt.every(a=>!a.incubate && a.cd===Math.min(1.5,.55*scale) && (elite?a.slow===Math.min(4,1.2*scale):!a.slow)));
      }
      break;
    case 'scout':
      if(merc)assert.equal(enemies.filter(a=>a.slow===Math.min(4,(elite?1.6:1.1)*scale)).length,count);
      else{assert.equal(hurt.length,count);assert.equal(u.classCD,Math.max(0,4-count*scale))}
      break;
    case 'grenadier':
      if(merc)assert.equal(hurt.length,2*count);
      else{
        assert.equal(b.gas.length,count);
        assert.ok(b.gas.every(g=>g.life===1.4 && g.damage===2*scale && (g.choke>0)===elite));
      }
      break;
    case 'medic':
      assert.equal(healed.length,merc?count:1);
      if(merc){
        assert.ok(healed.every(a=>!a.chill && !a.slow));
        assert.equal(u.medicCD,elite?Math.max(0,3-scale):3);
      }else{
        assert.equal(hurt.length,count);
        assert.equal(u.hp>u.max*.75,elite);
      }
      break;
    case 'sniper':
      assert.equal(hurt.length,count);
      if(!merc)assert.equal(b.stats.shatters,count);
      break;
    case 'flame':
      assert.equal(hurt.length,elite?3:1);
      if(!merc)assert.ok(hurt.every(a=>!a.incubate && (elite?a.slow===Math.min(4,scale):!a.slow)));
      break;
  }
}

// Every signature belongs to one class and one side. Failed attempts must
// leave the ability ready for when another valid target appears in sight.
assert.deepEqual(new Set(Object.keys(signatures)),new Set(Object.keys(roles)));
const names=new Set();
for(const kind of Object.keys(slots))for(const side of sides){
  const label=kind+' '+side;
  const {name,desc,elite}=signatures[kind][side];
  assert.ok(name && desc && elite && !names.has(name),label+' unique signature and tier descriptions');
  names.add(name);
  for(const rank of [1,2,3,4,5,100,200]){
    const fixture=group(kind,side,rank);
    const {b,u,target,allies,enemies}=fixture;
    const context=label+' at '+rank+' stars';
    const reject=()=>{
      assert.equal(b.signature(u,target),false,context);
      assert.ok(!u.signatureCD && !events(b,'signature').length,context+' should stay ready');
    };
    if(rank<2){reject();continue}
    for(const key of ['dead','incubate','protection']){
      const before=u[key];u[key]=1;reject();u[key]=before;
    }
    const all=b.units;
    b.units=[u,target];b.refresh();
    reject(); // Solo fights have no secondary targets.
    b.units=all;b.refresh();
    for(const v of [...allies,...enemies])v.protection=3;
    reject(); // A shielded unit cannot be used as a secondary target.
    for(const v of [...allies,...enemies])v.protection=0;
    assert.equal(b.signature(u,target),true,context);
    assert.equal(u.signatureCD,signatureCooldown(rank),context+' cooldown');
    assert.equal(b.signature(u,target),false,context+' cannot repeat immediately');
    const fx=events(b,'signature');
    assert.ok(fx.length>0 && fx.every(e=>e.side===side && e.kind===kind && e.elite===(rank>=(side==='merc'?4:5))),context+' combat effect');
    assert.equal(b.stats[side+'Signatures'],1);
    assert.equal(b.stats.eliteSignatures,Number(rank>=(side==='merc'?4:5)));
    checkImpact(fixture,rank>=(side==='merc'?4:5));
  }
  // The near corner of a pillar blocks the secondary group from both
  // fighters. All units are within ordinary area-of-effect distance.
  const {b,u,target,allies,enemies}=group(kind,side,5);
  b.f=new Field(['##########','#........#','#........#','#....#...#','#........#','##########']);
  Object.assign(u,{x:229,y:161});
  Object.assign(target,{x:229,y:180});
  for(const v of [...allies,...enemies]){
    Object.assign(v,{x:257,y:133});
    assert.ok(!b.f.visible(u,v) && !b.f.visible(target,v));
  }
  assert.equal(b.signature(u,target),false,label+' must respect cover');

  // Exercise the calls from regular gunfire and bite resolution as well.
  const live=group(kind,side,2);
  live.u.cd=0;live.u.grenadeCD=4;
  live.b[side](live.u);
  assert.equal(live.b.stats[side+'Signatures'],1,label+' activates in combat');
  assert.ok(live.target.hp<live.target.max,label+' still hits its primary target');
}
assert.ok(signatureCooldown(2)>signatureCooldown(100));
assert.ok(signatureCooldown(10000)>0,'High stars keep a finite cooldown');

// A cover shield softens only the first hit. Merc cooldowns and wards must
// disappear when a veteran becomes a protected zombie.
{
  const {b,u,target,allies}=group('heavy','merc',5);
  assert.ok(b.signature(u,target));
  const a=allies[0],hp=a.hp;
  b.hurtMerc(a,20);assert.equal(a.hp,hp-20*.95*(1-.55*1.5));
  b.hurtMerc(a,20);assert.equal(a.hp,hp-20*.95*(1-.55*1.5)-19);
  convert(b,u);
  assert.ok(!u.signatureCD && u.protection===3);
  convert(b,allies[1]);
  assert.equal(allies[1].ward,0);
}

// Six successful conversions at the edge of the window should award twice.
// Counting starts at conversion, not when the merc lost its last HP.
{
  const b=new Battle();
  b.cool.wither=5;b.cool.frenzy=3;b.cool.golem=6;
  for(let i=1;i<=6;i++){
    const u=b.units[i-1];
    b.time=(i-1)*4;b.tick=Math.round(b.time/STEP);
    b.hurtMerc(u,u.hp*2);
    assert.equal(b.chain,i-1,'Incubation does not count as conversion');
    b.turn(u);
    b.turn(u); // A duplicate call cannot credit another conversion.
    const awards=Math.floor(i/3);
    assert.equal(b.chain,i);
    assert.equal(b.bestChain,i);
    assert.equal(b.chainDNA,awards);
    assert.equal(b.cool.wither,5-2*awards);
    assert.equal(b.cool.frenzy,Math.max(0,3-2*awards));
    assert.equal(b.cool.golem,6);
  }
  assert.deepEqual(events(b,'chain').map(e=>e.n),[3,4,5,6]);
  b.tick+=Math.round(4/STEP)+1;b.time=b.tick*STEP;
  convert(b,b.units[6]);
  assert.equal(b.chain,1,'A gap of more than four seconds restarts the streak');
  assert.equal(b.bestChain,6);
  assert.equal(b.chainDNA,2);
}
console.log('PASS: ten class signatures, standard and elite tiers, shields, solo duels, cooldowns and conversion chains.');
