// Run with node game/merc-test.cjs. Isolate ability timing from AI movement.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,roles}=require('./sim.js');

function scenario(rank,positions,kind,choice=0){
  const b=new Battle();
  b.specRoll=()=>choice;
  b.combatRoll=()=>.5;
  b.evolution=()=>0; // Brutes with Carapace, without retaliation.
  b.classRoll=()=>0;
  b.f=new Field([
    '############',
    '#..........#',
    '#..........#',
    '#....#.....#',
    '#..........#',
    '#..........#',
    '#..........#',
    '############'
  ]);
  const [m,...z]=b.units.slice(0,positions.length+1);
  b.units=[m,...z];b.started=true;
  Object.assign(m,{x:84,y:264,kind,star:0,hp:100,max:100,build:0,grenadeCD:0,cd:0});
  if(rank)b.promote(m,rank);
  z.forEach((u,i)=>{
    const [x,y]=positions[i];
    assert.ok(b.f.clear(x,y));
    Object.assign(u,{x,y,star:0,kind:'heavy'});
    b.hurtMerc(u,2*u.hp);b.turn(u);u.protection=0; // Mature target for weapon tests.
  });
  b.refresh();
  b.packs=[];b.events=[];
  return {b,m,z};
}
function hazards(b,frames){
  for(let i=0;i<frames;i++){
    b.time=++b.tick*STEP;
    b.hazards();
  }
}

// A Heavy recovers a pack during trap cooldown. The next snare arms and fires once.
{
  const {b,m,z:[u]}=scenario(0,[[155,264]],'heavy',.99);
  m.build=.1;
  b.packs.push({x:m.x,y:m.y,rank:1,ready:0,life:15});
  b.merc(m);
  assert.equal(b.traps.length,0);
  assert.equal(m.star,1);
  assert.equal(m.skills.wire,1);
  m.build=0;
  b.merc(m);
  assert.equal(b.traps.length,1);
  const trap=b.traps[0];
  assert.ok(trap.arm>0 && m.build>0);
  Object.assign(u,{x:trap.x,y:trap.y,cd:10});
  const before=u.hp;
  b.zombie(u);
  assert.equal(u.hp,before);
  trap.arm=0;
  b.zombie(u);
  assert.ok(u.hp<before && u.slow>0);
  const after=u.hp;
  b.zombie(u);
  assert.ok(u.hp>=after,'A spent trap cannot hit again');
  b.merc(m);
  assert.equal(b.traps.filter(t=>t.life>0).length,0,'Trap cooldown prevents a second snare');
}
{
  const {b,m}=scenario(0,[[155,264]],'heavy');
  b.merc(m);
  assert.equal(b.traps.length,1,'Unranked heavies retain traps');
}

