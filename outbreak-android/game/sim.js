// Simulation coordinates are independent of screen size and screen refresh.
const CELL=48, STEP=1/30, GREEN='#c7ff3a', GOLD='#ffb952', ICE='#68eafb';
const SPAWN_PROTECTION=3;
const MECH_SHIELD=5, MECH_HP=440, LIVE_LIMIT=72;
const MECH_DROPS=5, SALVAGE_DELAY=1.5;
// Split after selecting reachable sites. Even a tiny map must return the
// complete level. Give each of the first remainder sites one extra star.
function mechShares(stars,sites=MECH_DROPS){
  const n=Math.min(stars,sites);
  if(n<1)return [];
  const base=Math.floor(stars/n),extra=stars%n;
  return Array.from({length:n},(_,i)=>base+(i<extra?1:0));
}
const MECH_RANGE=240, TAUNT_RADIUS=180;
// Stable footprints keep melee reach and narrow routes usable at any rank.
const bodyRadius=u=>u.boss||u.golem?19:14;
const bodyGap=(u,v)=>bodyRadius(u)+bodyRadius(v);
const CONTACT_EPS=1e-7;
// Round only the final headcount. Rounding each previous squad would
// accumulate error, especially in the first few waves.
const endlessSquad=wave=>Math.min(Number.MAX_SAFE_INTEGER-6,Math.round(6*1.1**(wave-1)));
// The warning stays fixed even when a veteran's blast makes cover essential.
const GRENADE_FUSE=4.2;
// Protected fighters can move and collect loot. Keep them in the live roster,
// but out of targeting, area effects, and all attack/retaliation paths.
const shielded=u=>u.protection>0;
// Crossing is symmetric. Only normal arrival and conversion shields make
// an enemy intangible. Friendly bodies and terrain keep their full size.
const phasing=u=>shielded(u)&&!u.boss&&!u.summoned&&!u.golem;
const phasesThrough=(u,v)=>u.team!==v.team&&(phasing(u)||phasing(v));
const sectors=[
  ['Intake', 'Intake Depot', 'Turn the garrison before backup arrives.',0,16,21],
  ['Foundry', 'Iron Foundry', 'Break through the blast doors. Watch for heavies.',1,19,20],
  ['Relay', 'Signal Vault', 'Scouts cover the long corridors.',2,21,19],
  ['Cooling', 'Cooling Plant', 'Watch for frost traps in the choke points.',0,23,18],
  ['Furnace', 'Furnace Nine', 'Veterans start with upgraded weapons.',1,26,17],
  ['Citadel', 'The Citadel', 'The final garrison has an elite guard.',2,29,16],
  ['Endless','Lockdown', 'Keep the horde alive through endless waves.',2,19,18]
];
const playableKinds=['heavy','scout','medic','cqc'];
const stats = {
  // Weapon range, damage, interval, merc movement and infected HP.
  rifle: [0,0,1,42,62], heavy:[198,8,.25,32,212],
  sniper:[354,39,1.34,43,135], flame:[143,14.2,.54,41,142],
  cqc:[48,26,.58,51,158], scout:[354,46,1.52,54,96], grenadier:[190,21.8,.7,40,167], medic:[205,19.5,.61,42,118]
};
// A zombie keeps the movement baseline of its former class. Only the
// Scout's Leaper form can sprint, pounce or convert buffs into travel speed.
const SHAMBLE_RATIO=.75, RUNNER_SPEED=96;
const isLeaper=u=>u.kind==='scout';
const RETREAT_CYCLE=2.5;
const TURNING_CLEARANCE=CELL+34; // Leave one tile beyond an ordinary bite.
const retreatDuration={heavy:.66,scout:.18,flame:.34};
const zombieSpeed=kind=>kind==='scout'?RUNNER_SPEED:stats[kind][3]*SHAMBLE_RATIO;
// Each star adds 10% of the base, regardless of how it was earned.
// Always derive the multiplier from the current total. Never compound a
// multiplier on promotion or rescale an already scaled hit on a bounce.
const strength=star=>1+star/10;
// Damage per hit and attack frequency each scale with strength.
const healthFactor=star=>strength(star)**2;
// Area, mobility and status effects also use the rank multiplier. Keep
// practical limits on reach and crowd control so cover and movement still work.
// HP, damage and healing have no rank cap.
const ranked=(u,base,limit=Infinity)=>Math.min(limit,base*strength(u.star));
const area=(u,r)=>ranked(u,r);
const control=(u,seconds)=>ranked(u,seconds,4);
// Positive combat buffs keep their entire duration. A ward is spent after one hit.
const boon=(u,seconds)=>ranked(u,seconds);
// All permanent armour starts from its own default, including class traits.
// Clamp the complete hit once, after conditional armour, ward and Surge.
// Spawn protection is a separately timed immunity, checked before damage.
const BASE_ARMOUR=.05, MAX_ARMOUR=.99;
const armour=(star,base)=>Math.min(MAX_ARMOUR,base*strength(star));
const rankResistance=star=>armour(star,BASE_ARMOUR);
function mitigation(u,surge=false,conditional=0){
  let fraction=u.team==='zombie'?(u.damageFactor??1):
    (u.ward>0?1-u.blockFraction:1);
  // The Brute’s innate shell eases into the common armour cap.
  if(u.shared&&u.team==='zombie'&&u.star>100){
    const reserve=Math.max(0,(armourCapStar-u.star)/(armourCapStar-100));
    fraction=1-(1-fraction)*reserve;
  }
  // An unlocked Iron hide always uses the wearer's full star multiplier.
  if(u.team==='zombie')fraction*=Math.max(.01,1-.08*effect(u,'hide'));
  if(surge&&u.team==='zombie')fraction*=.57;
  const base=u.kind==='heavy'&&!u.boss?armour(u.star,.14):rankResistance(u.star);
  if(fraction===1&&!conditional)return base;
  return Math.min(MAX_ARMOUR,1-(1-base)*fraction*(1-conditional));
}
const rankDamage=(u,raw,surge=false,conditional=0)=>raw*(1-mitigation(u,surge,conditional));
const genePower=(n,max)=>n?max*n/(n+2):0;
// Snapshot at release, or once more at sabotage using the unscaled payload.
// The warning ring and actual impact use this same, uncapped radius.
function grenadeStats(u,baseRadius,baseDamage){
  const {fuse,shrapnel}=u.skills;
  // Bonuses on the same grenade add their rank increments once each.
  const amp=jointAmp(fuse,shrapnel);
  baseRadius??=(86+(fuse?20/3:0))*amp;
  baseDamage??=(39+(shrapnel?8:0))*amp;
  const fireScale=strength(u.star);
  return {baseRadius,baseDamage,radius:baseRadius*fireScale,damage:baseDamage*fireScale,
    fireScale,burnDamage:3*fireScale,burnDuration:3*fireScale};
}
// Cooldowns stay in seconds. Each star adds 10% of base frequency, so
// a ten-star fighter takes half the time between attacks and skill uses.
const interval=(u,seconds)=>seconds/strength(u.star);
const mercBaseHP={cqc:142,rifle:100,heavy:134,sniper:94,flame:110,scout:96,grenadier:100,medic:105};
// The unranked horde needs extra HP to cross a firing lane. Squaring that
// entire advantage would overwhelm ranged fighters once bite reach grows.
// Weight the extra damage-per-second term by class, keeping starting HP.
// The second value is the growth weight at the armour cap. Plate and
// Bulwark have less effect as both sides approach 99% mitigation.
const mercGrowth={cqc:[134,138],rifle:[100,100],heavy:[126,143.5],scout:[103,105],grenadier:[98,97.5],
  medic:[105,105],sniper:[105,105.5],flame:[116,116]};
const zombieGrowth={cqc:[61,58],rifle:[24,23.03],heavy:[73,82],scout:[66,64],grenadier:[69,69.2],
  medic:[31,22],sniper:[47,45.95],flame:[42,41.62]};
const armourCapStar=Math.round((MAX_ARMOUR/BASE_ARMOUR-1)*10);
function scaledHealth(base,weights,star,form){
  const rank=Math.min(star,armourCapStar),s=strength(rank);
  const [early,late]=weights;
  // Brutes benefit from two passive armour rolls. Witches recover health
  // even in long fights, so phase in their late growth more gradually.
  const initial=early;
  const transition=form==='medic'?132:form==='heavy'?175:150;
  const weight=initial+(late-initial)*Math.max(0,(rank-transition)/(armourCapStar-transition));
  // Leapers close the distance more quickly than shamblers.
  const approachBonus=form==='scout'?6:25;
  const approach=form?(20+approachBonus*Math.min(1,rank/20))*rank/(rank+4):0;
  const hp=base*s+weight*(healthFactor(rank)-s)+approach;
  // Once armour caps, preserve the same HP-to-DPS ratio indefinitely.
  return star===rank?hp:hp*(healthFactor(star)/healthFactor(rank));
}
const mercHealth=(kind,star)=>scaledHealth(mercBaseHP[kind],mercGrowth[kind],star);
const hordeHealth=(kind,star,shell=0)=>scaledHealth(stats[kind][4],zombieGrowth[kind],star,kind)*(1+.13*shell);
// Merc training is earned by level like shared horde evolution. It never
// checks an opponent's build. The legacy benchmark mode has no training.
const trainingTable=[
  // Stars, merc max HP factor, primary weapon factor
  [1,1,1],[4,1.025,1.02],[8,1.03,1.025],[20,1.08,1.075],
  [32,1.105,1.1],[64,1.12,1.11],[100,1.13,1.12],[145,1.16,1.155],
  [188,1.17,1.151],[200,1.175,1.155]
];
function training(star,col){
  if(star<=1)return 1;
  for(let i=1;i<trainingTable.length;i++){
    const a=trainingTable[i-1],b=trainingTable[i];
    if(star<=b[0])return a[col]+(b[col]-a[col])*(star-a[0])/(b[0]-a[0]);
  }
  // Follow the widening interval between milestones beyond 200 stars.
  return trainingTable.at(-1)[col]*(1+(col===1 ? 0.025 : 0.02)*Math.log(star/200));
}
// Armour and fire training compensate for simultaneous growth of the
// horde's unlocks. Earned by stars only, independent of the enemy build.
const veteranScale=(kind,star)=>Math.min(star,250)*({heavy:.005,scout:.012,medic:.022,cqc:.014}[kind]||0);
const trainedHealth=(kind,star)=>mercHealth(kind,star)*training(star,1)*(1+.40*veteranScale(kind,Math.min(star,40)));
const jointAmp=(a,b)=>1+(Math.max(0,(a||0)-1)+Math.max(0,(b||0)-1))/10;
const backupPower=m=>m?.kind==='medic'&&m.skills.command&&m.star>=3?2*abilityWeight(m,m.skills.command):0;
const mercBackup=m=>Math.floor(backupPower(m)+(m?.backupCredit||0)+1e-8);
const medicStrength=u=>jointAmp(u.skills.medic,u.skills.stimulant);
const triageRadius=u=>area(u,118)*medicStrength(u);
const aidReach=u=>ranked(u,u.skills.stimulant?160:140)*medicStrength(u);
const dashReach=u=>ranked(u,39)*rankAmp(u.skills.dash);
const mercRange=u=>stats[u.kind][0]*(u.skills.focus?abilityWeight(u,u.skills.focus):1);
const reloadBoost=(n,base,first)=>n?first/rankAmp(n):base;
const fieldSkills={heavy:'suppress',scout:'pin',medic:'mender',cqc:'bladeguard'};
const specialties={
  suppress:['Suppressive fire','#ffbd73','Repeated bursts stagger nearby zombies and slow their advance.'],
  pin:['Pinning shot','#6ee5f5','A precision hit interrupts sprints and chills nearby zombies.'],
  mender:['Rescue beacon','#65eac5','Pulses when allies are wounded, healing nearby Mercs.'],
  bladeguard:['Blade guard','#f8cb79','A spinning counterstrike hits zombies crowding the swordsman.'],
  parry:['Parry','#76d6ed','Block part of an incoming bite. Recharges between counters.'],
  edge:['Honed edge','#ffb05e','Add cutting damage to each sword hit.'],
  lunge:['Lunge','#d8dfea','Close the last gap with a burst of forward speed.'],
  arcblade:['Sweeping cut','#ffbf58','Swing into a second nearby zombie.'],
  skewer:['Skewer','#91cbe1','Drive the blade through the target into a zombie behind it.'],
  flurry:['Double cut','#ff9055','Follow a sword hit with a rapid second strike.'],
  ricochet:['Ricochet','#ffd061','Rounds bounce to a nearby zombie for 40% damage. Ranks increase bounce damage.'],
  penetration:['Penetration','#70deff','Rounds pierce a zombie and strike one behind it for 50% damage. Ranks increase damage.'],
  multishot:['Multishot','#ffa961','Fires an extra round at a second enemy in sight. Extra ranks raise its damage from 40%.'],
  command:['Squad leader','#ffbf52','Retrieves packs faster. From 3★, calls extra troops. Ranks raise the bonus and carry fractions into later waves.'],
  shield:['Bulwark','#72cfff','Blocks 50% of a bite before star bonuses, up to 99% total mitigation. Extra ranks recharge the shield faster.'],
  wire:['Razor wire','#f9904c','Sets stronger traps more frequently.'],
  dash:['Smoke dash','#efa0ff','Dashes away from close attackers. Ice blocks the dash. Extra ranks shorten the wait.'],
  reflex:['Quickstep','#72dcff','Moves faster when retreating from a zombie.'],
  shrapnel:['Shrapnel','#ffb557','Increases grenade blast damage.'],
  fuse:['Bandolier','#ffe28a','Carries wider blasts and reloads grenades faster.'],
  medic:['Trauma kit','#69efbf','Restores more health to each wounded ally treated.'],
  stimulant:['Stimulant','#94f6d4','Speeds up treatment and extends healing range.'],
  focus:['Deadeye','#99d7ff','Deals extra damage to zombies more than 3 tiles away.'],
  pierce:['Piercing round','#8baaff','A shot can pierce the target and hit one zombie behind it.'],
  napalm:['Napalm','#ff9660','Burns deal more damage with each pulse.'],
  bellows:['Bellows','#ffcc97','Extends the reach and width of the flame jet.']
};
const mercOptions=kind=>kind==='cqc'?[...roles.cqc.specs,'arcblade','skewer','flurry','bladeguard']:[...roles[kind].specs,'ricochet','penetration','multishot',fieldSkills[kind]];
const skillTimers={parry:'guardCD',shield:'guardCD',dash:'dashCD',stimulant:'medicCD',fuse:'grenadeCD'};
const specTimers=['fieldCD','triageCD','medicCD','guardCD','ricochetCD','dashCD'];
const traitTimers=['summonCD','poolCD','classCD','arcCD','springCD','cinderCD','scrapCD','howlCD','frostCD'];
const rankTimers=['cd','signatureCD','build','grenadeCD',...specTimers,...traitTimers];
function addStars(u,n){
  const ratio=strength(u.star)/strength(u.star+n);
  // Preserve fraction recharged when equipment, kills or essence give stars.
  // No changes to status durations, active buffs, shields or incubation.
  for(const key of rankTimers)if(u[key]>0)u[key]*=ratio;
  for(const key in u.gearCD)u.gearCD[key]*=ratio;
  if(u.masteryCD)for(let i=0;i<2;i++)u.masteryCD[i]*=ratio;
  u.star+=n;u.scale=strength(u.star);
}
const bitePower={cqc:22,rifle:14,heavy:37,sniper:37,flame:38,scout:19,grenadier:28,medic:25};
const biteInterval=u=>isLeaper(u)?.43:u.summoned?.86:.68;
// Every merc keeps a stable class through incubation. Role genes have their own
// random stream so extra rolls cannot change class mutations or the map.
const roles={
  cqc:{specs:['parry','edge','lunge'],mutations:['barbed','gorge'],merc:'CQC',form:'Abomination',color:'#ff825b',genes:['tendril','constrict'],
    weapon:'Closes the distance and strikes with a sword. Blade upgrades add parries, lunges and follow-up cuts.',
    power:'Snags an exposed merc with a tentacle, reels them into biting range and stuns them. Cover and bodies stop the pull.'},
  heavy:{specs:['shield','shrapnel','fuse'],mutations:['shell','thorns'],merc:'Heavy Gunner',form:'Brute',color:'#ffac59',genes:['quake','plate'],
    weapon:'Slow, armoured machine gunner. Throws incendiary grenades and drops a live grenade on death.',
    power:'High health and armour. Smashes doors, slams nearby mercs and releases a toxic gas cloud on death.'},
  scout:{specs:['focus','pierce','dash'],mutations:['swift','spring'],merc:'Scout',form:'Leaper',color:'#74edff',genes:['ambush','wind'],
    weapon:'Fast sniper with high single-shot damage. Lays frost traps that slow nearby zombies and interrupt sprints.',
    power:'Fast bites and sprints. Leaps over obstacles and other units to reach a clear landing spot. Snares stop takeoff.'},
  medic:{specs:['medic','stimulant','command'],mutations:['frost','regen'],merc:'Medic',form:'Witch',color:'#dd95ff',genes:['curse','wither'],
    weapon:'Calls backup and treats nearby allies. Heals a wounded group at once. Below 60% HP, self-treatment is available once between ally treatments.',
    power:'Raises up to two Thralls. Turns nearby essence into necrotic pools that heal zombies and damage, slow and weaken mercs.'}
};
// Summons need a palette and a name for roster rendering, but have no
// individual specialties, mutations or genes in the class catalogue.
Object.defineProperty(roles,'rifle',{value:{merc:'Thrall',form:'Thrall',color:'#cbfa68',
  weapon:'Summoned by a Witch.',power:'Leaves one essence. No star bounty.',specs:[],mutations:[],genes:[]}});
// Signature skills unlock at two stars and benefit from all earned stars.
const campaignGoals=stage=>({seconds:55+5*stage,losses:6+2*stage});
const signatureCooldown=star=>5/strength(star);
const signatureEntry=(name,desc,elite)=>({name,desc,elite});
const signatures={
  cqc:{
    merc:signatureEntry('Crosscut','A sword hit cuts another nearby zombie and slows it.','Slashes two nearby zombies and stops their sprints.'),
    zombie:signatureEntry('Tendon lash','A bite lashes another merc and delays their attack.','Lashes two mercs and slows them.')
  },
  heavy:{
    merc:signatureEntry('Covering shield','Firing guards one nearby ally for 3s. They take 40% less damage from the next hit.','Guards two allies. Each blocks 55% of the next hit.'),
    zombie:signatureEntry('Fault line','A bite sends a tremor into another nearby merc, delaying their next shot.','Hits two mercs and slows them for 1.2s.')
  },
  scout:{
    merc:signatureEntry('Bola shot','Snares a second zombie near the target for 1.1s and stops its sprint.','Snares two for 1.6s.'),
    zombie:signatureEntry('Drive-by slash','Claws a second nearby merc and cuts the remaining sprint cooldown by 1s.','Slashes two mercs and trims 2s from the cooldown.')
  },
  medic:{
    merc:signatureEntry('Field surgery','Cleanses chill and slows from one wounded ally and heals them on firing.','Treats two allies and recharges the trauma kit 1s sooner.'),
    zombie:signatureEntry('Soul drain','A bite drains health from another merc and heals the most injured nearby zombie ally.','Drains two mercs. With each drain, the Witch also recovers HP.')
  }
};
const classGenes={
  tendril:['Long tendril',roles.cqc.color,'Extend the reach of the tentacle.'],
  constrict:['Constrict',roles.cqc.color,'Prolong the stun when a merc is pulled.'],
  quake:['Aftershock',roles.heavy.color,'Slams reach farther and slow everyone they hit.'],
  plate:['Bone plates',roles.heavy.color,'Reduces all damage taken by the Brute.'],
  ambush:['Ambush',roles.scout.color,'The first bite during a sprint inflicts extra damage.'],
  wind:['Tailwind',roles.scout.color,'Shortens the wait between sprints and extends each burst.'],
  curse:['Deep curse',roles.medic.color,'Extends the aura and further weakens enemy shots.'],
  wither:['Wither',roles.medic.color,'Mercs in the aura also move more slowly.'],
};
function evolveClass(u,rolls,random){
  if(u.summoned)rolls=0;
  const pair=roles[u.kind].genes;
  // A large wave can pass thousands of stars through one conversion.
  // In shared evolution mode the two genes alternate deterministically.
  if(typeof random==='number'&&rolls>0){
    const first=random%2,second=1-first;
    const extra=Math.floor(rolls/2);
    u.genes[pair[first]]=(u.genes[pair[first]]||0)+Math.ceil(rolls/2);
    if(extra)u.genes[pair[second]]=(u.genes[pair[second]]||0)+extra;
    u.lastGene=pair[rolls%2?first:second];
  }else for(let i=0;i<rolls;i++){
    const key=pair[random()<.5?0:1];
    u.genes[key]=(u.genes[key]||0)+1;u.lastGene=key;
  }
  // Called immediately after evolveUnit, which resets the base modifiers.
  const g=u.genes;
  if(u.kind==='heavy')u.damageFactor*=1-armour(u.star,genePower(g.plate,.025));
  if(u.kind==='sniper')u.biteRange+=14+ranked(u,genePower(g.barbs,11),12);
  // Apply a common ceiling after all size, claw and trait bonuses.
  // A giant still has to close in and have a clear line to its target.
  u.biteRange=Math.min(u.biteRange,82+70*u.star/(u.star+100))+8*effect(u,'talons');
  if(u.kind==='medic')u.aura=ranked(u,132+genePower(g.curse,78));
}

