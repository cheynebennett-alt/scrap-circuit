// New arrivals must equip the actual unclaimed gold kits. Exercise every
// weapon, active ability and ammo type as well as the complete wreck cycle.
const assert=require('node:assert/strict');
const {Battle,Field,useGear,packWeapons,packAbilities,gearPower}=require('./sim.js');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' expected '+b);
const point=(x,y=168)=>({x,y});
function lane(){
  const b=new Battle(6,false,{},513,true);
  const wall='#'.repeat(21),row='#'+'.'.repeat(19)+'#';
  b.f=new Field([wall,row,row,row,row,row,wall]);
  b.started=true;b.units=[];b.refresh();b.next=Infinity;b.wave=10;
  return b;
}
function target(b,x){
  const z=b.spawn(point(x),0,0,'medic');b.hurtMerc(z,100000);b.turn(z);
  z.max=z.hp=100000;z.protection=0;z.cd=z.signatureCD=z.poolCD=z.summonCD=100;
  b.packs=[];b.events=[];b.refresh();return z;
}
const noRoll=()=>assert.fail('Existing items must not reroll');
for(const weapon in packWeapons)for(const ability in packAbilities)for(const ammo of ['ricochet','penetration']){
  const b=lane(),origin=b.mechPoint(),front=target(b,origin.x+70),back=target(b,origin.x+134);
  const loot=b.rollPack({...point(70),weapon,ability,ammo,rank:3,mechPack:true,ready:100,life:Infinity});
  b.packs=[loot];b.gearRoll=b.ammoRoll=noRoll;
  const boss=b.spawnMech();b.refresh();
  assert.equal(b.packs.length,0);assert.ok(loot.used);
  assert.equal(boss.star,13);assert.equal(boss.gear,1);assert.equal(boss.protection,5);
  assert.deepEqual([boss.weapons,boss.abilities,boss.ammo],[{[weapon]:1},{[ability]:1},{[ammo]:1}]);
  assert.deepEqual(boss.gearCD,{[weapon]:0,[ability]:0});
  b.mechAttack(boss);useGear(b,boss);
  assert.deepEqual([front.hp,back.hp,b.stats.packShots,b.stats.packCasts],[100000,100000,0,0]);
  boss.protection=0;boss.hp-=100;
  b.mechAttack(boss);
  assert.equal(b.events.filter(e=>e.boss&&e.key==='heavy').length,2);
  close(100000-front.hp,2*12*2.3*.95);
  close(100000-back.hp,(100000-front.hp)*(ammo==='penetration'?.5:.4));
  const hp=front.hp+back.hp;
  useGear(b,boss);
  assert.ok(front.hp+back.hp<hp);assert.ok(b.events.some(e=>e.key==='packShot'&&e.id===weapon));
  assert.ok(b.events.some(e=>e.key==='packCast'&&e.id===ability));
  close(boss.gearCD[weapon],packWeapons[weapon].seconds/2.3-(ability==='haste'?.3*2.3:0));
  close(boss.gearCD[ability],packAbilities[ability].seconds/2.3);
  if(ability==='repair')close(boss.hp,boss.max-100+12*2.3);
  if(ability==='siphon')close(boss.hp,boss.max-100+8*2.3*.95);
  if(ability==='barrier')close(boss.blockFraction,.3*2.3);
  useGear(b,boss);assert.deepEqual([b.stats.packShots,b.stats.packCasts],[1,1]);
}
{
  // A Merc secures one kit, leaving four shares from a 203-star wreck.
  // An ordinary pack with legacy item fields must only contribute 1 star.
  const b=lane();b.wave=5;
  let roll=0;b.gearRoll=()=>[0,.2,0,.2,.2,0,.2,0,.2,.2][roll++];
  b.ammoRoll=()=>roll<7?0:.99;
  const first=b.spawnMech();
  b.promote(first,198);first.protection=0;
  b.gearRoll=b.ammoRoll=noRoll;
  b.hurtMerc(first,first.max*200);
  const shares=b.packs.slice();
  assert.deepEqual(shares.map(p=>p.rank),[41,41,41,40,40]);
  const claimed=shares[0],m=b.spawn(claimed,1,0,'medic');
  b.time=claimed.ready;b.collectPack(m);assert.ok(claimed.used);assert.equal(m.star,41);
  b.packs.push({...point(120),rank:200,ready:100,life:Infinity,weapon:'cryo',ability:'siphon',ammo:'ricochet'});
  b.wave=10;
  b.gearRoll=b.ammoRoll=noRoll;
  const second=b.spawnMech();
  assert.equal(second.star,173);assert.equal(second.gear,4);
  assert.equal(m.star,41);assert.equal(m.gear,1);assert.equal(b.recovered,1);
  assert.deepEqual([second.landingPacks,second.landingGold,second.landingGoldStars,second.landingStars],[5,4,162,163]);
  assert.deepEqual(second.weapons,{rail:1,scatter:3});
  assert.deepEqual(second.abilities,{repair:2,pulse:2});
  assert.deepEqual(second.ammo,{penetration:2,ricochet:2});
  close(gearPower(second,'scatter'),1.5);close(gearPower(second,'repair'),1.25);
  close(gearPower(second,'penetration'),.625);close(gearPower(second,'ricochet'),.5);
  assert.equal(b.packs.length,0);assert.ok(shares.every(p=>p.used));
  // The next five shares carry just the four unclaimed kits. The third
  // Mech absorbs all five shares, including the star-only one in flight.
  second.protection=0;b.hurtMerc(second,second.max*200);
  assert.deepEqual(b.packs.map(p=>p.rank),[35,35,35,34,34]);
  assert.ok(b.packs.every(p=>p.ready>b.time));
  assert.deepEqual(b.packs.map(p=>p.kits.length).sort(),[0,1,1,1,1]);
  assert.deepEqual(b.packs.flatMap(p=>p.kits),shares.slice(1).flatMap(p=>p.kits));
  b.wave=15;
  const third=b.spawnMech();
  assert.equal(third.star,188);assert.equal(third.gear,4);assert.equal(third.packsTaken,5);
  assert.deepEqual(third.weapons,{rail:1,scatter:3});assert.deepEqual(third.abilities,{repair:2,pulse:2});
  assert.deepEqual(third.ammo,{penetration:2,ricochet:2});
  assert.equal(b.stats.packsConsumed,10);assert.equal(b.packs.length,0);
}
console.log('PASS: Gold inheritance, 72 Mech loadouts, cannon ammo, ability cooldowns, delayed shares and exact three-boss payouts.');