// The grenade is aimed at a group. It should never follow a fleeing target.
const cluster=[[225,248],[225,280]];
for(const positions of [[cluster[0]],[[215,220],[215,309]]]){
  const {b,m}=scenario(2,positions,'grenadier');
  b.merc(m);
  assert.equal(b.grenades.length,0,'A Grenadier needs clustered zombies');
}
// Stars must not unlock another class's weapons or support powers.
for(const kind of Object.keys(roles)){
  const {b,m}=scenario(12,[[155,264],...cluster],kind);
  const ally=b.spawn({x:120,y:264},0);
  ally.hp=20;b.refresh();
  b.merc(m);
  assert.equal(b.traps.length>0,kind==='heavy',kind+' trap access');
  assert.equal(b.events.some(e=>e.key==='flame'),kind==='flame',kind+' flame access');
  assert.equal(ally.hp>20,kind==='medic',kind+' treatment access');
  const ranged=scenario(12,cluster,kind);
  assert.equal(ranged.b.throwGrenade(ranged.m),kind==='grenadier',kind+' grenade access');
}
{
  const {b,m,z:[a,c,d]}=scenario(2,[...cluster,[461,264]],'grenadier');
  b.merc(m);
  assert.equal(b.grenades.length,1);
  const g=b.grenades[0];
  assert.equal(g.life,4.2);
  assert.ok(g.radius>0 && m.grenadeCD>0);
  b.merc(m);
  assert.equal(b.grenades.length,1,'Throw cooldown');
  const hp=[a.hp,c.hp,d.hp];
  hazards(b,Math.round(4.2/STEP)-1);
  assert.deepEqual([a.hp,c.hp,d.hp],hp,'No blast damage during fuse');
  hazards(b,1);
  assert.equal(b.grenades.length,0);
  assert.ok(a.hp<hp[0] && c.hp<hp[1]);
  assert.equal(d.hp,hp[2]);
  assert.equal(b.events.filter(e=>e.key==='blast').length,1);
}
{
  const {b,m,z:[a,c]}=scenario(2,cluster,'grenadier');
  b.merc(m);
  const g=b.grenades[0];
  // A corner shields the second zombie even within the blast radius.
  Object.assign(g,{x:229,y:161});
  Object.assign(a,{x:229,y:161});
  Object.assign(c,{x:257,y:133});
  assert.ok(!b.f.visible(g,c) && Math.hypot(g.x-c.x,g.y-c.y)<g.radius);
  const before=[a.hp,c.hp];
  hazards(b,Math.round(4.2/STEP));
  assert.ok(a.hp<before[0]);
  assert.equal(c.hp,before[1]);
}
{
  const {b,m,z:[a,c]}=scenario(2,cluster,'grenadier');
  b.merc(m);
  const hp=[a.hp,c.hp];
  a.x+=170;
  b.hurtMerc(m,2*m.hp);
  hazards(b,Math.round(4.2/STEP));
  assert.equal(a.hp,hp[0],'A zombie that leaves the warning ring escapes damage');
  assert.ok(c.hp<hp[1],'A thrown grenade still explodes after its owner falls');
}
{
  const {b,m,z:[a,c]}=scenario(2,cluster,'grenadier');
  b.merc(m);
  const g=b.grenades[0],mark={x:g.x+165,y:g.y};
  // A defender steps within bite range during the fuse. A safe rally must take priority.
  Object.assign(a,{x:g.x,y:g.y,cd:0});
  Object.assign(c,{x:g.x,y:g.y+65});
  Object.assign(m,{x:a.x-21,y:a.y,cd:10,build:10});
  assert.ok(a.biteRange>21 && b.f.visible(a,m));
  const before=[a.hp,m.hp];
  assert.ok(b.ability('rally',mark));
  b.step();
  assert.ok(a.x>g.x && a.vx>0,'Rally moves a zombie out of danger even in melee');
  assert.equal(m.hp,before[1],'The zombie should abandon its bite to dodge');
  for(let i=1;i<Math.round(4.2/STEP);i++)b.step();
  assert.equal(b.grenades.length,0);
  assert.ok(Math.hypot(a.x-g.x,a.y-g.y)>g.radius);
  assert.equal(a.hp,before[0],'Timely rally avoids the blast');
}