const gasInterval=6,gasDamage=5,openingDuration=4; // Five pulses per second at 30 Hz.
// The death cloud scales from the class and its genes once, independently
// of the short-range blast, vent and crowd-control limits.
function deathCloudStats(u){
  const native=baseDeathCloud(u),n=stacks(u,'cloud');
  if(!n)return native;
  const c=native||{radius:ranked(u,58),life:ranked(u,2),damage:ranked(u,3),choke:0};
  const amp=(native?1.2:1)*n;
  return {...c,radius:c.radius*amp,life:c.life*amp,damage:c.damage*amp};
}
function baseDeathCloud(u){
  if(u.kind==='heavy')return {radius:ranked(u,74),life:ranked(u,2.6),damage:ranked(u,4),choke:0};
  if(u.kind==='grenadier'){
    const n=u.genes.fallout;
    return {radius:ranked(u,78+genePower(n,72)),life:ranked(u,2+genePower(n,1.2)),
      damage:ranked(u,2),choke:0};
  }
  if(u.kind==='flame')return {radius:ranked(u,66+genePower(u.traits.rupture,48)),
    life:ranked(u,2.6),damage:ranked(u,gasDamage),choke:control(u,genePower(u.genes.choke,2.1))};
  return null;
}
const traits = {
  barbed:['Barbed hook','#ff9060','Tentacles tear flesh on contact.'],
  gorge:['Gorge','#ec6570','Recover health from damage dealt by bites.'],
  thorns:['Bone spurs','#ffbd7c','Returns damage to a nearby shooter when hit at close range.'],
  blast:['Concussion','#f2ed66','The death blast slows surviving mercs inside the gas.'],
  shell:   ['Carapace','#63eaff','Reduces incoming damage.'],
  swift:   ['Adrenaline','#ffe94b','Moves faster while hunting.'],
  reach:   ['Talons','#ff923f','Bites from farther away with a clear line of sight.'],
  siphon:  ['Siphon','#ff65aa','Recovers up to 10% of the HP removed by a bite.'],
  regen:   ['Regrowth','#60ffbb','Heals after 1.5s without taking damage.'],
  rupture: ['Rupture','#c68cff','Expands the Carrier’s gas cloud on death.'],
  arc:     ['Volt','#78afff','Bites arc to two more mercs. Striking a chilled target shatters ice for extra damage.'],
  spring:  ['Long jump','#b5ff5d','Leaps reach farther and recharge sooner.'],
  cinder:  ['Cinder','#ff733e','Turns incoming fire into a blast that scorches nearby mercs.'],
  scrap:   ['Saboteur','#ff77dc','Returns a grenade or rewires an armed trap to hit mercs instead. Watch for pink.'],
  howl:    ['Howl','#ba92ff','Frees nearby zombies from snares. For 2.25s, Leapers move 30% faster and other zombies bite 30% faster.'],
  frost:   ['Frostbite','#81fff7','Chills a merc on contact. Extinguishes nearby zombies in a burst of scalding steam.']
};
// The horde picks once per doubling. Each zombie gains the portion of the path
// it has earned. Card draws never advance the weapon or wave random streams.
const evo=(u,key)=>u.evolutions?.[key]||0;
// Ability rank is the number of picks of this specific power. Rank one
// unlocks it. Each repeat adds a tenth of that original effect, independently
// of unit stars, equipment or the ranks of other powers.
const rankAmp=n=>1+Math.max(0,(n||0)-1)/10;
const rankWeight=n=>n>0?rankAmp(n):0;
// Use abilityWeight for a dimension or a fraction. A hit which already
// contains strength(star) takes only its separate repeat multiplier.
const abilityWeight=(u,n)=>strength(u.star)*rankWeight(n);
const effect=(u,k)=>abilityWeight(u,evo(u,k));
const pullRadius=(n,star=0)=>n?54*rankAmp(n)*strength(star):30;
const stacks=(u,key)=>rankWeight(evo(u,key));
const boneMax=u=>.06*u.max*effect(u,'bone');
const moltTime=(n,star=0)=>12/(rankAmp(n)*strength(star));
const travelSpeed=u=>zombieSpeed(u.kind)*(1+.12*effect(u,'speed'));
const mature=star=>Math.max(0,Math.min(1,(star-80)/(armourCapStar-80)));
const veteranForms={cqc:.03,rifle:.24,heavy:0,scout:.065,grenadier:.105,medic:.174,sniper:.05,flame:.085};
// Keep Brutes above lighter forms as veterans reach the armour cap.
function formHealth(kind,star,shell){
  if(kind!=='heavy'){
    const gap=kind==='scout' ? .067*Math.min(star/4,1)*Math.max(0,1-star/90) : 0;
    return hordeHealth(kind,star,shell)*(1+gap+veteranForms[kind]*mature(star));
  }
  const pivot=86;
  if(star<=pivot)return hordeHealth(kind,star,shell);
  const start=hordeHealth(kind,pivot)/healthFactor(pivot);
  const ratio=Math.min(1,(star-pivot)/(armourCapStar-pivot));
  return (start+(86-start)*ratio**1.45)*healthFactor(star)*(1+.13*shell);
}
const veteranGuns={cqc:0,rifle:0,heavy:-.006,scout:0,grenadier:-.005,medic:.005,sniper:-.025,flame:.012};
// Smooth the loss of per-level gun upgrades as Mercs reach the first milestones.
const veteranFire=(kind,star)=>training(star,2)*(1+veteranScale(kind,star)*(1+Math.max(0,Math.min(100,star-40))/96))*(1+.065*Math.min(1,star/3))*(1+veteranGuns[kind]*mature(star));
const evolvedHealth=(u,shell=0)=>(u.shared?formHealth:hordeHealth)(u.kind,u.star,shell)*(1+.15*effect(u,'vitality'));
const alternate=n=>()=>n++%2;
const classCards={ruptureSlam:'heavy',icefall:'scout',harvest:'medic',strangle:'cqc'};
const evolutionCards={
  ruptureSlam:['Rupture','smash','#ff6972','Brutes strike a wider area and damage the main victim with their slam.',4],
  icefall:['Icefall','frost','#8ae8ff','Leapers burst into frost on landing, injuring and slowing Mercs.',4],
  harvest:['Soul harvest','curse','#a6ed6e','Witches heal nearby allies when converting essence to a pool.',4],
  strangle:['Strangle','hunt','#ff6972','Abominations reach farther and stun longer with their tentacles.',4],
  leeching:['Leeching fangs','siphon','#ff849e','Heal from HP taken with each bite.',4],
  speed:['Run speed','swift','#66e5ff','Move 12% faster when chasing.',4],
  cloud:['Death cloud','cloud','#cbfa68','Release gas on death or enhance an existing cloud.'],
  fangs:['Razor fangs','reach','#ffae68','Increase the damage of every bite.'],
  fury:['Feeding frenzy','surge','#ffdb66','Shorten the wait between bites.'],
  hide:['Iron hide','shield','#69d4ff','Reduce incoming damage up to the 99% armour cap.',4],
  mend:['Rapid healing','regen','#72f7ba','Regenerate after 1.5s without taking damage.',4],
  talons:['Long claws','hunt','#ffe086','Extend bite range by 8 through open space.',4],
  hunger:['Blood feast','feed','#ff849e','Recover 10% of maximum HP on each kill.',4],
  vitality:['Vitality','medic','#6bfac8','Raise max HP and fill the extra health.'],
  spines:['Spiked hide','thorns','#ed97ff','Return 4 base damage to close attackers.',5],
  burst:['Death blast','rupture','#ff9b68','Explode on death or boost an existing blast.'],
  specialist:['Class evolution','dna','#d2acff','Unlock the second trait of each zombie’s class.',1],
  venom:['Toxic bite','venom','#b4ee62','Poison bitten mercs for 3s. Bites refresh the toxin.',4],
  bone:['Bone shield','bone','#94deff','Gain a shield after armour. Repeats add only the extra shield HP.',4],
  magnet:['Essence pull','magnet','#b49bff','Collect visible essence from farther away.',4],
  dread:['Dread shriek','dread','#ffa45a','At half HP, delay nearby guns once per life.',4],
  gift:['Last gift','gift','#66f2d5','On death, heal allies within 132 units.',4],
  link:['Blood link','link','#ff8fae','Heal an ally from the fraction of HP bitten away.',4],
  pack:['Pack tactics','pack','#ffcf6b','Bite harder near another active zombie.',4],
  molt:['Shed skin','molt','#72e5ca','Purge fire and snares when ready.',4],
  echo:['Grave echo','echo','#d9adff','Every fourth bite hits other nearby mercs.',4],
  frostbite:['Icy grip','frost','#8bfaff','Slow bitten mercs for an extra 0.4 seconds.',4]
};
// A path stores only choices, not blank entries for the intervening levels.
// Multiplication avoids the signed 32-bit limit of bitwise shifts.
const evolutionStar=index=>2**index;
const evolutionCount=star=>star<1?0:1+Math.floor(Math.log2(star));
const evolutionSchools={
  blood:{name:'Blood',color:'#ff526b',ids:['leeching','hide','mend','hunger','vitality','bone','gift','link','ruptureSlam','strangle'],bonuses:['leech','rescue']},
  unholy:{name:'Unholy',color:'#9cea4c',ids:['cloud','burst','venom','magnet','dread','specialist','molt','harvest'],bonuses:['mist','overcharge']},
  frost:{name:'Frost',color:'#59c3ff',ids:['speed','fangs','fury','talons','spines','echo','pack','frostbite','icefall'],bonuses:['rush','winter']}
};
const schoolIndex=Object.fromEntries(Object.entries(evolutionSchools).flatMap(([school,group])=>
  [...group.ids,...group.bonuses].map(id=>[id,school])));
const schoolOf=id=>schoolIndex[id];
function schoolLedger(u){
  const totals={blood:0,unholy:0,frost:0};
  for(const key in u.evolutions)if(schoolOf(key))totals[schoolOf(key)]+=u.evolutions[key];
  if(schoolOf(u.hordeBonus))totals[schoolOf(u.hordeBonus)]++;
  return totals;
}
const bonuses=['mist','leech','rush','overcharge','rescue','winter'];
// Smaller cooldown reductions on repeated rolls keep high ranks playable.
const recharge=(seconds,n)=>seconds*(.55+1.35/(n+2));
function evolveUnit(u,rolls,random){
  if(u.summoned)rolls=0;
  for(let i=0;i<rolls;i++){
    const trait=roles[u.kind].mutations[random()<.5?0:1];
    u.traits[trait]=(u.traits[trait]||0)+1;u.lastTrait=trait;
  }
  const {shell=0,swift=0,reach=0,siphon=0,regen=0}=u.traits;
  u.damageFactor=1-armour(u.star,genePower(shell,.035));
  u.stride=1+ranked(u,genePower(swift,.09),.14);
  // Larger shamblers gain reach against rapid fire without speeding up.
  // Leapers already sprint and Stalkers get an extra claw bonus below.
  const reachGrowth=isLeaper(u)?12:u.kind==='sniper'?17:34;
  u.biteRange=34+reachGrowth*u.star/10+ranked(u,genePower(reach,16),17);
  u.lifeSteal=genePower(siphon,3.5)*strength(u.star);
  u.healing=genePower(regen,.8)*strength(u.star);
  u.scale=strength(u.star);
  u.mutated=true;
}
function rng(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pos=p=>({x:p.x,y:p.y});
function makeMap(stage,wide,seed){
  const rnd=rng(seed),w=16,h=22, rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>x&&y&&x<w-1&&y<h-1?'.':'#'));
  const put=(x,y,k)=>{rows[y][x]=k};
  // Rooms open into a central lane with a second walkable exit from each wing.
  let split=stage%3===1?[6,13,17]:stage%3===2?[4,9,16]:[5,10,16];
  if(stage===5) split=[4,8,13,17];
  let top=1;
  for(let room=0;room<=split.length;room++){
    let end=split[room]||21;
    let lane=(stage+room)%3-1;
    for(let side=0;side<2;side++){
      let left=side?10+lane:1, right=side?14:5+lane;
      let edge=side?left:right, span=right-left+1;
      let hole=top+Math.floor((end-top)*.5);
      for(let y=top;y<end;y++)put(edge,y,'#');
      put(edge,hole,(room+side+stage)%3===0?'D':'.');
      if(room%2===0&&hole>top)put(edge,hole-1,'.');
      if(end<21){
        for(let x=left;x<=right;x++) put(x,end,'#');
        let door=left+1+Math.floor(rnd()*(span-2));
        put(door,end,(side+room+stage)%2?'D':'.');
      }
      let cx=side?13:2;
      if(end-top>=4)put(cx,top+(room%2?1:end-top-2),'X');
      if(stage>0&&span>=5&&end-top>=5)put(side?12:3,top+(room%2?end-top-2:1),'X');
    }
    if(room>0&&room<split.length){
      let middle=7+lane;
      put(middle,top+1,'X');
      if((stage+room)%3===2)put(middle+1,top+1,'X');
    }
    top=end+1;
  }
  for(const [x,y,k] of [[7,1,'E'],[8,20,'E'],[1,12,'E'],[14,7,'E'],[3,2,'A'],[12,12,'B'],[3,19,'C']]) if(k==='E'||rows[y][x]==='.')put(x,y,k);
  if(wide)return rows[0].map((_,i)=>rows.map(line=>line[i]).reverse().join(''));
  return rows.map(r=>r.join(''));
}

class Field{
  constructor(map){
    this.map=map;this.w=map[0].length;this.h=map.length;this.W=this.w*48;this.H=this.h*48;
    this.raw=map.join('');this.exits=[];this.floor=[];this.doors=new Map();this.cache=new Map();
    this.edges=Array.from(this.raw,(tile,i)=>{
      let p=this.center(i);
      if(tile==='D')this.doors.set(i,{...p,i,hp:3,vertical:map[(i/this.w|0)-1][i%this.w]==='#'});
      if(tile==='E')this.exits.push(p);
      if('.ABC'.includes(tile))this.floor.push(p);
      if(this.solid(i))return [];
      return [i+1,i+this.w,i-1,i-this.w].filter(j=>!this.solid(j));
    });
  }
  center(i){return {x:48*(i%this.w)+24,y:48*Math.floor(i/this.w)+24}}
  cell(p){return Math.floor(p.y/48)*this.w+Math.floor(p.x/48)}
  solid(i){return !this.raw[i]||this.raw[i]==='#'||this.raw[i]==='X'}
  blocked(x,y){let i=Math.floor(y/48)*this.w+Math.floor(x/48);return this.solid(i)||this.doors.has(i)}
  clear(x,y,r=10){
    return !(this.blocked(x-r,y-r)||this.blocked(x+r,y-r)||this.blocked(x-r,y+r)||this.blocked(x+r,y+r));
  }
  visible(a,b,r=0){
    const n=Math.max(1,Math.ceil(dist(a,b)/10)),dx=(b.x-a.x)/n,dy=(b.y-a.y)/n;
    for(let k=1;k<=n;k++){
      const x=a.x+dx*k,y=a.y+dy*k;
      if(r?!this.clear(x,y,r):this.blocked(x,y))return false;
    }
    return true;
  }
  // Reverse breadth-first fields are shared by the whole squad, including paths through breakable doors.
  field(i){
    if(this.cache.has(i))return this.cache.get(i);
    const costs=new Int16Array(this.raw.length).fill(9999),q=[i];costs[i]=0;
    for(let k=0;k<q.length;k++){
      let u=q[k];for(let v of this.edges[u])if(costs[v]===9999){costs[v]=costs[u]+1;q.push(v)}
    }
    this.cache.set(i,costs);return costs;
  }
  towards(u,t){
    let here=this.cell(u),end=this.cell(t);
    if(here===end||this.visible(u,t,10))return t;
    const field=this.field(end);let best=here,d=Infinity;
    for(let n of this.edges[here]){
      if(field[n]>=field[here])continue;
      let k=dist(t,this.center(n))+(this.doors.has(n)?60:0);
      if(k<d){d=k;best=n}
    }
    if(this.doors.has(best))return this.doors.get(best);
    let p=this.center(best);
    // Centre ourselves before a tight corner, then skip intermediate waypoints if safe.
    if(!this.visible(u,p,10))return this.center(here);
    for(let n of this.edges[best])if(field[n]<field[best]&&this.visible(u,this.center(n),10))return this.center(n);
    return p;
  }
}
// CQC stays in close formation. Melee damage and rate already include
// unit strength. Scale only the corresponding skill bonus, never the hit twice.
function swordStats(u){
  const [range,damage,rate,speed]=stats.cqc,s=u.skills;
  return {range,damage:ranked(u,damage+4*rankWeight(s.edge))*(u.firePower||1),
    rate:interval(u,rate),speed,lunge:ranked(u,55*rankWeight(s.lunge))};
}
function tentacleStats(z){
  const extra=stacks(z,'strangle')*strength(z.star);
  return {range:ranked(z,166+genePower(z.genes.tendril,42))+28*extra,
    stun:ranked(z,.68+genePower(z.genes.constrict,.26))+.35*extra,
    damage:ranked(z,genePower(z.traits.barbed,21)),cooldown:interval(z,7)};
}

