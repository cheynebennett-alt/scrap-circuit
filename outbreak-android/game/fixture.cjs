// Exercise ordinary pickups in the battle that will scatter the wreck.
// Keep the stack together to check the one-pack-per-contact rule.
const assert=require('node:assert/strict');
function collectForMech(b,boss,items){
  assert.ok(boss.boss);
  const start=boss.star,gear=boss.gear,consumed=b.stats.packsConsumed,recovered=b.recovered;
  const stack=items.map(item=>b.rollPack({life:44,ready:b.time,...item,x:boss.x,y:boss.y}));
  b.packs.push(...stack);
  b.time=Math.max(b.time,...stack.map(p=>p.ready));
  if(boss.protection>0){
    b.collectPack(boss);
    assert.ok(stack.every(p=>!p.used));
    assert.equal(boss.gear,gear);assert.equal(boss.star,start);
    boss.protection=0;
  }
  for(const [i,p] of stack.entries()){
    const before=[p.weapon,p.ability,p.ammo];
    b.collectPack(boss);
    assert.ok(p.used);
    assert.equal(boss.star,start+i+1);assert.equal(boss.gear,gear+i+1);
    assert.deepEqual([boss.lastWeapon,boss.lastAbility,boss.lastAmmo],before);
    assert.ok(stack.slice(i+1).every(q=>!q.used));
  }
  b.collectPack(boss);
  assert.equal(boss.star,start+stack.length);
  assert.equal(b.stats.packsConsumed,consumed+stack.length);
  assert.equal(b.recovered,recovered);
}
module.exports={collectForMech};
