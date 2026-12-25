// Isolated test fixture for the fractional legacy loadout calculations.
// Only a regular merc in a separate arena collects the supplied copies.
// The live battle, its loot and its random streams are never consumed.
const assert=require('node:assert/strict');
const {Battle}=require('./sim.js');
function equipFixture(boss,items){
  assert.ok(boss.boss);
  assert.equal(boss.gear,0);
  const arena=new Battle(6,false,{},119),centre=arena.mechPoint();
  const donor=arena.spawn(centre,0);
  for(const {weapon,ability,ammo} of items){
    const p=arena.rollPack({...centre,weapon,ability,ammo,life:44,ready:0});
    arena.packs.push(p);arena.collectPack(donor);assert.ok(p.used);
  }
  assert.equal(donor.gear,items.length);
  for(const key of ['gear','weapons','abilities','ammo','gearCD','lastWeapon','lastAbility','lastAmmo'])
    boss[key]=donor[key];
}
module.exports={equipFixture};