class Battle {
  constructor(stage=0,wide=false,lv={},seed=1001,shared=false){
    this.stage=stage;this.endless=stage===6;this.info=sectors[stage];this.lvl=this.endless?2:stage;
    this.r=rng(seed);this.seed=seed;
    // Keep weapon variance independent from class rolls, map layout and radio calls.
    this.combatRoll=rng(seed^0x3d293c7a);this.combatRoll();
    this.gearRoll=rng(seed^0xd8344b71);this.gearRoll();this.gearRoll();
    this.ammoRoll=rng(seed^0x17b4e291);this.ammoRoll();
    this.evolution=rng(seed^0x72a3fd11);
    this.classRoll=rng(seed^0x7ac62435);this.classRoll();
    this.hordeRoll=rng(seed^0x5ed12481);
    this.specRoll=rng(seed^0x2e7ace49);this.specRoll();
    this.evolution();this.hordeRoll();this.hordeRoll();
    // The live client enables choices before deployment. Non-interactive
    // benchmark runs can still reproduce the original automatic rules.
    this.choicesEnabled=shared;this.evolutionPath=[];this.pathRanks={};
    this.bonusSource=null;this.offer=null;
    this.pickRoll=rng(seed^0x4a96c7be);this.previousDraw=null;
    this.peakRank=0;
    this.chain=0;this.chainUntil=-1;this.bestChain=0;this.chainDNA=0;
    this.f=new Field(makeMap(stage,wide,seed));this.tier=Object.assign({shell:0,pace:0,cloud:0,pulse:0},lv);
    this.time=0;this.tick=0;this.started=false;this.done='';this.score=0;this.wave=0;this.next=this.info[5];this.call=null;
    this.lastWave=null;
    this.uid=0;this.units=[];this.gas=[];this.packs=[];this.pools=[];this.traps=[];this.events=[];
    this.necrotic=[];this.grenades=[];this.stats={slashes:0,pulls:0,multishots:0,golems:0,bloodHealing:0,jumps:0,summons:0,pools:0,triage:0,deathGrenades:0,mercSignatures:0,zombieSignatures:0,eliteSignatures:0,plagues:0,smashes:0,sprints:0,rends:0,weakShots:0,grenades:0,traps:0,spreads:0,ignited:0,backup:0,
      arcs:0,pounces:0,cinders:0,hacks:0,howls:0,frosts:0,shatters:0,steam:0,heals:0,blocks:0,ricochets:0,dashes:0,
      packShots:0,packCasts:0,penetrations:0,masteries:0,mechs:0,mechsDestroyed:0,packsConsumed:0};
    this.converted=0;this.bitten=0;this.recovered=0;this.absorbed=0;this.dead=0;this.breaches=0;
    this.mutation=null;this.jams=0;this.frenzy=0;this.stance='hunt';this.cool={golem:0,frenzy:0,wither:12};this.startRadius=109+this.tier.cloud*8;
    const group=this.f.floor.filter(p=>p.x>110&&p.y>110&&p.x<this.f.W-110&&p.y<this.f.H-110);
    // Keep a clear apron at each entrance for the first wave.
    let pool=this.f.floor.filter(a=>this.f.exits.every(p=>dist(a,p)>96));
    for(let n=0;n<this.info[4];n++){
      let p;
      if(n%4===0||n===5){
        // Dispersed fireteams leave the player multiple viable opening moves.
        const samples=group.filter(a=>pool.includes(a));
        for(let j=0;j<32;j++){
          const a=samples[Math.floor(this.r()*samples.length)];if(!a)break;
          if(!p||this.nearest(a,this.units).d>this.nearest(p,this.units).d)p=a;
          if(this.nearest(p,this.units).d>174)break;
        }
        this.anchor=p;
      }
      if(!p&&this.anchor){
        let choices=pool.filter(a=>dist(this.anchor,a)<=(n<5?102:88)&&this.f.visible(this.anchor,a));
        p=choices[Math.floor(this.r()*choices.length)];
      }
      if(!p)p=pool[Math.floor(this.r()*pool.length)];
      pool.splice(pool.indexOf(p),1);
      this.spawn(p,n);
    }
    this.refresh();
  }
  spawn(p,n,wave=0,forcedKind=null){
    const lv=this.lvl+Math.floor(wave/2);
    // Every squad mixes the four roles. Rotate the starting role for waves.
    const squad=['heavy','scout','heavy','cqc','medic','scout','medic','cqc'];
    const kind=forcedKind==='rifle'?'rifle':playableKinds.includes(forcedKind)?forcedKind:
      squad[(n+(wave?wave*2+(this.seed>>>0):0))%squad.length];
    // Introduce stronger defenders gradually. Most starting units still have no rank.
    const leader=wave===0&&n===6?[1,2,2,3,3,4,3][this.stage]:0;
    // Put a specialist in each wave from the second. In Lockdown a veteran
    // leads every fifth wave. No hidden changes to damage at equal rank.
    const specialist=wave>=2&&n===0?2+Math.floor((wave-2)/3)+Math.floor(this.lvl/3):0;
    const elite=this.endless&&specialist&&wave%5===0?Math.max(5,specialist+2):0;
    const star=kind==='rifle'?0:Math.max(leader,specialist,elite,(lv>=4&&n%3===0?1:0)+Math.floor(wave/3));
    const max=this.choicesEnabled?trainedHealth(kind,star):mercHealth(kind,star);
    let u={...pos(p),team:'merc',kind,id:++this.uid,hp:max,max,angle:this.r()*Math.PI*2,scale:strength(star),star,incubate:0,exposed:false,protection:wave?SPAWN_PROTECTION:0,
      flash:0,firing:0,cd:(.1+this.r()*.68)/strength(star),vx:0,vy:0,kills:0,gear:0,moving:false,build:(3+this.r()*5)/strength(star),slow:0,order:'guard',advance:wave?7:0,
      signatureCD:0,ward:0,weak:0,wither:0,grenadeCD:0,burn:0,fireLock:0,skills:{},specs:[],upgrades:[],packsTaken:0,virus:null,triageCD:0,medicCD:0,guardCD:0,retreatTime:0,ricochetCD:0,dashCD:0,chill:0};
    clearKit(u);u.firePower=this.choicesEnabled?veteranFire(kind,star):1;this.rankSpecialties(u);
    if(wave&&(star||kind==='scout'))u.build*=.2;
    this.units.push(u);return u;
  }
  refresh(){
    this.mercs=this.units.filter(u=>u.team==='merc'&&!u.incubate&&!u.dead);
    this.zeds=this.units.filter(u=>u.team==='zombie'&&!u.dead);
    this.guardian=this.zeds.find(z=>z.golem);
    this.turning=this.units.filter(u=>u.incubate>0);
  }
  event(key,p,details={}){
    if(this.events.length>=180&&['mech','wreck','wave','radio'].includes(key))this.events.shift();
    if(this.events.length<180)this.events.push({key,x:p.x,y:p.y,...details});
  }
  nearest(p,list,filter=null){
    let hit=null,d=1e6;
    for(let q of list){
      if(p===q||q.dead||q.leap||q.used||q.incubate||q.entry||shielded(q))continue;
      let v=dist(p,q);if(v<d&&(!filter||filter(q,v))){hit=q;d=v}
    }
    return {hit,d};
  }
  threat(u,others,r){
    const closest=this.nearest(u,others);
    if(closest.d>=r||this.f.visible(u,closest.hit))return closest;
    const seen=this.nearest(u,others,(v,d)=>d<=r&&this.f.visible(u,v));
    return seen.hit?seen:closest;
  }
  covers(p,r){return this.mercs.filter(u=>!u.dead&&!u.incubate&&!u.entry&&!shielded(u)&&dist(p,u)<=r&&this.f.visible(p,u))}
  valid(p){return p&&p.x>0&&p.y>0&&p.x<this.f.W&&p.y<this.f.H&&this.f.clear(p.x,p.y,2)}
  rankSpecialties(u){
    if(!playableKinds.includes(u.kind)||u.boss)return;
    const pool=mercOptions(u.kind),earned=evolutionCount(u.star);
    while(u.upgrades.length<earned){
      const k=pool[Math.floor(this.specRoll()*pool.length)];
      u.upgrades.push(k);
      if(!u.skills[k])u.specs.push(k);
      const prev=u.skills[k]||0,key=skillTimers[k];
      u.skills[k]=prev+1;
      // Preserve recharge progress on a previously unlocked ability.
      if(key&&prev&&u[key]>0)u[key]*=rankAmp(prev)/rankAmp(prev+1);
      u.lastSpec=k;
    }
  }
  promote(u,stars,kill=false,announce=true){
    if(u.team!=='merc'||u.incubate||u.dead||stars<=0)return;
    if(u.boss){
      addStars(u,stars);
      const next=MECH_HP*u.scale;
      u.hp=Math.min(next,u.hp+next-u.max);u.max=next;
      return;
    }
    const before=u.max,rolls=u.upgrades.length;
    addStars(u,stars);
    const next=this.choicesEnabled?trainedHealth(u.kind,u.star):mercHealth(u.kind,u.star);
    u.firePower=this.choicesEnabled?veteranFire(u.kind,u.star):1;
    u.hp=Math.min(next,u.hp+(next-before));u.max=next;
    this.rankSpecialties(u);
    if(!announce)return;
    const [name,color]=u.upgrades.length>rolls?specialties[u.lastSpec]:['',GOLD];
    this.event('promote',u,{unitId:u.id,earned:kill?stars:0,msg:kill?'KILL +'+stars+'★':u.star+'★'+(name?' '+name.toUpperCase():''),color});
  }
  applyPath(u){
    if(u.golem)return;
    const through=Math.min(evolutionCount(u.star),this.evolutionPath.length);
    if(u.evolvedThrough>=through)return;
    // A newly turned veteran may inherit many levels. Compute its modifiers
    // only once, and keep wounds and the fraction of the bite timer left.
    const hpRanks=evo(u,'vitality'),rateRanks=evo(u,'fury'),oldShield=boneMax(u),oldMolt=evo(u,'molt');
    while(u.evolvedThrough<through){
      const id=this.evolutionPath[u.evolvedThrough++];
      u.evolutions[id]=evo(u,id)+1;
      if(id==='specialist'&&!u.summoned){
        const trait=roles[u.kind].mutations[1];
        u.traits[trait]=1;u.lastTrait=trait;
      }
    }
    if(hpRanks!==evo(u,'vitality')){
      const old=u.max;u.max=evolvedHealth(u,this.tier.shell);
      u.hp=Math.min(u.max,u.hp+(u.max-old));
    }
    // Preserve the spent fraction when HP rises. Only a new shield
    // rank grants more protection to a zombie whose shield is broken.
    if(effect(u,'bone')){
      const n=evo(u,'bone'),was=rankWeight(u.boneRank);
      const ratio=oldShield?u.boneHP/oldShield:0;
      u.boneHP=.06*u.max*strength(u.star)*(was*ratio+rankWeight(n)-was);u.boneRank=n;
    }
    if(u.moltCD>0&&oldMolt!==evo(u,'molt'))u.moltCD*=moltTime(evo(u,'molt'))/moltTime(oldMolt);
    if(u.cd>0&&rateRanks!==evo(u,'fury'))u.cd*=(1+.12*abilityWeight(u,rateRanks))/(1+.12*effect(u,'fury'));
    evolveUnit(u,0);evolveClass(u,0);
  }
  prepareChoice(){
    // Multiple turns, kills and pickups can land in one tick. Only the
    // highest living level determines how many more decisions are due.
    const star=evolutionStar(this.evolutionPath.length);
    let leader=null;
    for(const u of this.units)if(u.team==='zombie'&&!u.golem&&!u.dead&&u.hp>0&&u.star>=star&&(!leader||u.star>leader.star))leader=u;
    if(!leader&&!this.bonusSource){this.offer=null;return}
    const type=leader?'evolution':'bonus',unit=leader||this.bonusSource;
    const end=leader?.star||0,left=(leader?evolutionCount(end)-this.evolutionPath.length:0)+(this.bonusSource?1:0);
    if(this.offer?.type===type){
      // Keep the same cards even if a different zombie now leads.
      Object.assign(this.offer,{unit,end,left});return;
    }
    // Each school has at least one uncapped upgrade. Roll independently
    // to avoid rerolls and keep the same left-to-right order every time.
    const ids=Object.values(evolutionSchools).map(group=>{
      if(!leader)return group.bonuses[Math.floor(this.pickRoll()*group.bonuses.length)];
      if(star===1)return group.ids[0];
      const eligible=group.ids.filter(id=>(!classCards[id]||classCards[id]===leader.kind)&&
        (this.pathRanks[id]||0)<(evolutionCards[id][4]??Infinity)&&
        (id!=='hide'||rankResistance(star)<MAX_ARMOUR));
      const fresh=eligible.filter(id=>!this.previousDraw?.includes(id));
      const pool=fresh.length?fresh:eligible;
      return pool[Math.floor(this.pickRoll()*pool.length)];
    });
    this.offer={type,unit,star:leader?star:0,end,left,ids};
  }
  gainEvolutions(u){
    this.applyPath(u);
    if(u.star>=evolutionStar(this.evolutionPath.length))this.prepareChoice();
  }
  chooseEvolution(id){
    const pick=this.offer;
    if(!pick||!pick.ids.includes(id))return false;
    if(pick.type==='bonus'){
      this.mutate(id);this.event('adapt',pick.unit,{bonus:id});this.bonusSource=null;
    }else{
      this.evolutionPath.push(id);
      this.pathRanks[id]=(this.pathRanks[id]||0)+1;
      this.previousDraw=pick.ids;
      // turn() can run before refresh(), so use the authoritative unit list.
      for(const u of this.units)if(u.team==='zombie'&&!u.dead&&u.hp>0&&u.star>=pick.star)this.applyPath(u);
    }
    this.offer=null;this.prepareChoice();return true;
  }
  promoteZombie(u,stars){
    if(u.team!=='zombie'||u.dead||u.hp<=0||stars<=0)return;
    const oldMax=u.max,before=u.star,rate=1+.12*effect(u,'fury');
    addStars(u,stars);
    if(u.cd>0)u.cd*=rate/(1+.12*effect(u,'fury'));
    if(u.moltCD>0)u.moltCD*=strength(before)/strength(u.star);
    this.peakRank=Math.max(this.peakRank,u.star);
    u.max=evolvedHealth(u,this.tier.shell);
    if(u.boneHP>0)u.boneHP*=u.max/oldMax*strength(u.star)/strength(before);
    u.hp=Math.min(u.max,u.hp+(u.max-oldMax));
    const genes=Math.floor(u.star/2)-Math.floor(before/2);
    evolveUnit(u,this.choicesEnabled?0:stars,this.evolution);
    evolveClass(u,genes,this.choicesEnabled?1+Math.floor(before/2):this.classRoll);
    if(this.choicesEnabled)this.gainEvolutions(u);
    return genes;
  }
  // Pay on the single transition to death or incubation. A delayed
  // effect cannot promote a former owner who has died or changed sides.
  awardKill(by,victim){
    if(!by||by.team===victim.team||by.dead||by.incubate||!(by.hp>0))return;
    by.kills++;
    // A summoned body is a valid kill, but has no star bounty at any rank.
    if(victim.summoned||by.golem)return;
    if(by.team==='zombie'){
      this.promoteZombie(by,1);
      if(effect(by,'hunger'))by.hp=Math.min(by.max,by.hp+.1*by.max*effect(by,'hunger'));
      this.event('promote',by,{msg:'KILL +1★',color:roles[by.kind].color});
    }else{
      // Every Merc and Siege Mech earns the victim's final level once.
      // A zero-star recruit pays one. Essence keeps its own one-star value.
      const stars=Math.max(1,victim.star);
      this.promote(by,stars,true);
      if(by.boss){
        by.killStars+=stars;
        this.event('promote',by,{unitId:by.id,earned:stars,msg:'KILL +'+stars+'★',color:GOLD});
      }
    }
  }
  hurtMerc(u,damage,conditional=0,by=null){
    if(u.team!=='merc'||u.dead||u.incubate>0||shielded(u)||u.hp<=0||!(damage>0))return;
    u.hp-=rankDamage(u,damage,false,conditional);
    if(u.ward>0){
      u.ward=0;this.stats.blocks++;
      this.event('block',u,{r:30});
    }
    if(u.hp>1e-8)return;
    this.defeatMerc(u,by);
  }
  defeatMerc(u,by=null){
    if(u.dead||u.incubate||u.team!=='merc')return;
    u.hp=0;
    if(u.virus){
      const next=this.nearest(u,this.mercs,m=>this.willTurn(m)&&!m.virus).hit;
      if(next)this.infectHost(next,u.virus.power*.8,u);
      u.virus=null;
    }
    this.awardKill(by,u);
    if(u.boss){
      u.dead=true;this.stats.mechsDestroyed++;this.score+=500;
      const drops=this.mechDrops(u);
      this.packs.unshift(...drops);
      this.event('wreck',u,{rank:u.star,n:drops.length,packs:drops.map(({x,y,rank})=>({x,y,rank}))});return;
    }
    if(u.kind==='heavy'){
      const fuse=1.6;
      this.grenades.push({...pos(u),sx:u.x,sy:u.y,life:fuse,max:fuse,death:true,
        ...grenadeStats(u),owner:u});
      this.stats.grenades++;this.stats.deathGrenades++;
      this.event('grenade',u,{r:24,color:'#ff6542'});
    }
    u.incubate=5;u.moving=false;u.exposed=false;u.firing=0;u.order='turning';u.loot=null;this.bitten++;
    // A bite or hazard can land after refresh(), before the next merc moves.
    this.turning.push(u);
    const drop={...pos(u),rank:1,ready:this.time+SALVAGE_DELAY,life:Infinity};
    this.packs.push(drop);
    this.event('bite',u);this.score+=35;
  }
  cloud(p,r,life,cold=false,choke=0,damage=gasDamage,residue=false,owner=null){
    const cloud={...pos(p),damage,residue,owner,radius:r,life,max:life,age:0,cold,choke};
    this.gas.push(cloud);
    this.event('gas',p,{r});
    return cloud;
  }
  willTurn(u){
    return u.team==='merc'&&!u.boss&&!u.dead&&!u.incubate&&!u.entry&&!shielded(u)&&u.hp>0;
  }
  gasStep(){
    for(const g of this.gas){
      g.age=(g.age||0)+1;
      const pulse=g.age%gasInterval===0;
      for(const u of this.covers(g,g.radius)){
        u.exposed=true;
        if(g.choke)u.slow=Math.max(u.slow,g.choke);
        if(g.cold)u.chill=Math.max(u.chill,1.6);
        if(!pulse)continue;
        if(g.opening){
          // Only the opening dose takes 100% of maximum HP through armour
          // and wards. Recheck protection and cover on each pulse.
          if(this.willTurn(u))this.defeatMerc(u);
        }else this.hurtMerc(u,g.damage??gasDamage,g.residue&&u.kind==='flame'?armour(u.star,.30):0,g.owner);
      }
      g.life-=STEP;
    }
    this.gas=this.gas.filter(g=>g.life>1e-6);
  }
  get witherRadius(){return this.mutation==='mist'?90:62}
  witherTarget(p){
    if(!p||!Number.isFinite(p.x+p.y))return null;
    return this.nearest(pos(p),this.mercs,(u,d)=>d<=this.witherRadius&&this.willTurn(u)&&!u.virus).hit;
  }
  infectHost(m,power,from=null){
    m.virus={power,life:5,start:this.tick,ticks:0};
    if(this.mutation==='winter')m.chill=Math.max(m.chill,5);
    if(from){
      this.stats.jumps++;
      this.event('virusJump',from,{tx:m.x,ty:m.y,power});
    }
    this.event('wither',m,{power});
  }
  virusStep(){
    // Track each host independently of array order. A fresh jump never
    // spends the last tick of the previous host as its first tick.
    for(const u of this.units){
      const v=u.virus;
      if(!v||v.start>=this.tick||!this.willTurn(u))continue;
      v.life=(150-++v.ticks)*STEP;
      // A full initial dose empties the host's current health bar in
      // exactly five seconds even if a Medic heals it or it ranks up.
      // Subsequent partial doses are damage, so first aid can save a host.
      u.hp-=u.max*v.power/150;
      if(v.power===1)u.hp=Math.min(u.hp,u.max*(150-v.ticks)/150);
      if(u.hp<=1e-8)this.defeatMerc(u);
      else if(v.ticks>=150)u.virus=null;
    }
  }
  // Refresh the target at attack time. A dead Golem cannot keep a Merc
  // distracted, even for the remaining shells in the same volley.
  tauntTarget(u){
    const g=this.guardian;
    return g&&u.team==='merc'&&canAct(u)&&canAct(g)&&g.hp>0&&
      dist(u,g)<=TAUNT_RADIUS&&this.f.visible(u,g)?g:null;
  }
  golemPoint(){
    if(this.units.length>=LIVE_LIMIT||this.guardian&&!this.guardian.dead)return null;
    let p=null;
    for(const z of this.zeds){
      if(z.dead||z.golem||z.hp<=0)continue;
      if(!p||z.star>p.star||z.star===p.star&&p.summoned&&!z.summoned)p=z;
    }
    if(!p)return null;
    const foe=this.nearest(p,this.mercs,(m,d)=>this.f.visible(p,m)).hit;
    const facing=foe?Math.atan2(foe.y-p.y,foe.x-p.x):p.angle||0;
    // Prefer the side facing incoming fire and search tightly around
    // the leader. A blocked cast never spends the cooldown.
    for(const r of [34,40,48,58,72,88,110,135])for(let i=0;i<32;i++){
      const a=facing+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/16;
      const x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;
      if(!this.f.clear(x,y,12)||!this.f.visible(p,{x,y},10))continue;
      if(this.units.every(u=>u.dead||Math.hypot(u.x-x,u.y-y)>=19+bodyRadius(u)))return {x,y};
    }
    return null;
  }
  summonGolem(p){
    const star=this.zeds.reduce((n,z)=>z.dead?n:Math.max(n,z.star),0);
    const g=this.spawn(p,1,0,'rifle');
    g.summoned=g.golem=true;g.hp=0;this.turn(g);
    g.star=star;g.scale=strength(star);g.hp=g.max=300*healthFactor(star);
    g.biteRange=40;g.cd=interval(g,.24);g.hpPulse=0;
    this.stats.golems++;this.event('golem',g,{r:145});
    if(this.mutation==='rescue')for(const z of this.zeds){
      if(!z.dead&&z.hp<z.max&&dist(z,g)<=155&&this.f.visible(g,z)){
        z.hp=Math.min(z.max,z.hp+26);this.event('medic',g,{tx:z.x,ty:z.y});
      }
    }
  }
  transfuse(g,lost){
    if(lost<=0)return;
    let healing=0;
    for(const z of this.zeds){
      if(z===g||z.dead||z.hp<=0||z.hp>=z.max||dist(g,z)>145||!this.f.visible(g,z))continue;
      const amount=Math.min(lost,z.max-z.hp);
      z.hp+=amount;healing+=amount;
    }
    // Every hit heals. Coalesce only the visual pulses under rapid fire.
    if(healing>0){
      this.stats.bloodHealing+=healing;
      if(this.tick>=g.hpPulse){g.hpPulse=this.tick+6;this.event('transfuse',g,{r:145})}
    }
  }
  mutate(type){
    if(this.mutation||this.converted<7||!bonuses.includes(type))return;
    this.mutation=type;
    if(this.choicesEnabled)for(const u of this.units)if(u.team==='zombie')u.hordeBonus=type;
    if(type==='mist')this.cool.wither=0;
    if(type==='rush')this.cool.frenzy=0;
    if(type==='winter')this.cool.wither=0;
    if(type==='overcharge')this.cool.frenzy=0;
    if(type==='rescue')this.cool.golem=0;
  }
  deploy(p){
    if(this.started||!this.valid(p)||!this.covers(p,this.startRadius).some(u=>this.willTurn(u)))return false;
    this.started=true;
    this.cloud(p,this.startRadius,openingDuration).opening=true;
    return true;
  }
  ability(k,p){
    if(this.offer||this.done||!this.started||this.cool[k]!==0)return false;
    if(k==='wither'){
      const m=this.witherTarget(p);if(!m)return false;
      this.infectHost(m,1);this.cool[k]=22-this.tier.pulse*1.5;
    }else if(k==='golem'){
      const point=this.golemPoint();if(!point)return false;
      this.summonGolem(point);this.cool[k]=22;
    }else if(k==='frenzy'){
      if(!this.zeds.some(z=>!z.dead)||this.frenzy>0)return false;
      this.frenzy=4;this.cool[k]=15-this.tier.pulse;this.event(k,this.zeds[0]);
      for(const z of this.zeds)if(z.cd>0)z.cd/=1.6;
      if(this.mutation==='overcharge'){
        // One shock per merc regardless of how many zombies overlap.
        for(const m of this.mercs){
          if(m.entry||shielded(m))continue;
          const origin=this.nearest(m,this.zeds,(z,d)=>d<=132&&this.f.visible(m,z)).hit;
          if(!origin)continue;
          this.event('overcharge',m,{r:40});this.shock(origin,m,23);
        }
      }
    }
    this.refresh();return true;
  }
  conversionChain(u){
    const continued=this.tick<=this.chainUntil;
    this.chain=continued?this.chain+1:1;
    this.chainUntil=this.tick+4/STEP;
    this.bestChain=Math.max(this.bestChain,this.chain);
    if(this.chain<3)return;
    const bonus=this.chain%3===0?1:0;
    if(bonus){
      this.chainDNA++;this.rewardUntil=this.tick+Math.round(1.5/STEP);
      for(const key of ['wither','frenzy'])this.cool[key]=Math.max(0,this.cool[key]-2);
    }
    this.score+=Math.min(10,this.chain)*10;
    this.event('chain',u,{n:this.chain,bonus,color:bonus?GOLD:GREEN});
  }
  signature(u,primary){
    // A signature supports a squad or punishes a cluster. No free bonus
    // damage in a duel, no recursive counters and no targets through walls.
    if(u.summoned||u.leap||u.star<2||u.signatureCD>0||u.incubate||u.dead||shielded(u)||u.entry||
        !primary||shielded(primary)||primary.team===u.team||!this.f.visible(u,primary))return false;
    const k=u.kind,merc=u.team==='merc',elite=u.star>=(merc?4:5);
    const allies=merc?this.mercs:this.zeds,enemies=merc?this.zeds:this.mercs;
    const count=elite?2:1;
    const scale=strength(u.star)*(merc?1-u.weak:1);
    const health=a=>a.hp/a.max;
    const nearby=(list,origin,r,filter=()=>true,priority=()=>0,radius=area(u,r))=>{
      const choices=list.filter(a=>a!==u&&a!==primary&&!a.dead&&!a.incubate&&!a.entry&&!shielded(a)&&
        dist(origin,a)<=radius&&filter(a)&&this.f.visible(u,a)&&(origin===u||this.f.visible(origin,a)));
      choices.sort((a,b)=>priority(a)-priority(b)||dist(origin,a)-dist(origin,b)||a.id-b.id);
      return choices;
    };
    let targets,apply,r=30;
    const heal=(a,h)=>{a.hp=Math.min(a.max,a.hp+h)};
    const hit=(v,h)=>{v.flash=1;this.hit(v,h*scale,u)};
    if(k==='cqc'){
      r=ranked(u,merc?55:76);
      targets=nearby(enemies,u,r,a=>!a.leap,undefined,r).slice(0,count);
      apply=a=>{
        hit(a,merc?13:10);
        if(a.incubate||a.dead)return;
        if(!merc)a.cd=Math.max(a.cd,control(u,.35));
        if(merc||elite)a.slow=Math.max(a.slow,control(u,.65));
        if(merc&&elite)a.sprinting=0;
      };
    }else if(k==='rifle'){
      targets=nearby(allies,u,125,a=>!merc||a.cd>0).slice(0,count);
      if(merc)apply=a=>{a.cd=Math.max(0,a.cd-ranked(u,elite ? .7:.4))};
      else apply=a=>{a.slow=0;a.frenzy=Math.max(a.frenzy,boon(u,elite?2.5:1.5))};
    }else if(merc&&k==='heavy'){
      targets=nearby(allies,u,115,a=>!a.ward,health).slice(0,count);
      apply=a=>{a.ward=boon(u,3);a.blockFraction=armour(u.star,elite ? .55:.4)};
    }else if(!merc&&k==='heavy'){
      r=45;
      targets=nearby(enemies,primary,100).slice(0,count);
      apply=a=>{
        hit(a,10);
        if(!a.incubate){a.cd=Math.max(a.cd,ranked(u,.55,1.5));if(elite)a.slow=Math.max(a.slow,control(u,1.2))}
      };
    }else if(k==='scout'){
      targets=nearby(enemies,primary,merc?100:73).slice(0,count);
      if(merc)apply=a=>{a.slow=Math.max(a.slow,control(u,elite?1.6:1.1));a.sprinting=0};
      else{
        if(targets.length)u.classCD=Math.max(0,u.classCD-ranked(u,count));
        apply=a=>hit(a,15);
      }
    }else if(k==='grenadier'){
      targets=nearby(enemies,primary,92).slice(0,merc?2*count:count);
      if(merc)apply=a=>hit(a,elite&&a.slow>0?16:10);
      else{
        r=area(u,45);
        // Tiny clouds are separate from the passive explosion on death.
        apply=a=>this.cloud(a,r,1.4,false,elite?control(u,.4):0,2*scale,true,u);
      }
    }else if(merc&&k==='medic'){
      targets=nearby(allies,u,148,a=>a.hp<a.max,health).slice(0,count);
      if(targets.length&&elite)u.medicCD=Math.max(0,u.medicCD-ranked(u,1));
      apply=a=>{a.chill=0;a.slow=0;heal(a,ranked(u,18))};
    }else if(!merc&&k==='medic'){
      const patient=nearby(allies,u,135,a=>a.hp<a.max,health)[0];
      if(!patient)return false;
      // The aura already includes the Witch’s range bonus.
      targets=nearby(enemies,u,132,undefined,undefined,u.aura).slice(0,count);
      apply=a=>{
        const hp=a.hp;
        hit(a,12);
        const drained=hp-a.hp;
        heal(patient,drained);if(elite)heal(u,drained*.5);
        this.event('medic',a,{tx:patient.x,ty:patient.y});
      };
    }else if(merc&&k==='sniper'){
      targets=nearby(enemies,u,stats[k][0],()=>true,elite?health:undefined).slice(0,count);
      apply=a=>hit(a,a.hp<a.max?23:16);
    }else if(!merc&&k==='sniper'){
      targets=nearby(enemies,primary,125,()=>true,elite?a=>a.chill>0?-1:0:undefined).slice(0,count);
      apply=a=>this.shock(u,a,12,scale);
    }else if(merc&&k==='flame'){
      targets=nearby(enemies,primary,105,a=>a.burn>0).slice(0,elite?3:1);
      apply=a=>hit(a,13);
    }else if(!merc&&k==='flame'){
      targets=nearby(enemies,primary,98,()=>true,a=>a.exposed?-1:0).slice(0,elite?3:1);
      apply=a=>{hit(a,a.exposed?20:10);if(elite&&!a.incubate)a.slow=Math.max(control(u,1),a.slow)};
    }
    if(!targets?.length)return false;
    u.signatureCD=signatureCooldown(u.star);
    this.stats[merc?'mercSignatures':'zombieSignatures']++;
    if(elite)this.stats.eliteSignatures++;
    for(const a of targets){
      if(u.incubate||u.dead)break;
      apply(a);
      this.event('signature',u,{kind:k,side:u.team,color:merc?GOLD:roles[k].color,tx:a.x,ty:a.y,r,elite});
    }
    return true;
  }
  turn(u){
    if(u.boss||u.team!=='merc'||u.hp>0||u.dead)return;
    u.protection=SPAWN_PROTECTION;u.order='hunt';u.firing=0;
    u.burn=u.fireLock=0;u.fireSource=null; // Returned grenades stop burning a merc on conversion.
    u.signatureCD=u.ward=u.blockFraction=0;
    // Keep the merc's exact star level. The new form rebuilds its health,
    // mutations and genes at that level, with no equipment or kill history.
    u.grab=null;u.stun=u.pullLock=0;
    u.team='zombie';u.kills=0;u.incubate=0;u.cd=interval(u,.1);clearKit(u);
    u.skills={};u.specs=[];u.upgrades=[];u.packsTaken=0;u.virus=null;u.lastSpec=null;u.retreatTime=0;u.chill=0;u.weak=u.wither=0;u.entry=null;u.slow=u.sprinting=u.frenzy=0;
    for(const key of traitTimers)u[key]=0;
    u.shared=this.choicesEnabled;u.hp=u.max=evolvedHealth(u,this.tier.shell);
    // In interactive play every form starts with its signature trait.
    // Its two innate class genes alternate at each even star.
    u.toxin=null;u.boneHP=u.boneRank=u.moltCD=u.echoCount=u.regenWait=0;u.shrieked=false;
    u.evolutions={};u.evolvedThrough=0;u.hordeBonus=this.choicesEnabled?this.mutation:null;u.traits={};u.genes={};
    evolveUnit(u,this.choicesEnabled?1:1+u.star,this.choicesEnabled?alternate(0):this.evolution);
    evolveClass(u,1+Math.floor(u.star/2),this.choicesEnabled?0:this.classRoll);
    this.peakRank=Math.max(this.peakRank,u.star);
    if(u.summoned){u.protection=0;u.flash=1;return}
    u.flash=1;this.converted++;this.score+=70;this.event('turn',u,{first:this.converted===1});
    this.conversionChain(u);
    if(this.choicesEnabled)this.gainEvolutions(u);
    if(this.converted===7){
      if(this.choicesEnabled){
        this.bonusSource=u;this.prepareChoice();
      }else{
        this.mutate(bonuses[Math.floor(this.hordeRoll()*bonuses.length)]);
        this.event('adapt',u,{bonus:this.mutation});
      }
    }
  }
  hit(u,dmg,by,periodic=false){
    if(shielded(u))return;
    if(u.team==='merc')return this.hurtMerc(u,dmg,0,by);
    if(u.dead)return;
    let loss=rankDamage(u,dmg);
    if(u.boneHP>0){
      const blocked=Math.min(u.boneHP,loss);loss-=blocked;u.boneHP-=blocked;
      if(u.boneHP<=1e-8){u.boneHP=0;this.event('block',u,{r:38})}
    }
    if(loss>0&&this.choicesEnabled)u.regenWait=1.5;
    const prior=u.hp;u.hp-=loss;
    if(u.golem)this.transfuse(u,Math.min(prior,Math.max(0,loss)));
    const dread=effect(u,'dread');
    if(dread&&!u.shrieked&&prior>u.max*.5&&u.hp>0&&u.hp<=u.max*.5){
      const r=132*dread;
      u.shrieked=true;this.event('howl',u,{r});
      for(const m of this.covers(u,r))m.cd=Math.max(m.cd,.35*dread);
    }
    if(!periodic)u.flash=1;
    if(!periodic&&(u.traits.thorns||evo(u,'spines'))&&by?.team==='merc'&&!by.incubate&&!shielded(by)){
      const d=dist(u,by),near=area(u,76),amp=stacks(u,'spines');
      const reflect=(d<=near?genePower(u.traits.thorns,2):0)+(d<=near*amp?4*amp:0);
      if(reflect&&this.f.visible(u,by)){
        this.hurtMerc(by,reflect*strength(u.star),0,u);by.flash=1;
      }
    }
    if(u.hp>1e-8)return;
    u.hp=0;u.dead=true;if(!u.summoned)this.dead++;this.event('death',u);
    if(u.golem)return;
    this.pools.push({...pos(u),rank:1,life:Infinity,ready:this.time+.6});
    const gift=effect(u,'gift');
    if(gift){
      const r=132*gift;this.event('evoPulse',u,{r,color:'#66f2d5'});
      for(const a of this.zeds)if(a!==u&&!a.dead&&a.hp>0&&a.hp<a.max&&dist(u,a)<=r&&this.f.visible(u,a)){
        a.hp=Math.min(a.max,a.hp+.10*gift*a.max);
        this.event('medic',u,{tx:a.x,ty:a.y});
      }
    }
    this.awardKill(by,u);
    if(u.kind==='grenadier'||evo(u,'burst')){
      const {volatile}=u.genes,r=area(u,u.kind==='grenadier'?92+genePower(volatile,51):76)*rankAmp(evo(u,'burst'));
      this.stats.plagues++;this.event('plague',u,{r});
      for(const m of this.covers(u,r)){
        const falloff=1-.5*dist(u,m)/r,blastGuard=m.kind==='heavy'?armour(m.star,.35):0;
        this.hurtMerc(m,((u.kind==='grenadier'?40+genePower(volatile,11):0)+16*stacks(u,'burst'))*falloff*strength(u.star),blastGuard,u);
        if(u.traits.blast&&!m.incubate)m.slow=Math.max(m.slow,control(u,genePower(u.traits.blast,2)));
      }
    }
    const gas=deathCloudStats(u);
    if(gas)this.cloud(u,gas.radius,gas.life,false,gas.choke,gas.damage,true,u);
  }
  auras(){
    // Recompute from active witches after movement. Each merc uses the strongest
    // damage and movement penalties in sight, regardless of overlapping auras.
    for(const m of this.mercs)m.weak=m.wither=0;
    for(const z of this.zeds)if(z.aura&&!z.dead&&!shielded(z)){
      const victims=this.covers(z,z.aura);
      for(const m of victims){
        m.weak=Math.max(m.weak,ranked(z,.30+genePower(z.genes.curse,.03),.35));
        m.wither=Math.max(m.wither,ranked(z,genePower(z.genes.wither,.09),.14));
      }
      if(victims.length&&!z.cursing)this.event('hex',z,{r:z.aura});
      z.cursing=!!victims.length;
    }
  }
  classBite(z,m,damage){
    const g=z.genes;
    if(!z.summoned&&z.kind==='rifle'&&this.nearest(z,this.zeds,(v,d)=>d<=area(z,82)&&this.f.visible(z,v)).hit)
      damage+=6+genePower(g.maul,24);
    if(z.kind==='scout'&&z.sprinting>0){
      damage+=genePower(g.ambush,7);
      z.sprinting=0;
    }
    if(z.kind==='sniper'&&m.hp<=m.max*.5)damage+=genePower(g.finish,10);
    if(evo(z,'pack')&&this.nearest(z,this.zeds,(a,d)=>d<=104*effect(z,'pack')&&this.f.visible(z,a)).hit)
      damage*=1+.12*effect(z,'pack');
    return damage*strength(z.star)*(1+.15*effect(z,'fangs'));
  }
  evolvedBite(z,m,taken){
    if(taken<=0)return;
    if(z.kind==='cqc'&&z.traits.gorge){
      const drain=Math.min(1,ranked(z,genePower(z.traits.gorge,.36)));
      z.hp=Math.min(z.max,z.hp+taken*drain);
    }
    if(stacks(z,'venom')&&!m.dead&&!m.incubate){
      const damage=3*stacks(z,'venom')*strength(z.star),v=m.toxin;
      // Refresh without postponing the next tick. Different bites cannot
      // stack poison or overwrite a stronger owner's kill credit.
      if(!v||damage>=v.damage)m.toxin={owner:z,damage,next:v?v.next:this.tick+30,left:3};
    }
    if(effect(z,'link')){
      let ally=null;
      for(const a of this.zeds)if(a!==z&&!a.dead&&a.hp>0&&a.hp<a.max&&dist(a,z)<=144*effect(z,'link')&&
        (!ally||a.hp/a.max<ally.hp/ally.max)&&this.f.visible(z,a))ally=a;
      if(ally){
        // Share the fraction of the victim's health taken by the bite.
        // A fragile target cannot yield more than the real damage dealt.
        const shared=taken*Math.min(1,.18*effect(z,'link'))*Math.min(1,ally.max/m.max);
        ally.hp=Math.min(ally.max,ally.hp+shared);
        if(!z.linkUntil||this.tick>=z.linkUntil){
          z.linkUntil=this.tick+6;this.event('medic',z,{tx:ally.x,ty:ally.y});
        }
      }
    }
    if(stacks(z,'echo')&&++z.echoCount>=4){
      const r=84*effect(z,'echo');z.echoCount=0;this.event('evoPulse',m,{r,color:'#d9adff'});
      const amount=8*stacks(z,'echo')*strength(z.star);
      for(const a of this.covers(m,r))if(a!==m)this.hurtMerc(a,amount,0,z);
    }
  }
  classStrike(z,m){
    if(shielded(z)||shielded(m))return;
    const g=z.genes;
    if(z.kind==='rifle'&&m.incubate&&g.feast){
      for(const ally of this.zeds)if(!ally.dead&&dist(z,ally)<=area(z,82)&&this.f.visible(z,ally)&&ally.hp<ally.max){
        ally.hp=Math.min(ally.max,ally.hp+genePower(g.feast,30)*strength(z.star));
        if(ally!==z)this.event('medic',z,{tx:ally.x,ty:ally.y});
      }
    }
    if(z.classCD>0)return;
    if(z.kind==='heavy'){
      const impact=effect(z,'ruptureSlam'),r=area(z,77+genePower(g.quake,54))+26*impact;
      this.stats.smashes++;this.event('smash',z,{r});z.classCD=interval(z,3);
      for(const other of this.covers(z,r)){
        if(g.quake)other.slow=Math.max(other.slow,control(z,genePower(g.quake,2.1)));
        if(other!==m||impact)this.hurtMerc(other,(other===m?0:18*strength(z.star))+8*impact,0,z);
      }
    }else if(z.kind==='sniper'){
      this.stats.rends++;this.event('rend',z,{tx:m.x,ty:m.y});z.classCD=interval(z,3);
      if(!m.incubate)m.slow=Math.max(m.slow,control(z,.65+genePower(g.barbs,1.5)));
    }else if(z.kind==='flame'){
      const r=area(z,49+genePower(g.seep,42));
      this.event('miasma',z,{r});z.classCD=interval(z,5-genePower(g.seep,2.7));
      this.cloud(z,r,1,false,control(z,genePower(g.choke,2.1)),gasDamage*strength(z.star),false,z);
    }
  }
  shock(from,m,damage,scale=1,owner=from){
    if(shielded(from)||shielded(m))return;
    const brittle=m.chill>0;
    if(brittle){
      m.chill=0;this.stats.shatters++;
      this.event('shatter',m,{r:36});
    }
    this.stats.arcs++;
    this.event('arc',from,{tx:m.x,ty:m.y});
    m.flash=1;this.hurtMerc(m,(damage+(brittle?16:0))*scale,0,owner);
  }
  specialBite(z,m){
    if(shielded(z)||shielded(m))return;
    const {arc,frost,howl}=z.traits;
    if(frost&&z.frostCD<=0){
      z.frostCD=interval(z,recharge(3.4,frost));this.stats.frosts++;
      this.event('frost',z,{tx:m.x,ty:m.y});
      if(!m.incubate)m.chill=Math.max(m.chill,control(z,2.5));
      let steam=false;
      for(const v of this.zeds)if(v.burn>0&&!v.dead&&dist(v,z)<=area(z,95)&&this.f.visible(z,v)){
        v.burn=0;v.fireLock=3;v.fireSource=null;steam=true;
      }
      if(steam){
        this.event('steam',z,{r:area(z,95)});this.stats.steam++;
        for(const target of this.covers(z,area(z,95)))this.hurtMerc(target,12*strength(z.star),0,z);
      }
    }
    if(arc&&z.arcCD<=0){
      z.arcCD=interval(z,recharge(2.4,arc));
      if(m.chill>0&&!m.incubate)this.shock(z,m,0,strength(z.star));
      let prev=m;
      const seen=new Set([m]);
      for(let i=0;i<2;i++){
        const target=this.nearest(prev,this.mercs,(v,d)=>d<=area(z,100)&&!seen.has(v)&&this.f.visible(prev,v)).hit;
        if(!target)break;
        this.shock(prev,target,i===0?16:11,strength(z.star),z);
        seen.add(target);prev=target;
      }
    }
    if(howl&&z.howlCD<=0){
      z.howlCD=interval(z,recharge(6,howl));this.stats.howls++;
      this.event('howl',z,{r:area(z,130)});
      for(const v of this.zeds)if(!v.dead&&dist(v,z)<=area(z,130)&&this.f.visible(z,v)){
        v.slow=0;v.frenzy=Math.max(v.frenzy,boon(z,2.25));
      }
    }
  }
  pounce(z,target){
    const d=dist(z,target),n=z.traits.spring||0;
    const reach=area(z,164+genePower(n,72));
    if(!isLeaper(z)||z.leap||shielded(z)||shielded(target)||z.springCD>0||z.slow>0||
      d<60||d>reach||target.dead||target.incubate)return false;
    const angle=Math.atan2(z.y-target.y,z.x-target.x),gap=bodyGap(z,target);
    // Try the near side first. Launch and landing must be legal, but the
    // intervening path may cross walls, crates, shut doors and other bodies.
    for(let j=0;j<16;j++){
      const a=angle+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/8;
      const p={x:target.x+gap*Math.cos(a),y:target.y+gap*Math.sin(a)};
      if(dist(z,p)>reach||!this.f.clear(p.x,p.y)||!this.f.visible(p,target)||
        this.units.some(v=>v!==z&&!v.dead&&dist(v,p)<bodyGap(z,v)-1e-6))continue;
      const duration=.23+dist(z,p)/1100;
      z.leap={fromX:z.x,fromY:z.y,toX:p.x,toY:p.y,life:duration,duration};
      z.springCD=interval(z,4-genePower(n,1.8));this.stats.pounces++;
      this.event('spring',z,{tx:p.x,ty:p.y});
      z.angle=Math.atan2(target.y-z.y,target.x-z.x);z.moving=true;
      // Reserve the touchdown spot now. The view interpolates the arc.
      z.x=p.x;z.y=p.y;z.vx=z.vy=0;return true;
    }
    return false;
  }
  sabotage(z){
    const n=z.traits.scrap;
    if(shielded(z)||!n||z.scrapCD>0||z.dead)return;
    for(const g of this.grenades){
      if(g.hacked||g.life<=.5||g.life>g.max-.5||dist(g,z)>area(z,75)||!this.f.visible(z,g))continue;
      const victim=this.nearest(g,this.mercs,(m,d)=>d<=area(z,200)&&this.f.visible(g,m)).hit;
      if(!victim)continue;
      this.event('scrap',g,{tx:victim.x,ty:victim.y});
      // Rewiring replaces the thrower's rank, once, at the instant of theft.
      Object.assign(g,grenadeStats(z,g.baseRadius??g.radius,g.baseDamage??g.damage));
      g.owner=z;
      g.hacked=true;g.sx=g.x;g.sy=g.y;g.x=victim.x;g.y=victim.y;g.life=g.max=1;
      z.scrapCD=interval(z,recharge(5,n));this.stats.hacks++;return;
    }
    for(const t of this.traps){
      if(t.hacked||t.arm>0||t.life<=0||dist(t,z)>area(z,61)||!this.f.visible(z,t))continue;
      t.hacked=true;t.hacker=z;t.hackerRank=z.star;t.arm=0;
      if(t.owner?.team==='merc'&&!t.owner.incubate&&!shielded(t.owner))t.owner.cd=0;
      this.event('scrap',z,{tx:t.x,ty:t.y});
      z.scrapCD=interval(z,recharge(5,n));this.stats.hacks++;return;
    }
  }
  ignite(z,owner,hops=0,sourcePulse,fireScale=owner?.kind==='grenadier'?strength(owner.star):1,returned=false){
    if(z.team!==(returned?'merc':'zombie')||z.dead||z.incubate||z.entry||shielded(z)||hops>2)return;
    if(hops&&z.fireLock>0)return;
    if(!returned&&z.traits.cinder&&z.cinderCD<=0){
      z.cinderCD=interval(z,recharge(5,z.traits.cinder));z.burn=0;z.fireLock=2;z.fireSource=null;
      this.event('cinder',z,{r:area(z,95)});this.stats.cinders++;
      for(const m of this.covers(z,area(z,95)))this.hurtMerc(m,22*strength(z.star),m.kind==='flame'?armour(m.star,18/22):0,z);
      return;
    }
    // Fire can outlive its owner. A later promotion or conversion must
    // not change an earlier flame or multiply power again on each jump.
    const burnDamage=sourcePulse??((3+genePower(owner?.skills?.napalm,1))*strength(owner?.star||0));
    // Direct hits can refresh a burn without postponing a pulse. A weaker
    // flame should not cancel a veteran grenade's remaining damage.
    if(z.burn>0&&(hops||burnDamage<z.burnDamage||burnDamage===z.burnDamage&&3*fireScale<z.burn))return;
    if(!z.burn){z.firePulse=.5;this.stats.ignited++}
    z.burnDamage=burnDamage;z.fireScale=fireScale;
    z.burn=(3-hops)*fireScale;z.fireHops=hops;z.fireSource=owner;
    if(hops){this.stats.spreads++;this.event('ignite',z,{color:'#ff862e',r:22})}
  }
  hazards(){
    if(this.grenades.length||this.traps.length)for(const z of this.zeds)this.sabotage(z);
    for(const t of this.traps)if(t.hacked&&t.life>0){
      const victim=this.nearest(t,this.mercs,(m,d)=>d<26&&this.f.visible(t,m)).hit;
      if(victim){
        t.life=0;victim.slow=Math.max(victim.slow,Math.min(4,(victim.kind==='heavy' ? .55 : 1.4)*strength(t.hackerRank||0)));
        this.event('snare',t,{r:30,hacked:true});this.hurtMerc(victim,26*strength(t.hackerRank||0),victim.kind==='heavy'?armour(victim.star,18/26):0,t.hacker);
      }
    }
    // Resolve existing burns first so a new burn gets its full duration
    // and the first pulse lands exactly half a second after detonation.
    this.burnStep(this.zeds,false);
    this.burnStep(this.mercs,true);
    // Resolve the blast at the marked location, even if the thrower has turned.
    for(const g of this.grenades){
      g.life-=STEP;
      if(g.life>1e-6)continue;
      this.event('blast',g,{r:g.radius,color:'#ff7438',hacked:!!g.hacked});
      for(const v of g.hacked?this.mercs:this.zeds){
        const d=dist(v,g);
        if(v.dead||v.incubate||v.entry||shielded(v)||d>g.radius||!this.f.visible(g,v))continue;
        this.hit(v,g.damage*(1-.55*d/g.radius),g.owner);
        this.ignite(v,g.owner,0,g.burnDamage,g.fireScale,!!g.hacked);
      }
    }
    this.grenades=this.grenades.filter(g=>g.life>1e-6);
  }
  burnStep(team,returned){
    // Apply spread after all damage ticks, so array order cannot advance the chain.
    const spread=[];
    for(const z of team){
      if(z.dead||z.incubate||shielded(z))continue;
      z.fireLock=Math.max(0,z.fireLock-STEP);
      if(!z.burn)continue;
      z.burn-=STEP;z.firePulse-=STEP;
      if(z.firePulse<=1e-6){
        z.firePulse+=.5;
        this.hit(z,z.burnDamage||3,z.fireSource,true);
        if(!z.dead&&!z.incubate&&z.fireHops<2)for(const other of team){
          if(other===z||other.dead||other.incubate||other.entry||shielded(other)||other.burn>0||other.fireLock>0||dist(z,other)>50*z.fireScale)continue;
          if(this.f.visible(z,other))spread.push([other,z.fireSource,z.fireHops+1,z.burnDamage,z.fireScale,returned]);
        }
      }
      if(z.burn<=1e-6){z.burn=0;z.fireLock=3.5;z.fireSource=null}
    }
    for(const args of spread)this.ignite(...args);
  }
  throwGrenade(u){
    if(shielded(u)||u.kind!=='heavy'||u.grenadeCD>0||!this.zeds.length||this.grenades.filter(g=>!g.death).length>=3)return false;
    const bound=this.tauntTarget(u);
    let target=null,best=0;
    // Prefer a clear throw into the tightest group. Do not waste grenades on the same spot.
    for(const z of this.zeds){
      if(bound&&z!==bound)continue;
      const d=dist(u,z);
      if(z.dead||shielded(z)||d<64||d>220||!this.f.visible(u,z)||this.grenades.some(g=>dist(g,z)<120))continue;
      let count=1;
      for(const other of this.zeds)if(other!==z&&!other.dead&&!shielded(other)&&dist(z,other)<=65&&this.f.visible(z,other))count++;
      if(count>best){target=z;best=count}
    }
    if(!target)return false;
    // Lead a running group a short distance. The warning ring stays fixed for the full fuse.
    const lead={x:target.x+(target.vx||0)*.55,y:target.y+(target.vy||0)*.55};
    const p=this.valid(lead)&&dist(target,lead)<=55&&this.f.visible(u,lead)&&this.f.visible(target,lead)?lead:target;
    this.grenades.push({...pos(p),sx:u.x,sy:u.y,life:GRENADE_FUSE,max:GRENADE_FUSE,
      ...grenadeStats(u),owner:u});
    u.grenadeCD=interval(u,reloadBoost(u.skills.fuse,10,10-4/3));u.angle=Math.atan2(p.y-u.y,p.x-u.x);
    this.stats.grenades++;this.event('grenade',p,{r:24,color:'#ff6542'});
    return true;
  }
  // Incubating mercs are hazards, never targets. Ordinary nearest() deliberately
  // excludes them, so check their visibility separately, including for loot.
  turningNear(p,radius=TURNING_CLEARANCE){
    let nearest=null,best=radius*radius;
    for(const v of this.turning){
      if(!v.incubate||v.dead)continue;
      const d=(p.x-v.x)**2+(p.y-v.y)**2;
      if(d<best&&this.f.visible(p,v)){nearest=v;best=d}
    }
    return nearest;
  }
  avoidTurning(u,body,speed){
    u.order='retreat';u.escape=null;u.loot=null;
    // Short, unobstructed probes let a survivor escape diagonally or along
    // a wall. Maximise separation from the entire cluster, not just one body.
    const a=Math.atan2(u.y-body.y,u.x-body.x),gap=dist(u,body);
    const reach=18,limit=TURNING_CLEARANCE+reach,step=speed*STEP;
    let best=-Infinity,target=null;
    for(const turn of [0,1,-1,2,-2,3,-3,4]){
      const angle=a+turn*Math.PI/4,dx=Math.cos(angle),dy=Math.sin(angle);
      if(u.avoidAngle!=null&&Math.cos(angle-u.avoidAngle)<-.5)continue;
      const p={x:u.x+reach*dx,y:u.y+reach*dy};
      if(!this.f.visible(u,p,10))continue;
      const other=this.turningNear(p,limit);
      const distance=other?dist(p,other):limit;
      if(distance<=gap)continue;
      // A probe can look safe beyond the centre of a ring of bodies.
      // Hold there rather than oscillating between equally unsafe steps.
      if(this.turning.length>1&&this.turningNear({x:u.x+step*dx,y:u.y+step*dy},gap))continue;
      const danger=this.nearest(p,this.zeds,(z,d)=>d<limit&&this.f.visible(p,z));
      let score=distance+Math.min(limit,danger.d)*.85;
      if(this.gas.some(g=>dist(p,g)<g.radius&&this.f.visible(p,g))){
        if(!this.gas.some(g=>dist(u,g)<g.radius&&this.f.visible(u,g)))continue;
        score-=200;
      }
      if(score>best){best=score;target=p}
    }
    if(target){
      u.avoidAngle=Math.atan2(target.y-u.y,target.x-u.x);
      this.walk(u,target,speed);
    }
  }
  // Reserve each safe drop for one reachable survivor. Reassess ownership as danger moves.
  assign(){
    for(let m of this.mercs)if(!m.boss)m.loot=null;
    const f=this.f;
    const threatened=(point,r)=>this.nearest(point,this.zeds,(z,d)=>d<r&&f.visible(point,z)).hit;
    for(let p of this.packs){
      if(p.used||p.life<=0||this.turningNear(p))continue;
      const unsafe=threatened(p,76)||this.gas.some(g=>dist(p,g)<g.radius&&f.visible(g,p));
      let costs=f.field(f.cell(p)),best=null,score=Infinity;
      for(let m of this.mercs){
        if(m.boss||m.entry||m.loot||m.incubate||this.turningNear(m))continue;
        if(!shielded(m)&&(unsafe||threatened(m,75)||this.tauntTarget(m)||
            m.kind==='scout'&&threatened(m,mercRange(m))))continue;
        let v=costs[f.cell(m)]*48+dist(p,m)*.2-(p.collector===m.id?96:0);
        if(v<score){best=m;score=v}
      }
      if(best){p.collector=best.id;best.loot=p}
    }
  }
  walk(u,t,speed){
    if(!t||dist(u,t)<2)return;
    if(u.team==='zombie'&&!isLeaper(u))speed=Math.min(speed,travelSpeed(u)*(this.frenzy>0?1.6:1));
    const f=this.f;
    let p=f.towards(u,t);
    if(p.i!==undefined){
      if(dist(u,p)<45){
        if(u.team==='merc')p.hp=0;
        else if(!shielded(u)&&u.cd<=0){p.hp-=u.kind==='heavy'?3:1;u.cd=interval(u,.38);u.firing=1;this.event('hit',p)}
        u.angle=Math.atan2(p.y-u.y,p.x-u.x);
        if(p.hp<=0){f.doors.delete(p.i);this.breaches++;this.event('breach',p)}
        return;
      }
      // Line up with the door's centre before hitting it.
      const c=f.center(f.cell(u));p={x:(c.x+p.x)*.5,y:(c.y+p.y)*.5};
    }
    let angle=Math.atan2(p.y-u.y,p.x-u.x),s=Math.min(speed*STEP,dist(p,u));
    let dx=Math.cos(angle)*s,dy=Math.sin(angle)*s;
    const x=f.clear(u.x+dx,u.y)?u.x+dx:u.x;
    const y=f.clear(x,u.y+dy)?u.y+dy:u.y;
    // A safe goal can still have a hazardous route. Wait at the perimeter
    // instead of following the next waypoint through an imminent conversion.
    if(u.team==='merc'&&(!u.boss||u.order==='salvage')&&this.turning.length&&this.turningNear({x,y})&&!this.turningNear(u)){
      u.order='guard';u.loot=null;return;
    }
    this.moveBody(u,x-u.x,y-u.y,t);
    if(!u.firing)u.angle=angle;
  }
  retreat(u,z,speed){
    const f=this.f,here=f.cell(u),src=f.cell(z);
    let target=u.escape;
    if(!target||dist(u,target)<6||this.tick%9===u.id%9){
      let options=f.edges[here].filter(n=>!f.doors.has(n)),best=-Infinity;
      target=null;
      for(let n of options){
        let p=f.center(n),s=dist(p,z)+Math.min(130,this.nearest(p,this.zeds).d)*.45+f.edges[n].length*5;
        if(this.gas.some(g=>dist(g,p)<g.radius))s-=200;
        if(n===src)s-=120;
        if(s>best){best=s;target=p}
      }
      u.escape=target;
    }
    if(target)this.walk(u,target,speed);
  }
  // The Scout needs both a long lane and a clear shot. Look several
  // steps ahead to find a side route when backing straight up hits cover.
  scoutSpacing(u,z,range,speed){
    const d=dist(u,z),f=this.f,limit=z.golem&&d<=TAUNT_RADIUS?TAUNT_RADIUS:range;
    const margin=limit-d;
    // Plant the rifle for the shot itself. Moving during reload avoids
    // stale aim and preserves both the firing interval and the range cap.
    const bracing=u.rifleSet&&u.cd<=interval(u,.55*stats.scout[2])&&!isLeaper(z);
    if(margin<4||!shielded(u)&&(u.cd<=1e-9&&d>=94||bracing)){u.order='fire';return}
    u.order='retreat';
    if(u.laneTarget!==z.id||this.tick>=u.scanAt||u.lane&&dist(u,u.lane)<4){
      u.laneTarget=z.id;u.scanAt=this.tick+9;u.lane=null;
      const a=Math.atan2(u.y-z.y,u.x-z.x);
      const score=p=>{
        let nearest=dist(p,z);
        for(const v of this.zeds)if(v!==z&&canAct(v)){
          const gap=dist(p,v);
          if(gap<nearest&&f.visible(p,v))nearest=gap;
        }
        const hazard=this.gas.some(v=>dist(p,v)<v.radius&&f.visible(p,v))||
          this.necrotic.some(v=>dist(p,v)<v.r&&f.visible(p,v));
        return nearest+(hazard?-160:0);
      };
      let best=score(u)+.1;
      for(const turn of [0,1,-1,2,-2,3,-3]){
        const dx=Math.cos(a+turn*Math.PI/6),dy=Math.sin(a+turn*Math.PI/6);
        const reach=Math.min(58,margin-1);
        for(let n=reach;n>=3;n*=.5){
          const p={x:u.x+dx*n,y:u.y+dy*n};
          if(!f.visible(u,p,10)||!f.visible(p,z)||this.turningNear(p)||
            this.travelFraction(u,p.x-u.x,p.y-u.y)<.99)continue;
          const candidate=score(p);
          if(candidate>best){best=candidate;u.lane=p}
          break;
        }
      }
    }
    if(!u.lane)return;
    const x=u.x,y=u.y;
    // Backpedal while sighted. Break into a full run against a Leaper.
    this.walk(u,u.lane,Math.min(isLeaper(z)?speed:.55*speed,(margin-1)/STEP));
    if(!u.moving||!f.visible(u,z)){
      // The collision slide may have taken us around a corner.
      u.x=x;u.y=y;u.moving=false;u.lane=null;u.scanAt=this.tick+2;
    }
  }
  dash(m,z){
    const a=Math.atan2(m.y-z.y,m.x-z.x),amp=rankAmp(m.skills.dash);
    for(const len of [dashReach(m),ranked(m,26)*amp,ranked(m,14)*amp,14])for(const turn of [0,.65,-.65,1.14,-1.14]){
      const p={x:m.x+Math.cos(a+turn)*len,y:m.y+Math.sin(a+turn)*len};
      if(this.travelFraction(m,p.x-m.x,p.y-m.y)<1||!this.f.visible(m,p,10)||this.gas.some(g=>dist(g,p)<g.radius&&this.f.visible(g,p)))continue;
      if(this.turning.some(v=>{
        if(!v.incubate||v.dead)return false;
        const dx=p.x-m.x,dy=p.y-m.y,k=clamp(((v.x-m.x)*dx+(v.y-m.y)*dy)/(len*len),0,1);
        const q={x:m.x+k*dx,y:m.y+k*dy};
        return dist(q,v)<TURNING_CLEARANCE&&this.f.visible(q,v);
      }))continue;
      this.event('dash',m,{tx:p.x,ty:p.y});
      this.stats.dashes++;m.dashCD=interval(m,6/amp);m.x=p.x;m.y=p.y;m.escape=null;m.moving=true;
      return true;
    }
    return false;
  }
  crossfire(u){
    if(!this.choicesEnabled||u.star<=8||u.team!=='merc'||u.boss||!canAct(u))return 0;
    const partner=this.nearest(u,this.mercs,(v,d)=>!v.boss&&d<=96&&this.f.visible(u,v)).hit;
    if(!partner)return 0;
    // Cap the added shot damage at the 100-star value. Base firepower
    // continues to climb, so the percentage naturally falls for veterans.
    const rank=Math.min(100,u.star);
    return Math.min(.06,.0015*(rank-8))*strength(rank)*veteranFire(u.kind,rank)/
      (strength(u.star)*u.firePower);
  }
  // Focus on enemies at 40% health or below. All nearby squadmates use
  // the same ranking, but each must have an unobstructed shot.
  focusFire(u,target,range){
    let best=Infinity;
    for(const v of this.zeds){
      if(!canAct(v)||v.hp>v.max*.40||dist(u,v)>=range)continue;
      const priority=(v.hp+(v.boneHP||0))/Math.sqrt(v.max);
      if(priority<best&&this.f.visible(u,v)){target=v;best=priority}
    }
    return target;
  }
  // The hook travels along a clear lane. Pull movement is swept again on
  // each tick so a fighter crossing the lane can stop it mid-flight.
  tentacle(z){
    if(z.kind!=='cqc'||z.team!=='zombie'||z.dead||shielded(z)||z.classCD>0)return false;
    const {range,damage,stun,cooldown}=tentacleStats(z);
    const m=this.nearest(z,this.mercs,(a,d)=>!a.boss&&!a.stun&&!a.pullLock&&!a.grab&&
      d>=54&&d<=range&&this.f.visible(a,z,10)&&this.travelFraction(a,z.x-a.x,z.y-a.y)*d>7).hit;
    if(!m)return false;
    const d=dist(z,m),f=(d-bodyGap(z,m))/d;
    const endX=m.x+(z.x-m.x)*f,endY=m.y+(z.y-m.y)*f;
    z.classCD=cooldown;z.firing=1;z.angle=Math.atan2(m.y-z.y,m.x-z.x);
    const duration=Math.min(.4,.14+d/1200);
    m.grab={from:z.id,originX:m.x,originY:m.y,remaining:Math.ceil(duration/STEP)};
    m.stun=stun+m.grab.remaining*STEP;m.pullLock=m.stun+3;
    m.order='stunned';m.moving=false;m.escape=null;m.loot=null;
    this.stats.pulls++;
    this.event('tentacle',z,{tx:m.x,ty:m.y,endX,endY,from:z.id,to:m.id,duration});
    if(damage)this.hurtMerc(m,damage,0,z);
    if(m.incubate)m.grab=null;
    return true;
  }
  reel(m){
    const hook=m.grab,z=this.units.find(a=>a.id===hook.from);
    if(m.dead||m.incubate||shielded(m)||!z||z.dead||!this.f.visible(m,z,10)){m.grab=null;return}
    const d=dist(m,z),remaining=d-bodyGap(m,z);
    if(remaining<=1e-6){m.grab=null;return}
    const fraction=remaining/(d*hook.remaining);
    const x=(z.x-m.x)*fraction,y=(z.y-m.y)*fraction;
    const t=this.travelFraction(m,x,y);
    const end={x:m.x+x*t,y:m.y+y*t};
    if(!this.f.visible(m,end,10)){m.grab=null;return}
    m.x=end.x;m.y=end.y;
    if(--hook.remaining<=0||t<1)m.grab=null;
  }
  sword(u){
    const s=swordStats(u),forced=this.tauntTarget?.(u);
    const target=forced||this.threat(u,this.zeds,s.range).hit;
    const turning=this.turningNear(u);
    const speed=s.speed*(u.chill>0?.55:1)*(u.slow>0?.42:1)*(1-(u.wither||0));
    if(u.entry)return;
    if(turning&&!forced)this.avoidTurning(u,turning,speed);
    else if(!forced&&u.loot&&!u.loot.used&&(!target||dist(u,target)>118)){
      u.order='salvage';this.walk(u,u.loot,speed*1.25);
    }else if(target&&(!this.f.visible(u,target)||dist(u,target)>s.range)){
      const bonus=dist(u,target)<=s.range+s.lunge?1+ranked(u,.68*rankWeight(u.skills.lunge)):1;
      u.order='pursue';this.walk(u,target,speed*bonus);
    }else u.order=target?'attack':'guard';
    if(!shielded(u)&&target&&dist(u,target)<=s.range&&this.f.visible(u,target)){
      u.angle=Math.atan2(target.y-u.y,target.x-u.x);
      for(let i=0;i<128&&u.cd<=1e-9&&!target.dead&&!u.incubate&&!u.dead;i++){
        u.cd+=s.rate*(.9+.2*this.combatRoll())*(u.chill>0?1.24:1);
        const damage=s.damage*(.8+.4*this.combatRoll())*(1-u.weak);
        const {arcblade,skewer,flurry}=u.skills;
        // A kill can promote the swordsman in the middle of this attack.
        // Snapshot the extra cuts at the same star level as the opening hit.
        const sweep=abilityWeight(u,arcblade),thrust=abilityWeight(u,skewer),double=abilityWeight(u,flurry);
        const reach=58*sweep,depth=44*thrust;
        const cut=(a,n)=>{
          if(!a||!canAct(u)||!canAct(a))return;
          this.event('slash',u,{tx:a.x,ty:a.y,angle:Math.atan2(a.y-u.y,a.x-u.x),from:u.id});
          this.stats.slashes++;u.firing=1;this.hit(a,damage*n,u);
        };
        cut(target,1);
        if(flurry)cut(target,.18*double);
        if(arcblade)cut(this.nearest(u,this.zeds,(v,d)=>v!==target&&d<=reach&&this.f.visible(u,v)).hit,.55*sweep);
        if(skewer)cut(this.nearest(target,this.zeds,(v,d)=>d<=depth&&
          Math.cos(Math.atan2(v.y-target.y,v.x-target.x)-u.angle)>.84&&
          this.f.visible(target,v)&&this.f.visible(u,v)).hit,.60*thrust);
        this.signature(u,target);
      }
    }
    if(!u.incubate)this.collectPack(u);
  }