// Officers lead calls and the projected wave size matches actual reinforcements.
for(const [rank,bonus] of [[2,0],[3,2],[4,3],[10000,6]]){
  const b=new Battle(),officer=b.mercs[0],initial=b.units.length;
  b.specRoll=()=>.99;
  b.promote(officer,rank);
  b.promote(b.mercs.find(m=>m.kind==='heavy'),rank+1);
  assert.equal(officer.skills.command,rank);
  b.time=b.next;
  b.reinforcements();
  if(bonus)assert.equal(b.call.caller,officer);
  assert.equal(b.call.bonus,bonus);
  assert.equal(b.call.amount,6+bonus);
  b.time=b.call.arrival;
  b.reinforcements();
  assert.equal(b.units.length-initial,6+bonus);
  assert.equal(b.wave,1);
}
{
  const b=new Battle();
  b.specRoll=()=>0;
  for(const kind of Object.keys(roles))b.promote(b.mercs.find(m=>m.kind===kind&&!m.star),9);
  b.time=b.next;b.reinforcements();
  assert.equal(b.call.bonus,0,'A high rank without Command must not enlarge a wave');
}
{
  const b=new Battle(),officer=b.mercs[0];
  b.specRoll=()=>.99;
  b.promote(officer,4);
  b.time=b.next;b.reinforcements();
  const arrival=b.call.arrival;
  b.hurtMerc(officer,officer.hp-1);
  b.reinforcements();
  assert.equal(b.call.caller,officer);
  b.hurtMerc(officer,2*officer.hp);
  b.time=arrival;b.reinforcements();
  assert.equal(b.call,null);
  assert.equal(b.jams,1);
  assert.equal(b.wave,0,'Interrupting an officer cancels the entire wave');
}

