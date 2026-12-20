// Run with node game/merc-test.cjs. Isolate ability timing from AI movement.
const assert=require('node:assert/strict');
const {Battle,Field,STEP}=require('./sim.js');

function scenario(rank,positions,kind='rifle'){
  const b=new Battle();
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
    b.hurtMerc(u,u.hp);b.turn(u);u.protection=0; // Mature target for weapon tests.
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

// A scavenged pack unlocks a snare on the next retreat. It arms before firing once.
{
  const {b,m,z:[u]}=scenario(0,[[155,264]]);
  b.packs.push({x:m.x,y:m.y,rank:1,ready:0,life:15});
  b.merc(m);
  assert.equal(b.traps.length,0);
  assert.equal(m.star,1);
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
for(const [rank,positions] of [[1,cluster],[2,[cluster[0]]],[2,[[215,220],[215,309]]]]){
  const {b,m}=scenario(rank,positions);
  b.merc(m);
  assert.equal(b.grenades.length,0,'Throw requires rank two and clustered zombies');
}
{
  const {b,m,z:[a,c,d]}=scenario(2,[...cluster,[461,264]]);
  b.merc(m);
  assert.equal(b.grenades.length,1);
  const g=b.grenades[0];
  assert.equal(g.life,1.8);
  assert.ok(g.radius>0 && m.grenadeCD>0);
  b.merc(m);
  assert.equal(b.grenades.length,1,'Throw cooldown');
  const hp=[a.hp,c.hp,d.hp];
  hazards(b,Math.round(1.8/STEP)-1);
  assert.deepEqual([a.hp,c.hp,d.hp],hp,'No blast damage during fuse');
  hazards(b,1);
  assert.equal(b.grenades.length,0);
  assert.ok(a.hp<hp[0] && c.hp<hp[1]);
  assert.equal(d.hp,hp[2]);
  assert.equal(b.events.filter(e=>e.key==='blast').length,1);
}
{
  const {b,m,z:[a,c]}=scenario(2,cluster);
  b.merc(m);
  const g=b.grenades[0];
  // A corner shields the second zombie even within the blast radius.
  Object.assign(g,{x:229,y:161});
  Object.assign(a,{x:229,y:161});
  Object.assign(c,{x:257,y:133});
  assert.ok(!b.f.visible(g,c) && Math.hypot(g.x-c.x,g.y-c.y)<g.radius);
  const before=[a.hp,c.hp];
  hazards(b,Math.round(1.8/STEP));
  assert.ok(a.hp<before[0]);
  assert.equal(c.hp,before[1]);
}
{
  const {b,m,z:[a,c]}=scenario(2,cluster);
  b.merc(m);
  const hp=[a.hp,c.hp];
  a.x+=170;
  b.hurtMerc(m,m.hp);
  hazards(b,Math.round(1.8/STEP));
  assert.equal(a.hp,hp[0],'A zombie that leaves the warning ring escapes damage');
  assert.ok(c.hp<hp[1],'A thrown grenade still explodes after its owner falls');
}
{
  const {b,m,z:[a,c]}=scenario(2,cluster);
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
  for(let i=1;i<Math.round(1.8/STEP);i++)b.step();
  assert.equal(b.grenades.length,0);
  assert.ok(Math.hypot(a.x-g.x,a.y-g.y)>g.radius);
  assert.equal(a.hp,before[0],'Timely rally avoids the blast');
}

// Officers lead calls and the projected wave size matches actual reinforcements.
for(const [rank,bonus] of [[2,0],[3,2],[4,3],[10000,6]]){
  const b=new Battle(), officer=b.mercs[2],initial=b.units.length;
  b.promote(officer,rank);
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
  const b=new Battle(),officer=b.mercs[0];
  b.promote(officer,4);
  b.time=b.next;b.reinforcements();
  const arrival=b.call.arrival;
  b.hurtMerc(officer,officer.hp-1);
  b.reinforcements();
  assert.equal(b.call.caller,officer);
  b.hurtMerc(officer,1);
  b.time=arrival;b.reinforcements();
  assert.equal(b.call,null);
  assert.equal(b.jams,1);
  assert.equal(b.wave,0,'Interrupting an officer cancels the entire wave');
}

// A promoted rifleman switches weapons only at close range. Specialists start with fire.
for(const [rank,kind,range,flame] of [[3,'rifle',85,false],[4,'rifle',85,true],[4,'rifle',170,false],[0,'flame',85,true]]){
  const {b,m,z:[u]}=scenario(rank,[[84+range,264]],kind);
  b.merc(m);
  assert.ok(u.hp<u.max);
  assert.equal(u.burn>0,flame);
  assert.equal(b.events.some(e=>e.key==='flame'),flame);
}
{
  const {b,m,z:[a,c,d]}=scenario(4,[[229,161],[229,203],[257,133]]);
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
  m.kills=1;a.hp=1;
  b.ignite(a,m);
  hazards(b,Math.round(3/STEP));
  assert.ok(a.dead && c.hp===c.max);
  assert.equal(m.kills,2,'A burn kill belongs to the attacker');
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
console.log('PASS: merc promotions, traps, cluster grenades, officer calls, cover, flamethrowers and finite fire spread.');