  merc(u){
    if(u.stun>0){u.order='stunned';u.moving=false;return}
    if(u.incubate||u.dead||u.team!=='merc')return;
    if(u.boss)return this.mechAttack(u);
    if(u.kind==='cqc')return this.sword(u);
    let [range,damage,rate,sp]=stats[u.kind];
    const near=this.threat(u,this.zeds,94),z=near.hit;
    const skill=u.skills,rank=u.star;
    if(skill.focus)range=mercRange(u);
    if(u.wither>0)sp*=1-u.wither;
    if(u.chill>0)sp*=.55;
    if(u.slow>0)sp*=.42;
    const salvageSpeed=sp*(1.25+ranked(u,skill.command?1/6:0)*rankWeight(skill.command));
    const turning=this.turningNear(u);
    if(!turning)u.avoidAngle=null;
    if(u.loot&&this.turningNear(u.loot))u.loot=null;
    if(u.kind==='flame')range+=ranked(u,genePower(skill.bellows,15),26);
    if(shielded(u)){
      // The entry animation uses a reserved tile. It already counts toward
      // these three seconds, and a pack on the tile is immediately usable.
      if(!u.entry){
        if(turning)this.avoidTurning(u,turning,sp);
        else if(u.loot&&!u.loot.used){
          u.order='salvage';this.walk(u,u.loot,salvageSpeed);
        }else if(u.kind==='scout'&&z&&near.d<range&&this.f.visible(u,z)){
          this.scoutSpacing(u,z,range,sp);
        }else if(z&&near.d<94&&this.f.visible(u,z)){
          u.order='retreat';this.retreat(u,z,sp);
        }else if(z&&u.advance>0&&near.d>range*.8){
          u.order='pursue';this.walk(u,z,sp);u.advance-=STEP;
        }else u.order='guard';
      }
      this.collectPack(u);return;
    }
    const medic=u.kind==='medic';
    if(medic&&!u.triageCD){
      const r=triageRadius(u);
      const wounded=this.mercs.filter(m=>!m.dead&&!m.incubate&&m.hp>0&&m.hp<m.max&&
        !m.entry&&!shielded(m)&&dist(u,m)<=r&&this.f.visible(u,m));
      if(wounded.length>=2){
        const amount=ranked(u,18+(skill.medic?4:0))*medicStrength(u);
        for(const m of wounded)m.hp=Math.min(m.max,m.hp+amount);
        this.stats.triage++;this.stats.heals+=wounded.length;
        this.event('triage',u,{r});u.triageCD=interval(u,9);
      }
    }
    if(medic&&!u.medicCD){
      const ally=this.nearest(u,this.mercs,(m,d)=>d<=aidReach(u)&&m.hp<m.max&&this.f.visible(u,m)).hit||
        (!u.selfTreated&&u.hp<u.max*.6?u:null);
      if(ally){
        // One emergency dressing. Restock by tending another merc first.
        u.selfTreated=ally===u;
        ally.hp=Math.min(ally.max,ally.hp+((ally===u?14:30)+(skill.medic?(ally===u?10/3:10):0))*strength(u.star)*medicStrength(u));u.medicCD=interval(u,reloadBoost(skill.stimulant,5,5-2.5/3));this.stats.heals++;
        this.event('medic',u,{tx:ally.x,ty:ally.y});
      }
    }
    let bound=this.tauntTarget(u);
    let target=bound||this.nearest(u,this.zeds,(v,d)=>d<range&&this.f.visible(u,v)).hit;
    const danger=!target&&this.gas.find(g=>g.residue&&dist(u,g)<=g.radius&&this.f.visible(u,g));
    if(turning){
      this.avoidTurning(u,turning,sp);
    }else if(danger){
      u.order='retreat';this.retreat(u,danger,sp);
    }else if(z&&near.d<94&&this.f.visible(u,z)){
      u.order='retreat';
      if(u.build<=0&&u.kind==='scout'&&!this.traps.some(p=>p.life>0&&dist(p,u)<40)){
        this.traps.push({...pos(u),life:ranked(u,11),arm:.4,owner:u,rank,frost:true,r:area(u,62),damage:ranked(u,9)});
        this.stats.traps++;this.event('trap',u,{r:16,color:ICE});
        u.build=interval(u,8);
      }
      // Save the shorter, faster dash cycle for immediate threats.
      if(!bound&&near.d<72&&!u.dashCD&&!u.chill&&u.slow<=0&&skill.dash&&this.dash(u,z)){
        target=this.nearest(u,this.zeds,(v,d)=>d<range&&this.f.visible(u,v)).hit;
      }else if(u.kind==='scout'&&target){
        this.scoutSpacing(u,target,range,sp);
      }else{
        // Step back at full speed, then hold a firing position. A slower
        // attacker could never catch a merc who retreated indefinitely.
        const burst=retreatDuration[u.kind]??.4;
        if(u.retreatTime<=0)u.retreatTime=RETREAT_CYCLE;
        if(isLeaper(z)||u.retreatTime>RETREAT_CYCLE-burst){
          this.retreat(u,z,sp*(1+ranked(u,genePower(skill.reflex,.08),.13)));
        }else u.order='fire';
      }
    }else if(u.kind==='scout'&&target){
      this.scoutSpacing(u,target,range,sp);
    }else if(!bound&&u.loot&&!u.loot.used){
      u.order='salvage';this.walk(u,u.loot,salvageSpeed);
    }else if(!target&&u.advance>0&&z){
      u.order='pursue';this.walk(u,z,sp);u.advance-=STEP;
    }else u.order=target?'fire':'guard';
    // A step toward a pack or out of danger can put a wall in the line of fire.
    if(u.moving&&target&&(dist(u,target)>=range||!this.f.visible(u,target))){
      target=this.nearest(u,this.zeds,(v,d)=>d<range&&this.f.visible(u,v)).hit;
    }
    // Veterans learn to pick out a summoner in a crowd. Thralls still
    // draw fire while their Witch is out of range or behind cover.
    if(u.moving)bound=this.tauntTarget(u);
    if(bound)target=bound;
    if(!bound&&target?.summoned&&u.star>=8){
      const witch=this.zeds.find(v=>v.id===target.witchId&&canAct(v)&&dist(u,v)<range&&this.f.visible(u,v));
      if(witch)target=witch;
    }
    const formation=target&&u.cd<=1e-9?this.crossfire(u):0;
    if(!bound&&formation&&this.zeds.length>1&&target.hp>target.max*.4)target=this.focusFire(u,target,range);
    const closeFlame=target&&u.kind==='flame';
    if(u.kind==='heavy'&&near.d<=220)this.throwGrenade(u);
    if(target){
      u.angle=Math.atan2(target.y-u.y,target.x-u.x);
      // Carry the unused fraction of a step into the next shot. Sub-frame
      // volleys only continue while the shooter and target are still valid.
      for(let i=0;i<128&&u.cd<=1e-9&&!u.incubate&&!u.dead&&!target.dead;i++){
        u.cd+=interval(u,rate)*(.90+.2*this.combatRoll())*(u.chill>0?1.24:1);u.firing=1;
        // No hidden multiplier for sector, wave, or number of packs picked up.
        let power=damage*strength(u.star)*(u.firePower||1)*(1+formation)*(.80+.40*this.combatRoll());
        if(u.kind==='scout'&&target.sprinting>0)power*=1.15;
        if(u.kind==='sniper'&&target.sprinting>0)power*=1.15;
        if(skill.focus&&dist(u,target)>144)power*=1+.23/3*abilityWeight(u,skill.focus);
        if(u.weak>0){power*=1-u.weak;this.stats.weakShots++}
        // A rank earned by the shot can only enhance subsequent shots.
        const mods=shotMods(u);
        const shot=u.kind==='scout'?'sniper':u.kind==='heavy'?'heavy':'rifle';
        if(u.kind==='scout')u.rifleSet=true;
        this.event(shot,u,{tx:target.x,ty:target.y,scale:u.scale,from:u.id});
        if(skill.suppress||skill.pin)this.fieldPerk(u,target);
        if(closeFlame){
          for(let v of this.zeds)if(!v.dead&&!shielded(v)&&dist(u,v)<range+15&&Math.cos(Math.atan2(v.y-u.y,v.x-u.x)-u.angle)>.84-ranked(u,genePower(skill.bellows,.12),.22)&&this.f.visible(u,v)){
            this.hit(v,power,u);this.ignite(v,u);
            if(u.incubate)break;
          }
        }else{
          this.hit(target,power,u);
          if(!u.incubate&&mods.pierce){
            const amp=mods.piercePower;
            const hit=this.nearest(target,this.zeds,(v,d)=>d<=mods.pierceRange&&
              Math.cos(Math.atan2(v.y-target.y,v.x-target.x)-u.angle)>Math.cos(Math.min(Math.PI/2,Math.acos(.90)*amp))&&this.f.visible(target,v)).hit;
            if(hit){
              this.event('sniper',target,{tx:hit.x,ty:hit.y,amp});
              this.hit(hit,power*.55*amp,u);
            }
          }
          if(mods.penetration||mods.ricochet)ammoHits(this,u,target,power,mods);
          if(canAct(u)&&mods.multishot){
            const amp=mods.multiPower;
            const extra=this.nearest(u,this.zeds,(v,d)=>v!==target&&d<mods.multiRange&&this.f.visible(u,v)).hit;
            if(extra){
              this.stats.multishots++;
              this.event('multishot',u,{tx:extra.x,ty:extra.y,amp});
              this.hit(extra,power*.4*amp,u);
            }
          }
        }
        this.signature(u,target);
      }
    }
    if(!u.incubate)this.collectPack(u);
  }
  fieldPerk(u,target=null){
    if(u.fieldCD>0||!canAct(u)||u.stun>0||u.boss)return;
    const id=fieldSkills[u.kind],power=abilityWeight(u,u.skills[id]);
    if(!power)return;
    if(id==='mender'){
      const r=124*power;
      const group=this.mercs.filter(m=>m!==u&&canAct(m)&&m.hp<m.max&&dist(u,m)<=r&&this.f.visible(u,m));
      if(!group.length)return;
      for(const a of group)a.hp=Math.min(a.max,a.hp+19*power);
      this.event('triage',u,{r});u.fieldCD=interval(u,7);
    }else if(id==='bladeguard'){
      const r=64*power,foes=this.zeds.filter(z=>canAct(z)&&dist(z,u)<=r&&this.f.visible(u,z));
      if(foes.length<2)return;
      this.event('evoPulse',u,{r,color:'#f3be83'});u.fieldCD=interval(u,4);
      for(const z of foes)if(canAct(u))this.hit(z,14*power,u);
    }else if(target){
      const pin=id==='pin',r=(pin?46:67)*power;
      this.event('evoPulse',target,{r,color:pin?ICE:GOLD});u.fieldCD=interval(u,pin?6:4);
      for(const z of this.zeds)if(canAct(z)&&dist(z,target)<=r&&this.f.visible(z,target)){
        z.slow=Math.max(z.slow,(pin?1.15:.5)*power);
        if(pin)z.sprinting=0;
      }
    }
  }
  rollPack(p){
    p.rank=p.mechPack&&Number.isSafeInteger(p.rank)&&p.rank>0?p.rank:1;
    if(!p.mechPack){
      for(const key of ['weapon','ability','ammo','kits','inherited','carrierId'])delete p[key];
      return p;
    }
    // A sealed share can contain no kit at all. Never fill empty shares
    // from the random gear stream on inspection, landing or collection.
    if(Array.isArray(p.kits)){
      for(const key of ['weapon','ability','ammo']){
        if(p.kits.length)p[key]=p.kits[0][key];
        else delete p[key];
      }
      return p;
    }
    p.weapon??=weaponKeys[Math.floor(this.gearRoll()*weaponKeys.length)];
    p.ability??=abilityKeys[Math.floor(this.gearRoll()*abilityKeys.length)];
    p.ammo??=this.ammoRoll()<.5?'penetration':'ricochet';
    return p;
  }
  collectPack(u,only=null){
    if(u.team!=='merc'||u.dead||u.incubate||(u.boss&&shielded(u))||this.turningNear(u))return;
    for(const p of this.packs){
      // Only regular Mercs can walk over gold. Mechs take it on landing.
      if(only&&p!==only)continue;
      if(p.used||p.life<=0||this.time<p.ready||(u.boss&&p.mechPack))continue;
      const distance=dist(p,u);
      // A body can cover a drop. Permit a pickup at physical contact,
      // without extending pickup range for ordinary unobstructed loot.
      if(distance>=24&&(distance>38||!this.units.some(v=>v!==u&&!v.dead&&
        dist(v,p)<bodyRadius(v)&&dist(v,u)<=bodyGap(u,v)+.01)))continue;
      if(!this.f.visible(u,p)||this.turningNear(p))continue;
      p.used=true;
      const rank=p.mechPack?this.rollPack(p).rank:1;
      this.promote(u,rank);
      if(u.boss)this.stats.packsConsumed++;
      else this.recovered++;
      u.packsTaken++;
      if(p.mechPack)addItem(u,p);
      this.event('pickup',u,{color:p.mechPack?GOLD:ICE,r:15,mechCollector:!!u.boss,mechPack:!!p.mechPack,rank,
        msg:p.mechPack?'MECH +'+rank+'★':'+1★'});
      break;
    }
  }
  witch(u){
    if(u.kind!=='medic'||u.team!=='zombie'||u.dead||u.hp<=0||shielded(u))return;
    if(!u.poolCD&&this.pools.length&&this.necrotic.length<10){
      const range=area(u,144),r=area(u,76);
      const p=this.nearest(u,this.pools,(v,d)=>v.life>0&&this.time>=v.ready&&d<=range&&this.f.visible(u,v)&&
        !this.necrotic.some(a=>dist(a,v)<a.r*.5&&this.f.visible(a,v))).hit;
      if(p){
        // Spend this drop once. The field keeps its cast strength even if
        // its owner levels up, dies or leaves the arena before it expires.
        p.used=true;u.poolCD=interval(u,4);
        const max=ranked(u,5);
        this.necrotic.push({...pos(p),r,life:max,max,owner:u,power:strength(u.star),age:0});
        this.stats.pools++;
        this.event('evoPulse',p,{r,color:'#b482ff'});
        const pulse=effect(u,'harvest');
        if(pulse){
          this.event('evoPulse',p,{r:98*pulse,color:'#65eac5'});
          for(const z of this.zeds)if(!z.dead&&z.hp>0&&dist(p,z)<=98*pulse&&this.f.visible(p,z))
            z.hp=Math.min(z.max,z.hp+22*pulse);
        }
      }
    }
    if(u.summonCD)return;
    // Keep four entrances and a boss slot free, even in a crowded wave.
    u.summonCD=.5;
    if(this.units.length>=LIVE_LIMIT-5)return;
    let mine=0,total=0;
    for(const a of this.units)if(a.summoned&&!a.golem&&!a.dead){
      if(++total>=10||a.witchId===u.id&&++mine>=2)return;
    }
    // Try the facing side first, then adjacent angles. Skip solid terrain,
    // bodies, and any reserved landing site, including the summoner.
    for(const radius of [36,54])for(let i=0;i<16;i++){
      const a=u.angle+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
      const p={x:u.x+radius*Math.cos(a),y:u.y+radius*Math.sin(a)};
      if(!this.f.clear(p.x,p.y)||!this.f.visible(u,p,10))continue;
      if(this.units.some(v=>!v.dead&&(dist(p,v)<bodyGap(p,v)||
        v.leap&&Math.hypot(p.x-v.leap.toX,p.y-v.leap.toY)<bodyGap(p,v))))continue;
      const t=this.spawn(p,1,0,'rifle');
      t.summoned=true;t.witchId=u.id;t.hp=0;
      this.turn(t);
      u.summonCD=interval(u,8);
      this.stats.summons++;this.event('summon',t,{r:38});return;
    }
  }
  necroticStep(){
    if(!this.necrotic.length)return;
    // Run after auras() resets wither. Only the strongest visible field
    // affects a unit this step, with no lingering slow after leaving.
    for(const u of this.units){
      if(u.dead||u.incubate||u.entry||u.leap||u.hp<=0||shielded(u))continue;
      let p=null;
      for(const a of this.necrotic)if((!p||a.power>p.power)&&dist(u,a)<=a.r&&this.f.visible(a,u))p=a;
      if(!p)continue;
      if(u.team==='merc'){
        u.weak=Math.max(u.weak,Math.min(.55,.38*p.power));
        u.wither=Math.max(u.wither,Math.min(.45,.23*p.power));
        if(p.age%15===0)this.hurtMerc(u,7*p.power,0,p.owner);
      }else if(p.age%15===0)u.hp=Math.min(u.max,u.hp+7*p.power);
    }
    for(const p of this.necrotic){p.age++;p.life-=STEP}
    this.necrotic=this.necrotic.filter(p=>p.life>1e-6);
  }
  zombie(u){
    if(u.leap){
      u.leap.life-=STEP;u.vx=u.vy=0;
      if(u.leap.life>1e-6)return;
      u.leap=null;
      const ice=effect(u,'icefall');
      if(ice&&!shielded(u)){
        const r=71*ice;
        this.event('frostTrap',u,{r});
        for(const m of this.covers(u,r)){
          this.hurtMerc(m,9*ice,0,u);
          if(!m.incubate)m.slow=Math.max(m.slow,.65*ice);
        }
      }
    }
    const x=u.x,y=u.y;
    const regen=u.healing+.015*u.max*effect(u,'mend');
    if(regen&&!(u.regenWait>0))u.hp=Math.min(u.max,u.hp+regen*STEP);
    if(evo(u,'molt')&&!shielded(u)&&!u.moltCD&&(u.burn>0||u.slow>0)){
      u.burn=u.slow=0;u.fireSource=null;u.fireLock=1;
      u.moltCD=moltTime(evo(u,'molt'),u.star);this.event('evoPulse',u,{r:44*effect(u,'molt'),color:'#72e5ca'});
    }
    if(u.kind==='medic')this.witch(u);
    if(u.kind==='cqc')this.tentacle(u);
    const runner=isLeaper(u);
    const boost=(1+.06*this.tier.pace)*(this.mutation==='rush'?1.27:1)*
      (u.frenzy>0?1.3:1);
    const rush=this.frenzy>0?1.6:1;
    let speed=travelSpeed(u)*rush*(runner?u.stride*boost:1)*(u.slow>0 ? .32 : 1);
    const enemy=this.threat(u,this.mercs,94),prey=enemy.hit;
    let goal=prey;
    if(shielded(u)){
      const pool=!u.golem&&this.nearest(u,this.pools,(p,d)=>this.stance==='feed'||(d<=95&&this.f.visible(u,p))).hit;
      if(pool)goal=pool;
      else if(prey&&enemy.d<=26&&this.f.visible(u,prey))goal=null;
      else if(!prey&&this.call)goal=this.nearest(u,this.f.exits).hit;
      if(goal)this.walk(u,goal,speed);
    }else if(prey&&enemy.d<=u.biteRange&&this.f.visible(u,prey)){
      u.angle=Math.atan2(prey.y-u.y,prey.x-u.x);
      for(let i=0;i<128&&u.cd<=1e-9&&!prey.incubate&&!prey.dead&&!u.dead;i++){
        u.firing=1;prey.flash=1;
        const damage=this.classBite(u,prey,u.golem?24:bitePower[u.kind])*(.80+.40*this.combatRoll());
        let guard=0;
        if(prey.skills.parry&&!prey.guardCD&&!prey.stun){
          guard=armour(prey.star,.37*rankAmp(prey.skills.parry));
          prey.guardCD=interval(prey,3/rankAmp(prey.skills.parry));this.stats.blocks++;
          this.event('block',prey,{r:ranked(prey,31)});
        }
        if(prey.skills.shield&&!prey.guardCD){
          const amp=rankAmp(prey.skills.shield);
          prey.guardCD=interval(prey,6/amp);guard=armour(prey.star,.5*amp);
          this.stats.blocks++;this.event('block',prey,{r:32*amp});
        }
        const beforeBite=prey.hp;
        this.hurtMerc(prey,damage,guard,u);
        // Exclude blocked damage, overkill and any follow-up class effects.
        const drainLimit=.1*(beforeBite-prey.hp);
        this.evolvedBite(u,prey,beforeBite-prey.hp);
        this.classStrike(u,prey);
        this.specialBite(u,prey);
        if(effect(u,'frostbite')&&!prey.incubate&&!prey.dead)
          prey.slow=Math.min(ranked(u,4),Math.max(0,prey.slow)+.4*effect(u,'frostbite'));
        this.signature(u,prey);
        if(enemy.d>55)this.event('claw',u,{tx:prey.x,ty:prey.y});
        else if(!prey.incubate&&!prey.dead)this.event('hit',prey,{angle:u.angle,from:u.id});
        u.hp=Math.min(u.max,u.hp+Math.min(10,effect(u,'leeching'))*drainLimit+Math.min(u.lifeSteal,drainLimit)+(this.mutation==='leech'?Math.min(46,drainLimit):0));
        // Non-Leapers channel the same bonuses into bite rate.
        u.cd+=interval(u,biteInterval(u))*(.90+.2*this.combatRoll())/rush/(runner?1:boost)/(1+.12*effect(u,'fury'));
      }
    }else{
      if(!u.golem&&this.stance==='feed'&&this.pools.length&&enemy.d>64)goal=this.nearest(u,this.pools).hit||goal;
      if(!goal&&!prey&&this.call)goal=this.nearest(u,this.f.exits).hit;
      if(runner&&prey&&goal===prey&&u.slow<=0){
        if(u.classCD<=0&&enemy.d>=64&&enemy.d<=220&&this.f.visible(u,prey,10)){
          u.classCD=interval(u,4-genePower(u.genes.wind,2.4));u.sprinting=ranked(u,1.15+genePower(u.genes.wind,1.2),8);
          this.stats.sprints++;this.event('sprint',u,{angle:Math.atan2(prey.y-u.y,prey.x-u.x)});
        }
        if(u.sprinting>0)speed*=1.38;
      }
      if(runner&&prey&&goal===prey&&this.pounce(u,prey))return;
      this.walk(u,goal,speed);
    }
    if(!u.golem)for(let p of this.pools)if(!p.used&&this.time>=p.ready&&dist(p,u)<pullRadius(evo(u,'magnet'),u.star)&&this.f.visible(p,u)){
      p.used=true;this.absorbed++;
      const genes=this.promoteZombie(u,1);
      // Only essence heals the additional 42 HP. Kills preserve wounds.
      u.hp=Math.min(u.max,u.hp+42);
      const [name,color]=this.choicesEnabled||u.summoned?['Essence',roles[u.kind].color]:genes?classGenes[u.lastGene]:traits[u.lastTrait];
      this.event('pickup',u,{msg:name.toUpperCase()+' +1★',color});break;
    }
    u.vx=(u.x-x)/STEP;u.vy=(u.y-y)/STEP;
    if(shielded(u))return;
    for(let p of this.traps)if(!p.hacked&&p.life>0&&p.arm<=0&&dist(u,p)<26&&this.f.visible(u,p)){
      if(p.frost){
        p.life=0;this.event('frostTrap',p,{r:p.r});
        for(const a of this.zeds)if(!a.dead&&!a.leap&&!shielded(a)&&dist(p,a)<=p.r&&this.f.visible(p,a)){
          a.slow=Math.max(a.slow,Math.min(4,1.8*strength(p.rank)));a.sprinting=0;
          this.hit(a,p.damage,p.owner);
        }
        break;
      }
      u.slow=Math.max(u.slow,Math.min(4,1.4*strength(p.rank||0)));u.sprinting=0;p.life=0;
      this.event('snare',p,{r:30,color:ICE});this.hit(u,p.damage||15,p.owner);break;
    }
  }
  mechPoint(){return {x:this.f.W/2,y:this.f.H/2}}
  salvageSites(u,count){
    const f=this.f,wreck=f.cell(u),route=f.field(wreck);
    // Use the navigation mesh, including doors a merc can open. The floor
    // list excludes exits, crates, walls and the doors themselves.
    const floor=f.floor.filter(p=>f.cell(p)!==wreck&&route[f.cell(p)]<9999&&f.clear(p.x,p.y));
    if(!floor.length)return [pos(u)];
    const nearby=[...this.packs,...this.pools].filter(p=>!p.used&&p.life>0);
    const choices=floor.map(p=>{
      const overlap=nearby.some(q=>dist(p,q)<CELL)||f.exits.some(q=>dist(p,q)<CELL*1.5);
      const danger=this.gas.some(g=>dist(g,p)<=g.radius&&f.visible(g,p));
      const busy=this.units.some(q=>!q.dead&&dist(q,p)<CELL);
      return {p,gap:dist(p,u),penalty:(overlap?f.W+f.H:0)+(danger?3*CELL:0)+(busy?CELL:0)};
    });
    // Randomise well-spaced choices independently of shots and gear rolls.
    const roll=rng(this.seed^Math.imul(u.id,0x9e3779b1)^this.wave);
    // Beyond this gap all safe locations are equally good, so each
    // destruction doesn't funnel the equipment into the same four corners.
    const spacing=Math.max(5*CELL,.45*Math.min(f.W,f.H));
    const sites=[];
    while(sites.length<count&&choices.length){
      let best=0,high=-Infinity;
      for(let i=0;i<choices.length;i++){
        const c=choices[i];
        const score=Math.min(spacing,c.gap)*(.65+.35*roll())-c.penalty;
        if(score>high){high=score;best=i}
      }
      const {p}=choices.splice(best,1)[0];
      sites.push(p);
      for(const c of choices)c.gap=Math.min(c.gap,dist(p,c.p));
    }
    return sites;
  }
  mechDrops(u){
    const sites=this.endless?this.salvageSites(u,Math.min(u.star,MECH_DROPS)):[pos(u)];
    const shares=mechDistribution(u,sites.length),n=shares.length;
    return shares.map(({rank,kits},i)=>this.rollPack({
      ...pos(sites[i]),rank,kits,mechPack:true,life:Infinity,ready:this.time+SALVAGE_DELAY,
      launch:n>1?{...pos(u),time:this.time,duration:.85+i*.08}:null,
      sourceId:u.id,sourceRank:u.star,shareIndex:i+1,shareCount:n
    }));
  }
  spawnMech(){
    // Resolve the sweep once at landing, even for drops still in flight.
    // Gold shares preserve the previous Mech’s packed equipment. Ordinary packs
    // grant one star each and never supply gear, even with legacy item fields.
    const packs=[],u=this.spawn(this.mechPoint(),2);
    let stars=0,goldStars=0,gold=0;
    for(const p of this.packs){
      if(p.used||p.life<=0)continue;
      p.used=true;delete p.collector;
      if(p.mechPack){
        const {rank,weapon,ability}=this.rollPack(p);
        addItem(u,p);
        gold++;goldStars+=rank;stars+=rank;
        packs.push({...pos(p),rank,mechPack:true,weapon,ability});
      }else{
        stars++;
        packs.push({...pos(p),rank:1});
      }
    }
    this.packs=[];
    for(const m of this.units)if(m.loot?.used)m.loot=null;
    const star=this.wave+stars,scale=strength(star);
    u.landingWave=this.wave;u.killStars=0;
    u.packsTaken=u.landingPacks=packs.length;
    u.landingGold=gold;u.landingGoldStars=goldStars;u.landingStars=stars;
    // If there is no equipment left to inherit, bring five sealed starter
    // kits. They are cargo only. As soon as any kit is inherited, there are
    // no extras. Both the preview and the wreck use this exact inventory.
    u.reserveKits=u.gear?[]:Array.from({length:MECH_DROPS},()=>{
      const {weapon,ability,ammo}=this.rollPack({mechPack:true});
      return {weapon,ability,ammo};
    });
    this.stats.packsConsumed+=packs.length;
    Object.assign(u,{boss:true,star,scale,max:MECH_HP*scale,hp:MECH_HP*scale,
      protection:MECH_SHIELD,loot:null,order:'boot',cd:0,angle:Math.PI/2,barrel:1,entry:null,build:0});
    this.separate();
    this.stats.mechs++;
    this.event('mech',u,{star,n:packs.length,packs,rank:stars,gold:u.landingGold});
    return u;
  }
  mechLoot(u){
    if(!this.packs.length||this.turningNear(u))return null;
    const f=this.f;
    // Compare routes, including detours around walls and through doors.
    const travel=(v,p,d)=>f.visible(v,p,10)?d:Math.max(d,CELL*f.field(f.cell(p))[f.cell(v)]);
    let best=null,cost=Infinity;
    for(const p of this.packs){
      if(p.mechPack||p.used||p.life<=0||this.time<p.ready)continue;
      const d=dist(u,p),current=u.loot===p;
      if(d>MECH_RANGE||(!current&&d>=cost)||this.turningNear(p))continue;
      const route=travel(u,p,d);
      if(route>MECH_RANGE||(!current&&route>=cost))continue;
      // A distant merc may already be assigned to every pack on the map.
      // Give the closer collector first chance. Existing claims win ties.
      if(this.mercs.some(m=>m!==u&&!m.dead&&!m.incubate&&m.loot===p&&travel(m,p,dist(m,p))<=route))continue;
      if(this.gas.some(g=>dist(p,g)<g.radius&&f.visible(g,p)))continue;
      if(this.nearest(p,this.zeds,(z,r)=>r<76&&f.visible(p,z)).hit)continue;
      // Stick with an eligible destination rather than oscillating.
      if(current)return p;
      best=p;cost=route;
    }
    return best;
  }
  mechAttack(u){
    if(shielded(u)||u.dead)return;
    const target=()=>this.tauntTarget(u)||this.nearest(u,this.zeds,(z,d)=>d<=MECH_RANGE&&this.f.visible(u,z)).hit;
    let z=target();
    // Recheck the firing lane every tick, including during cannon cooldown.
    u.loot=z?null:this.mechLoot(u);
    if(!z){
      const goal=u.loot||this.nearest(u,this.zeds).hit;
      u.order=u.loot?'salvage':goal?'pursue':'guard';
      if(goal){
        const {x,y}=u;
        this.walk(u,goal,30*(u.chill>0 ? .55 : 1)*(u.slow>0 ? .42 : 1)*(1-u.wither));
        // A selected pack can be directly underfoot. Preserve incidental
        // pickups when walking toward a zombie, but never when firing.
        if(u.loot){
          this.collectPack(u,u.loot);
          if(u.loot.used)u.loot=null;
        }else if(u.x!==x||u.y!==y)this.collectPack(u);
      }
      return;
    }
    u.order='fire';u.angle=Math.atan2(z.y-u.y,z.x-u.x);
    // One volley per interval. Check both targets after each shell because
    // a Plague Bomber or a reflected hit can destroy the firing mech.
    u.cd=Math.max(-STEP,u.cd);
    for(let volley=0;volley<128&&u.cd<=1e-9&&!u.dead&&z;volley++){
      u.cd+=interval(u,.9)*(u.chill>0?1.24:1);u.firing=1;
      for(const barrel of [-1,1]){
        u.angle=Math.atan2(z.y-u.y,z.x-u.x);u.barrel=barrel;
        this.event('heavy',u,{tx:z.x,ty:z.y,boss:true,scale:u.scale,barrel,angle:u.angle});
        const damage=12*u.scale*(1-u.weak);
        this.hit(z,damage,u);
        if(u.gear)ammoHits(this,u,z,damage);
        if(u.dead)return;
        if(z.dead){z=target();if(!z)return}
      }
    }
  }
  waveEntries(amount){
    const exits=this.f.exits,n=exits.length,offset=((this.seed>>>0)+this.wave)%n;
    return exits.map((pad,i)=>({pad,amount:Math.floor(amount/n)+Number((i+n-offset)%n<amount%n)}));
  }
  entrySlot(pad){
    // March out from the actual entrance, even when the horde is camping it.
    // Never project a spawn to the other side of a wall or closed door.
    const f=this.f;
    const inward=pad.x===72?0:pad.x===f.W-72?Math.PI:pad.y===72?Math.PI/2:-Math.PI/2;
    for(const radius of [0,32,46,64,79,96,110,124,144]){
      const samples=radius?48:1;
      for(let j=0;j<samples;j++){
        const a=inward+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/24;
        const p=radius?{x:pad.x+radius*Math.cos(a),y:pad.y+radius*Math.sin(a)}:pad;
        if(radius&&(!f.clear(p.x,p.y,11)||!f.visible(pad,p,11)))continue;
        if(!this.units.some(v=>!v.dead&&dist(p,v)<Math.max(30,bodyGap(p,v))))return p;
      }
    }
    return null;
  }
  waveBase(){
    return this.endless?endlessSquad(this.wave+1):Math.min(14,6+2*this.wave);
  }
  reserveHorde(){
    if(!this.endless||this.zeds.length<=32)return;
    const retired=new Set(this.zeds.slice().sort((a,b)=>Number(!!b.golem)-Number(!!a.golem)||b.star-a.star||b.hp-a.hp).slice(32));
    this.units=this.units.filter(u=>!retired.has(u));
    this.event('reserve',this.mechPoint(),{n:retired.size});
    this.refresh();
  }
  sendSquad(entries,requested,bossDue){
    const wave=this.wave+1;
    // Reserve only the first group. Round-robin assignment keeps all
    // entrances useful without iterating over a late wave's full headcount.
    const group=entries.map(({pad})=>({pad,amount:0}));
    let slots=Math.min(requested,LIVE_LIMIT-this.units.length-Number(bossDue));
    while(slots>0){
      const before=slots;
      for(let i=0;i<group.length&&slots;i++){
        if(group[i].amount>=entries[i].amount)continue;
        group[i].amount++;slots--;
      }
      if(slots===before)break;
    }
    const middle=this.mechPoint(),squad=[];
    // A blocked entrance can spill into any other clear lane on this tick.
    const landed=group.map(()=>0),full=new Set();
    for(let i=0;i<group.length;i++){
      let left=group[i].amount;
      for(let offset=0;offset<group.length&&left;offset++){
        const g=(i+offset)%group.length,pad=group[g].pad;
        if(full.has(g))continue;
        while(left){
          const slot=this.entrySlot(pad);
          if(!slot){full.add(g);break}
          const m=this.spawn(slot,squad.length,wave);
          m.entry={...pos(pad),at:this.time,delay:Math.min(2.6,landed[g]++*.065)};
          m.cd=0;
          m.angle=Math.atan2(middle.y-pad.y,middle.x-pad.x);m.order='enter';
          squad.push(m);left--;
        }
      }
    }
    if(!squad.length)return false;
    const arrived=squad.length,folded=requested-arrived;
    // The specialist at index zero always lands. For indices [arrived,
    // requested), spawn() gives floor(wave/3) stars, plus one at every
    // third index from level 4. A zero-star recruit contributes one star.
    const base=Math.floor(wave/3);
    const bonus=base&&this.lvl+Math.floor(wave/2)>=4?
      Math.ceil(requested/3)-Math.ceil(arrived/3):0;
    const stars=Math.min(Number.MAX_SAFE_INTEGER-base-8,folded*Math.max(1,base)+bonus);
    const share=Math.floor(stars/arrived),extra=stars%arrived;
    for(const [i,m] of squad.entries()){
      m.waveBonus=share+Number(i<extra);
      // One wave banner replaces dozens of overlapping promotion labels.
      if(m.waveBonus)this.promote(m,m.waveBonus,false,false);
    }
    landed.forEach((n,i)=>{if(n)this.event('entry',group[i].pad,{n})});
    this.lastWave={requested,arrived,folded,stars};
    return true;
  }
  reinforcements(){
    const bossDue=this.endless&&(this.wave+1)%5===0;
    const available=LIVE_LIMIT-this.units.length+(this.endless?Math.max(0,this.zeds.length-32):0)-Number(bossDue);
    if(!this.call&&this.time>=this.next&&(this.mercs.length||this.endless)){
      if(!this.f.exits.length||available<(this.endless?1:this.f.exits.length)){this.next=this.time+1;return}
      const callers=this.mercs.filter(m=>!m.stun&&!m.boss&&m.kind==='medic'&&!m.dead&&!m.incubate&&!m.entry&&!shielded(m));
      let caller=callers[Math.floor(this.r()*callers.length)];
      for(const m of callers)if(mercBackup(m)>mercBackup(caller))caller=m;
      const base=this.waveBase(),request=Math.min(Number.MAX_SAFE_INTEGER,base+mercBackup(caller));
      // Preserve fractional Squad leader reinforcements for the next
      // completed call. An interrupted call cannot spend this credit.
      const credit=caller?Math.max(0,(caller.backupCredit||0)+backupPower(caller)-mercBackup(caller)):0;
      const amount=this.endless?request:Math.min(available,request);
      const bonus=Math.max(0,amount-base),entries=this.waveEntries(amount);
      this.call={arrival:this.time+3,entries,caller,amount,bonus,credit};
      this.event('radio',caller||this.mechPoint(),{n:amount,bonus});
    }
    if(this.call?.caller?.incubate||this.call?.caller?.dead){
      this.event('jam',this.call.caller);this.jams++;this.call=null;
      this.next=this.time+this.info[5];this.score+=180;
    }
    if(!this.call||this.time<this.call.arrival)return;
    const base=this.waveBase(),amount=this.call.amount??base;
    const entries=this.call.entries??this.waveEntries(amount);
    this.reserveHorde();
    // A summoning ability or moving crowd may have closed the last slot
    // during the radio countdown. No wave, credit or boss is spent until
    // at least one actual reinforcement can land.
    if(!this.sendSquad(entries,amount,bossDue)){
      this.call=null;this.next=this.time+1;return;
    }
    if(this.call.caller)this.call.caller.backupCredit=this.call.credit||0;
    this.call=null;
    this.wave++;
    if(bossDue)this.spawnMech();
    const {arrived,folded,stars}=this.lastWave;
    this.event('wave',this.mechPoint(),{n:arrived,elite:bossDue,folded,stars});
    this.stats.backup+=Math.max(0,amount-base);
    this.next=this.time+Math.max(10,this.info[5]-3-Math.floor(this.wave/2));
    this.refresh();
  }
  // Sweep the whole segment, including instant dashes and Leaper lunges.
  // Return the fraction that can be traversed before first body contact.
  travelFraction(u,dx,dy){
    const length2=dx*dx+dy*dy;
    if(length2<1e-14)return 1;
    const reachX=Math.abs(dx)+38,reachY=Math.abs(dy)+38;
    let t=1;
    for(const v of this.units){
      if(u===v||v.dead)continue;
      const x=v.x-u.x,y=v.y-u.y;
      if(Math.abs(x)>reachX||Math.abs(y)>reachY||phasesThrough(u,v))continue;
      const toward=x*dx+y*dy;
      if(toward<=0)continue;
      const r=bodyGap(u,v),gap=x*x+y*y-r*r;
      const discriminant=toward*toward-length2*gap;
      if(discriminant<=CONTACT_EPS*length2)continue;
      const limit=gap/(toward+Math.sqrt(discriminant));
      if(limit<=0)return 0;
      if(limit<t-CONTACT_EPS)t=limit;
    }
    return t;
  }
  moveBody(u,dx,dy,goal){
    const length=Math.hypot(dx,dy);
    if(length<1e-7){u.moving=false;return}
    const t=this.travelFraction(u,dx,dy);
    let x=dx*t,y=dy*t;
    // Slide round blocked paths without pushing the front row or adding
    // speed. Keep a stable passing side when the approaches are tied.
    if(t<.85&&(!goal.team||dist(u,goal)>bodyGap(u,goal)+length)){
      const side=u.passSide||(u.id%2?1:-1);
      const avoiding=u.team==='merc'&&this.turning.length&&!this.turningNear(u);
      for(const turn of [1,-1,2,-2,3,-3]){
        const a=side*turn*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
        const vx=dx*c-dy*s,vy=dx*s+dy*c;
        if(!this.f.clear(u.x+vx,u.y+vy)||this.travelFraction(u,vx,vy)<1)continue;
        if(avoiding&&this.turningNear({x:u.x+vx,y:u.y+vy}))continue;
        x=vx;y=vy;u.passSide=side*Math.sign(turn);break;
      }
    }
    // At a corner a shortened diagonal can hit a wall even if its
    // original destination was clear. Slide along the clear axis instead.
    if(!this.f.clear(u.x+x,u.y+y)){
      if(this.f.clear(u.x+x,u.y)&&this.travelFraction(u,x,0)===1)y=0;
      else if(this.f.clear(u.x,u.y+y)&&this.travelFraction(u,0,y)===1)x=0;
      else x=y=0;
    }
    u.x+=x;u.y+=y;u.moving=x*x+y*y>1e-9;
  }
  separate(){
    // Resolve exceptional overlaps on placement (especially a mech
    // landing on a group). Preserve locked bodies and earlier spawns.
    const a=this.units,f=this.f;
    let conflict=false;
    for(let i=1;i<a.length&&!conflict;i++){
      const u=a[i];if(u.dead)continue;
      for(let j=0;j<i;j++){
        const v=a[j],x=u.x-v.x,y=u.y-v.y;
        if(v.dead||Math.abs(x)>=38||Math.abs(y)>=38||phasesThrough(u,v))continue;
        if(x*x+y*y<bodyGap(u,v)**2-CONTACT_EPS){conflict=true;break}
      }
    }
    if(!conflict)return;
    const priority=u=>u.boss&&shielded(u)?0:u.incubate?1:u.phaseEnd===this.tick?3:2;
    const placed=[];
    for(const u of a.filter(v=>!v.dead).sort((u,v)=>priority(u)-priority(v))){
      const blocked=(x,y)=>placed.find(v=>(x-v.x)**2+(y-v.y)**2<bodyGap(u,v)**2-CONTACT_EPS&&!phasesThrough(u,v));
      const v=blocked(u.x,u.y);
      if(v){
        const angle=u.x===v.x&&u.y===v.y?u.id*2.39996:Math.atan2(u.y-v.y,u.x-v.x);
        const start=bodyGap(u,v)-dist(u,v);
        // Search from the nearest free edge outwards, with no wall jumps.
        search:for(let r=start;r<=Math.max(f.W,f.H);r+=7){
          const n=Math.max(16,Math.ceil(r*.55));
          for(let k=0;k<n;k++){
            const a=angle+(k%2?-1:1)*Math.ceil(k/2)*2*Math.PI/n;
            const x=u.x+r*Math.cos(a),y=u.y+r*Math.sin(a);
            if(!f.clear(x,y)||blocked(x,y)||!f.visible(u,{x,y},10))continue;
            u.x=x;u.y=y;break search;
          }
        }
      }
      placed.push(u);
    }
  }
  step(){
    if(this.offer||!this.started||this.done)return;
    this.time=(++this.tick)*STEP;
    if(this.tick>this.chainUntil)this.chain=0;
    for(let k in this.cool)this.cool[k]=Math.max(0,this.cool[k]-STEP);
    // Only pickups or Witch conversions remove floor loot. Traps, gas
    // and active necrotic fields keep their own temporary lifetimes.
    for(const k of ['pools','packs'])if(this[k].some(a=>a.used))this[k]=this[k].filter(a=>!a.used);
    this.traps=this.traps.filter(a=>!a.used&&(a.life-=STEP)>0);
    for(const trap of this.traps)trap.arm=trap.arm<STEP+1e-6?0:trap.arm-STEP;
    for(let u of this.units){
      // Use an integer count of simulation steps, including at double speed.
      // This runs before conversion, so a new zombie gets all 90 ticks.
      if(u.protection>0){
        u.protection=Math.max(0,Math.round(u.protection/STEP)-1)*STEP;
        if(!u.protection)u.phaseEnd=this.tick;
      }
      if(u.entry&&this.time-u.entry.at>=u.entry.delay+.28)u.entry=null;
      u.exposed=false;
      u.flash=Math.max(0,u.flash-STEP*4);u.firing=Math.max(0,u.firing-STEP*6);
      // A defender who waited for a target must not bank a burst.
      u.cd=u.cd>0?u.cd-STEP:0;
      if(Math.abs(u.cd)<1e-9)u.cd=0;
      u.slow-=STEP;u.build-=STEP;u.moving=false;
      if(u.stun>0)u.stun=Math.max(0,u.stun-STEP-1e-12);
      if(u.pullLock>0)u.pullLock=Math.max(0,u.pullLock-STEP-1e-12);
      if(u.grab)this.reel(u);
      if(u.signatureCD>0)u.signatureCD=u.signatureCD<=STEP+1e-6?0:u.signatureCD-STEP;
      if(u.gear)for(const id in u.gearCD)u.gearCD[id]=Math.max(0,u.gearCD[id]-STEP-1e-12);
      if(u.star>=3)for(let i=0;i<2;i++)u.masteryCD[i]=Math.max(0,u.masteryCD[i]-STEP-1e-12);
      if(u.ward>0)u.ward=u.ward<=STEP+1e-6?0:u.ward-STEP;
      u.grenadeCD=Math.max(0,u.grenadeCD-STEP);
      if(u.retreatTime>0)u.retreatTime=Math.max(0,u.retreatTime-STEP);
      if(u.chill>0)u.chill=Math.max(0,u.chill-STEP);
      if(u.sprinting>0)u.sprinting=Math.max(0,u.sprinting-STEP);
      if(u.frenzy>0)u.frenzy=Math.max(0,u.frenzy-STEP);
      if(u.regenWait>0)u.regenWait=u.regenWait<=STEP+1e-9?0:u.regenWait-STEP;
      if(u.moltCD>0)u.moltCD=u.moltCD<=STEP+1e-9?0:u.moltCD-STEP;
      for(const key of u.team==='merc'?specTimers:traitTimers)if(u[key]>0)u[key]=u[key]<=STEP+1e-9?0:u[key]-STEP;
      if(u.incubate>0&&(u.incubate-=STEP)<.0001)this.turn(u);
    }
    // Reclaim solid space before combat on the very tick a shield expires
    // or a conversion makes two overlapping bodies teammates.
    this.separate();
    for(const m of this.units)if(m.toxin){
      const v=m.toxin;
      if(m.dead||m.incubate||m.team!=='merc')m.toxin=null;
      else if(this.tick>=v.next){
        v.next+=30;
        this.hurtMerc(m,v.damage,0,v.owner);
        this.event('evoPulse',m,{r:24,color:'#b4ee62'});
        if(!--v.left||m.incubate||m.dead)m.toxin=null;
      }
    }
    this.virusStep();
    if(this.gas.length)this.gasStep();
    this.refresh();
    this.hazards();
    if(this.tick%10===1)this.assign();
    for(const u of this.zeds)if(!u.dead){
      this.zombie(u);
      if(u.star>=3&&canAct(u))useMasteries(this,u);
    }
    if(this.frenzy>0){
      this.frenzy=Math.max(0,Math.round(this.frenzy/STEP)-1)*STEP;
      if(!this.frenzy)for(const z of this.zeds)if(z.cd>0)z.cd*=1.6;
    }
    this.auras();
    this.necroticStep();
    this.refresh();
    for(const m of this.mercs)if(!m.incubate&&!m.dead){
      this.merc(m);
      if(m.stun>0||!canAct(m))continue;
      if(!m.boss&&(m.skills.mender||m.skills.bladeguard))this.fieldPerk(m);
      if(!m.boss&&m.star>=4)useMasteries(this,m);
      if(m.gear)useGear(this,m);
    }
    this.units=this.units.filter(u=>!u.dead);
    this.refresh();
    if(!this.zeds.length&&!this.turning.length&&!this.gas.length&&!this.necrotic.length&&!this.mercs.some(m=>m.virus))this.done='loss';
    // An earner can die or leave during the same simulation tick.
    if(this.done){if(this.offer)this.prepareChoice();return}
    if(!this.mercs.length&&!this.call&&this.endless)this.next=Math.min(this.next,this.time+1);
    this.reinforcements();
    if(this.offer)this.prepareChoice();
    if(!this.endless&&!this.mercs.length&&!this.call&&!this.turning.length)this.done='win';
  }
}
// Kits retain the same three items across preview, transfer and collection.
// Starter rolls never advance the combat RNG.
const packWeapons={
  rail:{name:'Rail rifle',desc:'A 280-range bolt deals 13 damage and pierces one target behind it for half.',color:'#b4a3ff',seconds:3.8,range:280},
  scatter:{name:'Scattergun',desc:'Hits up to three enemies within 115 range for 8 damage each.',color:'#ffc461',seconds:3,range:115},
  tesla:{name:'Arc coil',desc:'Zaps one enemy for 10 damage, then jumps to a neighbour for 6.',color:'#6edbff',seconds:3.6,range:185},
  cryo:{name:'Frost pistol',desc:'Deals 7 damage, slows the target for 0.8s and cancels its sprint.',color:'#8effec',seconds:3.4,range:165},
  mortar:{name:'Burst mortar',desc:'Explodes on impact for 9 damage in a 50-radius area. Cover stops the blast.',color:'#ff8564',seconds:4.8,range:210},
  laser:{name:'Sun lance',desc:'Beams the enemy with the most health for 14 damage.',color:'#ff7fbd',seconds:3.2,range:195}
};
const packAbilities={
  pulse:{name:'Repulsor',desc:'Deals 8 damage to visible enemies within 82 range when one comes close.',color:'#ffcf74',seconds:6.5},
  repair:{name:'Field patch',desc:'Heals the most wounded nearby ally or the wearer for 12 HP.',color:'#71ffc4',seconds:7.5},
  barrier:{name:'Kinetic ward',desc:'When threatened, blocks 30% of the next hit for up to 3s. The 99% total limit applies.',color:'#79caff',seconds:8},
  haste:{name:'Overdrive',desc:'Cuts up to 0.3s from the next class shot and each equipped weapon reload.',color:'#fff18f',seconds:6},
  disrupt:{name:'Static net',desc:'Delays the nearest enemy attack by 0.22s and cancels its sprint. Maximum delay 0.55s.',color:'#c1a4ff',seconds:6.8},
  siphon:{name:'Life tap',desc:'Drains up to 8 HP from an enemy to heal the wounded wearer.',color:'#ff92aa',seconds:6.5}
};
const weaponKeys=Object.keys(packWeapons),abilityKeys=Object.keys(packAbilities);
const itemPower=copies=>1+.25*(copies-1);
const ammoTypes={
  penetration:{name:'Penetration',icon:'pierce',color:'#6fe4ff',factor:.5,range:110},
  ricochet:{name:'Ricochet',icon:'ricochet',color:'#ffbf48',factor:.4,range:90}
};
const ammoPower=(type,copies)=>Math.min(1,ammoTypes[type].factor*itemPower(copies));
// Normal Merc packs have no equipment. Only gold salvage can add a kit.
const packParts=n=>n;
function gearPower(u,id){
  const ammo=ammoTypes[id],items=ammo?u.ammo:packWeapons[id]?u.weapons:u.abilities;
  const n=items[id]||0;return !n?0:ammo?ammoPower(id,n):itemPower(n);
}
// Snapshot every modifier at the trigger pull. A gold kit adds a separate
// equipment stack, never another ability rank. Gear-only guns use plain ammo.
function shotMods(u){
  const s=u.skills;
  return {pierce:s.pierce,multishot:s.multishot,piercePower:abilityWeight(u,s.pierce),
    multiPower:abilityWeight(u,s.multishot),multiRange:area(u,stats[u.kind][0])*rankAmp(s.multishot)*rankAmp(s.focus),pierceRange:area(u,105)*rankAmp(s.pierce),
    penetration:(u.ammo.penetration||0)+Number(!!s.penetration),penAmp:s.penetration?abilityWeight(u,s.penetration):1,
    ricochet:(u.ammo.ricochet||0)+Number(!!s.ricochet),ricAmp:s.ricochet?abilityWeight(u,s.ricochet):1,
    penRange:area(u,ammoTypes.penetration.range)*rankAmp(s.penetration),
    ricRange:area(u,ammoTypes.ricochet.range)*rankAmp(s.ricochet)};
}
// One pass-through and one bounce at most. Use the original shot's power
// for both, even when a kill awards stars or the first impact is lethal.
function ammoHits(b,u,first,damage,mods=u.ammo){
  if(!canAct(u)||u.team!=='merc'||b.zeds.length<2)return;
  const {penetration,ricochet,penAmp=1,ricAmp=1}=mods;
  let origin=first;
  if(penetration){
    const dx=first.x-u.x,dy=first.y-u.y,len=Math.hypot(dx,dy);
    // A narrow corridor along the shot stops distant sideways hits.
    const hit=len>0&&b.nearest(first,b.zeds,(v,d)=>{
      if(d>(mods.penRange??area(u,ammoTypes.penetration.range)))return false;
      const x=v.x-first.x,y=v.y-first.y;
      return dx*x+dy*y>0&&Math.abs(dx*y-dy*x)<=14*len*penAmp&&
        b.f.visible(first,v)&&b.f.visible(u,v);
    }).hit;
    if(hit){
      b.stats.penetrations++;
      b.event('penetration',first,{tx:hit.x,ty:hit.y,amp:penAmp});
      b.hit(hit,damage*ammoPower('penetration',penetration)*penAmp,u);
      origin=hit;
    }
  }
  if(ricochet&&canAct(u)){
    const next=b.nearest(origin,b.zeds,(v,d)=>v!==first&&d<=(mods.ricRange??area(u,ammoTypes.ricochet.range))&&b.f.visible(origin,v)).hit;
    if(next){
      b.stats.ricochets++;
      b.event('ricochet',origin,{tx:next.x,ty:next.y,ammo:true,amp:ricAmp});
      b.hit(next,damage*ammoPower('ricochet',ricochet)*ricAmp,u);
    }
  }
}
function clearKit(u){
  u.weapons={};u.abilities={};u.gearCD={};u.masteryCD=[0,0];
  u.ammo={};u.shares={};u.carriedKits=[];u.lastAmmo=null;
  u.gear=0;u.lastWeapon=u.lastAbility=null;u.mechGear=false;
}
function addCopies(u,map,id,copies){
  map[id]=packParts((map[id]||0)+copies);
  // A duplicate makes the existing item stronger without resetting it.
  if(u.gearCD[id]===undefined)u.gearCD[id]=0;
}
// Keep the weapon, ability and ammo as one kit. The three count maps
// drive combat but cannot reconstruct the original pairings on their own.
function mechDistribution(u,sites=MECH_DROPS){
  const shares=mechShares(u.star,sites).map(rank=>({rank,kits:[]}));
  if(!shares.length)return shares;
  const inventory=u.carriedKits?.length?u.carriedKits:(u.reserveKits||[]);
  for(let i=0;i<inventory.length;i++)shares[i%shares.length].kits.push({...inventory[i]});
  return shares;
}
function addItem(u,pack){
  for(const p of pack.kits??[pack]){
    u.carriedKits.push({weapon:p.weapon,ability:p.ability,ammo:p.ammo});
    u.gear=packParts(u.gear+1);u.lastWeapon=p.weapon;u.lastAbility=p.ability;
    u.lastAmmo=p.ammo;u.ammo[p.ammo]=packParts((u.ammo[p.ammo]||0)+1);
    addCopies(u,u.weapons,p.weapon,1);
    addCopies(u,u.abilities,p.ability,1);
    if(pack.mechPack)u.mechGear=true;
  }
}
function canAct(u){
  return u&&!u.leap&&!u.incubate&&!u.dead&&!u.entry&&!shielded(u);
}
function useGear(b,u){
  if(u.stun>0||!u.gear||u.team!=='merc'||!canAct(u))return;
  const sight=(origin,v,r)=>canAct(v)&&dist(origin,v)<=r&&b.f.visible(origin,v);
  const near=(origin,r,fn=()=>true)=>{
    const g=origin===u&&b.tauntTarget(u);
    if(g)return sight(u,g,r)&&fn(g)?g:null;
    return b.nearest(origin,b.zeds,(v,d)=>d<=r&&fn(v)&&b.f.visible(origin,v)).hit;
  };
  const effect=(key,id,meta,target,from=u)=>b.event(key,from,{tx:target.x,ty:target.y,color:meta.color,msg:meta.name,id,side:u.team});
  // Item clocks run independently from each other, the main gun and class
  // cooldowns. Each effect checks its own valid targets before committing.
  for(const id in u.weapons){
    if(u.gearCD[id]>0)continue;
    const w=packWeapons[id];
    let z=near(u,w.range);
    if(!z)continue;
    if(id==='laser'&&!b.tauntTarget(u))for(const v of b.zeds)if(v.hp>z.hp&&sight(u,v,w.range))z=v;
    const power=strength(u.star)*gearPower(u,id)*(1-u.weak);
    let impact=0;
    const fire=(v,value,from=u)=>{
      if(!canAct(u)||!canAct(v))return;
      if(v===z)impact=value*power;
      effect('packShot',id,w,v,from);b.hit(v,value*power,u);
    };
    u.gearCD[id]=interval(u,w.seconds);b.stats.packShots++;
    if(id==='rail'){
      const angle=Math.atan2(z.y-u.y,z.x-u.x);
      const behind=near(z,96,v=>Math.cos(Math.atan2(v.y-z.y,v.x-z.x)-angle)>.94&&b.f.visible(u,v));
      fire(z,13);if(behind)fire(behind,6.5,z);
    }else if(id==='scatter'){
      const foes=[z,...b.zeds.filter(v=>v!==z&&sight(u,v,w.range)).sort((a,c)=>dist(a,u)-dist(c,u))];
      for(const v of foes.slice(0,3))fire(v,8);
    }else if(id==='tesla'){
      const jump=near(z,84);fire(z,10);if(jump)fire(jump,6,z);
    }else if(id==='cryo'){
      z.sprinting=0;z.slow=Math.max(z.slow,Math.min(2,.8*power));fire(z,7);
    }else if(id==='mortar'){
      for(const v of b.zeds)if(sight(z,v,50))fire(v,9);
    }else fire(z,14);
    // One upgrade chain per weapon discharge, not per pellet or splash hit.
    if(impact)ammoHits(b,u,z,impact);
    if(!canAct(u))return;
  }
  for(const id in u.abilities){
    if(u.gearCD[id]>0)continue;
    const a=packAbilities[id],power=strength(u.star)*gearPower(u,id);
    let target=u;
    if(id==='repair'){
      let missing=0;
      for(const m of b.mercs)if(m.max-m.hp>missing&&sight(u,m,125)){missing=m.max-m.hp;target=m}
      if(!missing)continue;
      target.hp=Math.min(target.max,target.hp+12*power);
    }else if(id==='pulse'){
      const victims=b.zeds.filter(v=>sight(u,v,82));
      if(!victims.length)continue;
      for(const v of victims){b.hit(v,8*power*(1-u.weak),u);if(!canAct(u))break}
    }else if(id==='barrier'){
      if(u.ward>0||!near(u,145))continue;
      u.ward=3;u.blockFraction=Math.min(MAX_ARMOUR,.30*power);
    }else if(id==='haste'){
      if(!near(u,220)||(u.cd<=0&&!Object.keys(u.weapons).some(k=>u.gearCD[k]>0)))continue;
      u.cd=Math.max(0,u.cd-.3*power);
      for(const k in u.weapons)u.gearCD[k]=Math.max(0,u.gearCD[k]-.3*power);
    }else if(id==='disrupt'){
      target=near(u,145);if(!target)continue;
      target.cd=Math.max(target.cd,Math.min(.55,.22*power));target.sprinting=0;
    }else if(id==='siphon'){
      if(u.hp>=u.max)continue;
      target=near(u,150);if(!target)continue;
      const hp=target.hp;b.hit(target,8*power*(1-u.weak),u);
      if(canAct(u))u.hp=Math.min(u.max,u.hp+hp-target.hp);
    }
    b.stats.packCasts++;u.gearCD[id]=interval(u,a.seconds);effect('packCast',id,a,target);
    if(!canAct(u))return;
  }
}