// Only Flamers ignite their targets, including at zero stars.
for(const [rank,kind,range,flame] of [[3,'rifle',85,false],[4,'rifle',85,false],[4,'rifle',170,false],[0,'flame',85,true]]){
  const {b,m,z:[u]}=scenario(rank,[[84+range,264]],kind);
  b.merc(m);
  assert.ok(u.hp<u.max);
  assert.equal(u.burn>0,flame);
  assert.equal(b.events.some(e=>e.key==='flame'),flame);
}
{
  const {b,m,z:[a,c,d]}=scenario(4,[[229,161],[229,203],[257,133]],'flame');
  assert.ok(b.f.visible(a,c) && !b.f.visible(a,d));
  b.ignite(a,m);
  assert.ok(a.burn>0 && !(c.burn>0),'No instant chain reaction');
  hazards(b,Math.round(1/STEP));
  assert.ok(a.hp<a.max && c.burn>0,'Fire inflicts damage and spreads on contact');
  assert.ok(!(d.burn>0),'Cover stops fire');
  hazards(b,Math.round(8/STEP));
  assert.ok(!a.dead && !c.dead && !(a.burn>0) && !(c.burn>0),'Adjacent zombies cannot reignite one another forever');
  assert.equal(d.hp,d.max);
}
{
  const {b,m,z:[a,c]}=scenario(0,[[185,264],[308,264]],'flame');
  assert.equal(m.kills,0);a.hp=1;
  b.ignite(a,m);
  hazards(b,Math.round(3/STEP));
  assert.ok(a.dead && c.hp===c.max);
  assert.equal(m.kills,1,'A burn kill belongs to the attacker');
  assert.equal(m.star,1);
}
{
  const {b,m,z:[a,c,d,e]}=scenario(0,[[185,264],[225,264],[265,264],[305,264]],'flame');
  b.ignite(a,m);
  hazards(b,Math.round(.5/STEP));
  assert.ok(c.burn>0 && !d.burn,'A single pulse travels only one hop');
  hazards(b,Math.round(.5/STEP));
  assert.ok(d.burn>0 && !e.burn);
  hazards(b,Math.round(4/STEP));
  assert.equal(b.stats.spreads,2,'A third hop cannot start a perpetual fire');
  assert.equal(e.hp,e.max);
}
// Compare equal ranks, matched opponents and identical shot rolls. Only the
// specialty changes. These checks catch upgrades that roll but do nothing.
function trained(key,positions){
  const kind=Object.keys(roles).find(k=>roles[k].specs.includes(key));
  const match=scenario(2,positions,kind,roles[kind].specs[0]===key?0:.99);
  assert.equal(match.m.skills[key],2);
  return match;
}
{
  const salvage=key=>{
    const {b,m}=trained(key,[[402,264]]);
    m.loot={x:184,y:264,rank:1,ready:0,life:20};b.packs.push(m.loot);
    b.merc(m);
    assert.equal(m.order,'salvage');
    return m.x-84;
  };
  assert.ok(salvage('command')>salvage('ricochet'),'Command speeds up salvage');
}
{
  const ambush=key=>{
    const {b,m,z:[u]}=trained(key,[[155,264]]);
    m.cd=1;b.merc(m);
    const t=b.traps[0];
    t.arm=0;Object.assign(u,{x:t.x,y:t.y,cd:1});
    b.zombie(u);
    return {damage:u.max-u.hp,delay:m.build};
  };
  const wire=ambush('wire'),base=ambush('shield');
  assert.ok(wire.damage>base.damage && wire.delay<base.delay,'Razor wire boosts snares and shortens cooldown');
}
{
  const retreat=key=>{
    const {b,m}=trained(key,[[155,264]]);
    m.dashCD=2;
    b.merc(m);
    assert.equal(m.order,'retreat');
    return Math.hypot(m.x-84,m.y-264);
  };
  assert.ok(retreat('reflex')>retreat('dash'),'Quickstep speeds up ordinary retreat');
}
{
  const toss=key=>{
    const {b,m,z:[u]}=trained(key,cluster);
    assert.ok(b.throwGrenade(m));
    const {radius}=b.grenades[0];
    hazards(b,Math.round(4.2/STEP));
    return {damage:u.max-u.hp,radius,delay:m.grenadeCD};
  };
  const power=toss('shrapnel'),area=toss('fuse');
  assert.ok(power.damage>area.damage,'Shrapnel improves direct blast damage');
  assert.ok(area.delay<power.delay && area.radius>power.radius,'Bandolier improves blast radius and reload');
}
{
  const treatment=(key,distance)=>{
    const {b,m}=trained(key,[[400,264]]);
    const ally=b.spawn({x:m.x+distance,y:m.y},0);
    ally.hp=10;b.refresh();b.merc(m);
    return {heal:ally.hp-10,delay:m.medicCD};
  };
  const kit=treatment('medic',50),stim=treatment('stimulant',50);
  assert.ok(kit.heal>stim.heal && stim.heal>0,'Trauma kit improves treatment');
  assert.ok(stim.delay<kit.delay,'Stimulant speeds up treatment');
  assert.ok(treatment('stimulant',155).heal>0 && treatment('medic',155).heal===0,'Stimulant extends treatment range');
}
{
  const shoot=(key,x)=>{
    const {b,m,z:[a,c,d]}=trained(key,[[x,264],[x+48,264],[x+4,218]]);
    m.signatureCD=1; // Isolate Piercing round from the independent Crossfire shot.
    b.merc(m);
    assert.equal(d.hp,d.max,'Piercing shots must stay in line with the target');
    return {first:a.max-a.hp,behind:c.max-c.hp};
  };
  const focus=shoot('focus',286),pierce=shoot('pierce',286);
  assert.ok(focus.first>pierce.first && pierce.first>0,'Deadeye improves long-range damage');
  assert.equal(shoot('focus',195).first,shoot('pierce',195).first,'Deadeye needs distance');
  assert.ok(pierce.behind>0 && !focus.behind,'Piercing rounds hit the second target in line');
}
{
  const burn=key=>{
    const {b,m,z:[u]}=trained(key,[[185,264]]);
    b.merc(m);
    assert.ok(u.burn>0);
    const hp=u.hp;
    hazards(b,Math.round(.5/STEP));
    return hp-u.hp;
  };
  assert.ok(burn('napalm')>burn('bellows'),'Napalm strengthens burn pulses');
  const reach=key=>{
    const {b,m,z:[u]}=trained(key,[[300,264]]);
    while(u.x>184 && !u.burn){u.x-=2;b.merc(m)}
    assert.ok(u.burn>0);
    return u.x-m.x;
  };
  assert.ok(reach('bellows')>reach('napalm'),'Bellows extends flame range');
}
console.log('PASS: 14 class specialties, traps, cluster grenades, officer calls, cover, flamethrowers and finite fire spread.');
