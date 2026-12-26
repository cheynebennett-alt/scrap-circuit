// Four-role melee and tentacle control through the same AI used by live play.
const assert=require('node:assert/strict');
const {Battle,Field,STEP,swordStats,tentacleStats,mercOptions,bodyGap,roles,stats,useMasteries,useGear}=require('./sim.js');
const point=(x,y=168)=>({x,y});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' expected '+b);
function lane(tile='.'){
  const b=new Battle(0,false,{},17,true);
  const wall='#'.repeat(22),row='#....'+tile+'.'.repeat(15)+'#';
  b.f=new Field([wall,row,row,row,row,row,wall]);b.started=true;b.next=Infinity;
  b.units=[];b.refresh();b.combatRoll=()=>.5;
  const at=(kind,x,y=168,turn=false)=>{
    const u=b.spawn(point(x,y),0,0,kind);
    if(turn){
      u.hp=0;b.turn(u);u.protection=0;
      b.packs=[];b.grenades=[];
    }
    u.cd=u.signatureCD=0;b.refresh();b.events=[];return u;
  };
  return {b,at};
}
assert.equal(roles.cqc.form,'Abomination');
assert.ok(mercOptions('cqc').includes('parry'));
{
  const {b,at}=lane(),m=at('cqc',94),z=at('scout',212,168,true);
  b.merc(m);assert.equal(z.hp,z.max);assert.ok(m.x>94&&m.order==='pursue');
  z.x=m.x+38;b.merc(m);assert.ok(z.hp<z.max&&m.cd>0);near(m.cd,stats.cqc[2]);
  assert.equal(b.events.filter(e=>e.key==='slash').length,1);
  assert.ok(!b.events.some(e=>['rifle','sniper','heavy'].includes(e.key)));
  z.protection=1;m.cd=0;const hp=z.hp;b.merc(m);near(z.hp,hp);
  b.promote(m,8);assert.equal(m.upgrades.length,4);
  b.hurtMerc(m,m.max*200);b.turn(m);
  assert.equal(m.team,'zombie');assert.equal(m.kind,'cqc');assert.equal(m.star,8);
  assert.ok(m.protection>0);assert.deepEqual(m.upgrades,[]);
  while(b.offer)b.chooseEvolution(b.offer.ids[0]);
  assert.equal(m.evolvedThrough,4);
}
{
  const {b,at}=lane(),z=at('cqc',128,168,true),m=at('scout',272);
  z.cd=100;z.hp=z.max=10000;
  assert.ok(b.tentacle(z));const stats=tentacleStats(z),n=m.grab.remaining;
  near(m.stun,stats.stun+n*STEP);near(z.classCD,stats.cooldown);
  assert.ok(m.hp<m.max&&m.pullLock>m.stun);
  assert.ok(b.events.some(e=>e.key==='tentacle'&&e.from===z.id&&e.to===m.id));
  const hp=z.hp;
  m.gear=1;m.weapons.laser=1;m.gearCD.laser=0;
  useGear(b,m);near(z.hp,hp);
  for(let i=0;i<n;i++){
    const x=m.x;b.step();assert.ok(m.x<=x);
    assert.ok(m.x-z.x>=bodyGap(m,z)-1e-5&&b.f.clear(m.x,m.y));
  }
  assert.ok(!m.grab&&m.stun>0);assert.ok(m.x-z.x<39);near(z.hp,hp);
  const expected=m.x;
  while(m.stun>STEP+1e-6){b.step();near(m.x,expected);near(z.hp,hp)}
  b.step();near(m.stun,0);assert.ok(z.hp<hp);
  z.classCD=0;m.x=z.x+94;assert.ok(!b.tentacle(z));
  m.pullLock=0;assert.ok(b.tentacle(z));
}
for(const tile of ['#','D']){
  const {b,at}=lane(tile),z=at('cqc',215,168,true),m=at('cqc',302);
  assert.ok(!b.tentacle(z));assert.ok(!m.grab&&!z.classCD);
  m.x=294;z.x=237;b.merc(m);near(z.hp,z.max);
}
{
  const {b,at}=lane(),z=at('cqc',130,168,true),m=at('medic',263);
  for(const key of ['entry','protection','incubate','boss']){
    m[key]=1;assert.ok(!b.tentacle(z));m[key]=0;
  }
  z.protection=1;assert.ok(!b.tentacle(z));z.protection=0;
  const blocker=at('scout',185,168,true);blocker.cd=100;
  assert.ok(b.tentacle(z));
  while(m.grab)b.reel(m);
  near(m.x-blocker.x,bodyGap(blocker,m));
  assert.ok(!b.tentacle(z));
  b.hurtMerc(m,10000);b.turn(m);assert.ok(!m.stun&&!m.grab);
}
{
  const {b,at}=lane(),z=at('cqc',130,168,true);
  const base=tentacleStats(z);
  z.evolutions.strangle=1;const extra=tentacleStats(z);
  near(extra.stun,base.stun);near(extra.range,base.range);near(extra.tether,18);
  z.star=7;const stronger=tentacleStats(z);
  for(const k of ['range','damage','stun'])near(stronger[k],extra[k]*1.7);
  near(stronger.cooldown,base.cooldown/1.7);
}
for(const key of mercOptions('cqc')){
  const {b,at}=lane(),m=at('cqc',130),z=at('scout',160,168,true),other=at('scout',195,168,true);
  b.specRoll=()=>(mercOptions('cqc').indexOf(key)+.25)/mercOptions('cqc').length;
  b.promote(m,1);assert.equal(m.skills[key],1);b.events=[];
  if(key==='parry'){
    b.zombie(z);assert.ok(m.guardCD>0&&b.stats.blocks===1);continue;
  }
  if(key==='lunge'){
    z.x=205;const before=m.x;b.merc(m);assert.ok(m.x-before>stats.cqc[3]*STEP);continue;
  }
  if(key==='arcblade')other.x=178;
  const raw=swordStats(m).damage;
  b.merc(m);assert.ok(z.hp<z.max);
  if(key==='bladeguard'){
    const ally=at('medic',130,210);b.fieldPerk(m);
    assert.ok(m.fieldCD>0&&ally.interceptUntil>b.time);
  }
  if(key==='edge')assert.ok(raw>stats.cqc[1]*1.1);
  if(key==='flurry')assert.equal(b.stats.slashes,2);
  if(key==='arcblade'||key==='skewer')assert.ok(other.hp<other.max);
}
for(const zombie of [false,true]){
  const {b,at}=lane(),u=at('cqc',130,168,zombie),m=at('scout',161,168,!zombie),n=at('scout',130,200,!zombie),ally=at('scout',100,168,zombie);
  u.star=8;u.hp=1000;u.max=1200;ally.hp=21;m.stun=1;
  m.hp=m.max=n.hp=n.max=1000;
  assert.ok(b.signature(u,m));assert.ok(n.hp<n.max);
  assert.equal(useMasteries(b,u),2);assert.ok(m.hp<m.max);
  assert.equal(useMasteries(b,u),0);
}
console.log('PASS: CQC melee and seven sword perks, conversion, tentacle pull, stun, collision, cover, star growth, signatures and four masteries.');