// Every rank milestone unlocks a permanent group tactic for this form.
// Cooldowns below are in base seconds. A use spends only its own timer.
function masteryPair(first,second){
  return [first,second].map(([name,desc,seconds],i)=>({name,desc,seconds,star:i?7:3}));
}
const masteries={
  cqc:{
    merc:masteryPair(
      ['Pommel strike','Interrupt a nearby zombie’s sprint and delay its bite.',4],
      ['Whirlwind','Spin through up to three clustered zombies.',7]),
    zombie:masteryPair(
      ['Crushing coils','Squeeze a stunned merc and recover some of the damage as HP.',5],
      ['Flesh graft','Restore tissue on up to two wounded packmates.',8])
  },
  heavy:{
    merc:masteryPair(
      ['Shield bash','Hits an attacker near an ally and delays its next bite.',5],
      ['Bunker buster','Rakes a group of up to three. Slowed zombies take double damage.',8]),
    zombie:masteryPair(
      ['Bone crusher','Crushes a merc beside a packmate and delays their next shield block.',6],
      ['Seismic roar','Slows up to three mercs and clears snares on nearby packmates.',9])
  },
  scout:{
    merc:masteryPair(
      ['Tripwire','Cuts off the fastest threat in a group. Sprinting zombies take extra damage.',4],
      ['Quick escape','Frees two allies from chills and slows, then guards their next hit.',8]),
    zombie:masteryPair(
      ['Hamstring','Rips into the weakest merc and slows them. Hits harder below half health.',4],
      ['Running start','Stirs up two packmates, speeding bites or sprints and refreshing class attacks.',8])
  },
  medic:{
    merc:masteryPair(
      ['Transfusion','Heals the weakest ally. Doubles the heal below half health.',5],
      ['Adrenaline shot','Readies two allies’ weapons and cuts the wait for traps, dashes and grenades.',9]),
    zombie:masteryPair(
      ['Frost ring','Chills two grouped mercs and slows their retreat.',5],
      ['Deep freeze','Drains heat from chilled mercs to heal the Witch and a wounded ally.',8])
  }
};
for(const kind of playableKinds){
  const list=masteries[kind].merc;list[0].star=4;list[1].star=8;
}
const canUseMastery=u=>u&&!u.leap&&!u.dead&&!u.incubate&&!shielded(u)&&!u.entry&&u.hp>0;
function useMasteries(b,u){
  if(u.stun>0||!canUseMastery(u)||u.boss||u.summoned||u.leap||u.star<3)return 0;
  const team=u.team,k=u.kind,merc=team==='merc',skills=masteries[k][team],cd=u.masteryCD;
  if(u.star<skills[0].star||cd[0]>0&&(u.star<skills[1].star||cd[1]>0))return 0;
  const enemies=merc?b.zeds:b.mercs,allies=merc?b.mercs:b.zeds;
  if(!enemies.length||enemies.length===1&&allies.length<2)return 0;
  const radius=k==='cqc'?ranked(u,merc?55:92):merc?stats[k][0]:Math.max(u.biteRange,area(u,k==='medic'?125:72));
  const inSight=(list,r)=>list.filter(v=>v!==u&&canUseMastery(v)&&dist(u,v)<=r&&b.f.visible(u,v));
  let fired=0;
  for(let i=0;i<2;i++){
    const ability=skills[i];
    if(u.star<ability.star||cd[i]>0||!canUseMastery(u))continue;
    // Recheck after each skill. Reflected damage, death clouds and armour
    // may have changed both groups in the middle of this simulation step.
    const foes=inSight(enemies,radius).sort((a,c)=>dist(u,a)-dist(u,c));
    if(!foes.length)break;
    const bound=merc&&b.tauntTarget(u);
    if(bound){
      const index=foes.indexOf(bound);
      if(index<0)break;
      foes.splice(index,1);foes.unshift(bound);
    }
    const friends=inSight(allies,area(u,135)).filter(a=>!a.boss);
    if(!friends.length&&foes.length<2)break;
    const near=foes[0],health=(a,c)=>a.hp/a.max-c.hp/c.max;
    const group=foes.filter(a=>dist(near,a)<=area(u,94)&&b.f.visible(near,a));
    const cluster=group.length>=2?group.slice(0,3):[];
    const power=strength(u.star),damage=power*(merc?1-u.weak:1);
    const hit=(a,n)=>{const before=a.hp;b.hit(a,n*damage,u);return before-a.hp};
    const heal=(a,n)=>{if(canUseMastery(a))a.hp=Math.min(a.max,a.hp+n)};
    const slow=(a,n)=>{a.slow=Math.max(a.slow,control(u,n))};
    const chill=(a,n)=>{a.chill=Math.max(a.chill,control(u,n))};
    const delay=(a,n)=>{a.cd=Math.max(a.cd,Math.min(ranked(u,n,1.25),interval(u,ability.seconds)*.5))};
    const hurry=(a,key,n)=>{if(a[key]>0)a[key]=Math.max(0,a[key]-power*n)};
    const wounds=friends.filter(a=>a.hp<a.max).sort(health);
    let targets=[],apply;
    switch(k){
      case 'cqc':
        if(merc&&!i){
          targets=[near];apply=a=>{a.sprinting=0;delay(a,.55);hit(a,9)};
        }else if(merc){
          targets=cluster;apply=a=>hit(a,14);
        }else if(!i){
          targets=foes.filter(a=>a.stun>0).slice(0,1);apply=a=>heal(u,hit(a,14)*.6);
        }else{
          targets=wounds.slice(0,2);apply=a=>heal(a,16*power);
        }
        break;
      case 'rifle':
        if(merc&&!i){
          targets=cluster.slice(0,2);apply=a=>{slow(a,.65);hit(a,8)};
        }else if(merc){
          targets=friends.filter(a=>a.chill>0||a.cd>0||a.signatureCD>0).slice(0,2);
          apply=a=>{a.chill=0;hurry(a,'cd',.45);hurry(a,'signatureCD',1.4)};
        }else if(!i){
          if(friends.length)targets=[near];
          apply=a=>heal(wounds[0],hit(a,16));
        }else{
          targets=cluster;apply=a=>{chill(a,1.3);delay(a,.38)};
        }
        break;
      case 'heavy':
        if(merc&&!i){
          if(friends.some(a=>dist(a,near)<=area(u,90)&&b.f.visible(a,near)))targets=[near];
          apply=a=>{delay(a,.6);hit(a,12)};
        }else if(merc){
          targets=cluster;apply=a=>hit(a,a.slow>0?22:11);
        }else if(!i){
          if(friends.length)targets=[near];
          apply=a=>{hit(a,17);if(canUseMastery(a))a.guardCD=Math.max(a.guardCD,control(u,1.25))};
        }else{
          targets=cluster;
          apply=a=>{slow(a,1.1);hit(a,8);if(a===near)for(const v of friends)v.slow=0};
        }
        break;
      case 'scout':
        if(merc&&!i){
          if(cluster.length)targets=[bound||cluster.find(a=>a.sprinting>0)||near];
          apply=a=>{const running=a.sprinting>0;a.sprinting=0;slow(a,.9);hit(a,running?19:9)};
        }else if(merc){
          targets=friends.filter(a=>!(a.ward>0)).sort(health).slice(0,2);
          apply=a=>{a.chill=a.slow=0;a.ward=boon(u,2);a.blockFraction=armour(u.star,.32)};
        }else if(!i){
          targets=[foes.sort(health)[0]];
          apply=a=>{slow(a,.75);hit(a,a.hp<a.max*.5?18:9)};
        }else{
          targets=friends.slice(0,2);
          apply=a=>{a.frenzy=Math.max(a.frenzy,boon(u,1.7));hurry(a,'classCD',1.2)};
        }
        break;
      case 'grenadier':
        targets=cluster;
        if(merc&&!i)apply=a=>{delay(a,.5);hit(a,7)};
        else if(merc)apply=a=>{hit(a,10);if(canUseMastery(u)&&canUseMastery(a))b.ignite(a,u)};
        else if(!i)apply=a=>{slow(a,.7);hit(a,8)};
        else apply=a=>hit(a,a.exposed?26:13);
        break;
      case 'medic':
        if(merc&&!i){
          targets=wounds.slice(0,1);apply=a=>heal(a,(a.hp<a.max*.5?32:16)*power);
        }else if(merc){
          const ready=['grenadeCD','dashCD','build'];
          targets=friends.filter(a=>a.cd>0||a.grenadeCD>0||a.dashCD>0||a.kind==='scout'&&a.build>0).slice(0,2);
          apply=a=>{a.cd=0;for(const key of ready)hurry(a,key,2)};
        }else if(!i){
          targets=cluster.slice(0,2);apply=a=>{chill(a,1.5);slow(a,.65)};
        }else{
          targets=foes.filter(a=>a.chill>0).slice(0,2);
          apply=a=>{a.chill=0;const drained=hit(a,13);heal(u,drained*.5);heal(wounds[0],drained*.5)};
        }
        break;
      case 'sniper':
        if(merc&&!i){
          targets=[foes.sort(health)[0]];apply=a=>hit(a,a.hp<a.max*.5?27:14);
        }else if(merc){
          if(friends.length)targets=[foes[foes.length-1]];
          apply=a=>{delay(a,.65);hit(a,21)};
        }else if(!i){
          targets=cluster.slice(0,2);apply=a=>{delay(a,.42);hit(a,10)};
        }else{
          targets=cluster;apply=a=>b.shock(u,a,12,power);
        }
        break;
      case 'flame':
        if(merc&&!i){
          targets=cluster.slice(0,2);apply=a=>{a.sprinting=0;b.ignite(a,u)};
        }else if(merc){
          targets=foes.filter(a=>a.burn>0).slice(0,3);apply=a=>hit(a,19);
        }else if(!i){
          if(cluster.length)targets=[near];
          apply=a=>b.cloud(a,area(u,70),1.6,false,control(u,.45),2*power,true,u);
        }else{
          const burning=friends.filter(a=>a.burn>0).slice(0,3);
          if(burning.length)targets=[near];
          apply=a=>{
            for(const v of burning){v.burn=0;v.fireLock=2;v.fireSource=null}
            hit(a,12+8*burning.length);
          };
        }
        break;
    }
    if(!targets.length)continue;
    cd[i]=interval(u,ability.seconds);b.stats.masteries++;fired++;
    const target=targets[0];
    b.event('mastery',u,{tx:target.x,ty:target.y,msg:ability.name,color:merc?GOLD:roles[k].color,side:team});
    for(const a of targets){
      if(!canUseMastery(u))break;
      if(canUseMastery(a))apply(a);
    }
  }
  return fired;
}

if(typeof module!=='undefined'&&module.exports)module.exports={mechDistribution,mechShares,TAUNT_RADIUS,swordStats,tentacleStats,effect,abilityWeight,fieldSkills,classCards,grenadeStats,deathCloudStats,shotMods,triageRadius,aidReach,dashReach,mercRange,backupPower,medicStrength,rankAmp,rankWeight,stacks,pullRadius,moltTime,boneMax,travelSpeed,mercOptions,phasesThrough,playableKinds,biteInterval,stats,bodyRadius,bodyGap,evolutionStar,evolutionCount,evolutionSchools,schoolOf,schoolLedger,veteranFire,evolvedHealth,trainedHealth,training,evolutionCards,gearPower,TURNING_CLEARANCE,masteries,useMasteries,packWeapons,packAbilities,useGear,Battle,Field,STEP,sectors,makeMap,traits,specialties,bonuses,roles,classGenes,mercBackup,healthFactor,mercHealth,hordeHealth,strength,rankResistance,mitigation,zombieSpeed,SHAMBLE_RATIO,signatures,signatureCooldown,campaignGoals};
