// Simulation coordinates are independent of screen size and screen refresh.
const CELL=48, STEP=1/30, GREEN='#c7ff3a', GOLD='#ffb952', ICE='#68eafb';
const SPAWN_PROTECTION=3;
// Protected fighters can move and collect loot. Keep them in the live roster,
// but out of targeting, area effects, and all attack/retaliation paths.
const shielded=u=>u.protection>0;
const sectors=[
  ['Intake', 'Intake Depot', 'Turn the garrison before backup arrives.',0,16,21],
  ['Foundry', 'Iron Foundry', 'Break through the blast doors. Watch for heavies.',1,19,20],
  ['Relay', 'Signal Vault', 'Snipers cover the long corridors.',2,21,19],
  ['Cooling', 'Cooling Plant', 'Flame units control the choke points.',0,23,18],
  ['Furnace', 'Furnace Nine', 'Veterans start with upgraded weapons.',1,26,17],
  ['Citadel', 'The Citadel', 'The final garrison has an elite guard.',2,29,16],
  ['Endless','Lockdown', 'Keep the horde alive through endless waves.',2,19,18]
];
const stats = {
  // fire distance, damage, firing interval, mercenary speed, infected speed + health
  rifle: [218,10,.76,42,77,82], heavy:[204,14,.70,34,60,160],
  sniper:[354,29,2.15,47,89,62], flame:[125,12,.54,40,72,84],
  scout:[175,7,.58,58,115,61], grenadier:[190,9,.81,40,86,66], medic:[170,8,.85,44,73,78]
};
// Combat rank stays an integer. Apply diminishing returns to bonuses, never to the rank.
const veteran = n => n<=5?n:5+2*Math.log1p((n-5)/2);
const mercBaseHP={rifle:100,heavy:160,sniper:90,flame:125,scout:85,grenadier:100,medic:95};
const mercHealth=(kind,star)=>mercBaseHP[kind]+Math.round(15*veteran(star));
const mercBackup=star=>star<3?0:Math.min(6,star-1);
const mercPerks=['','SNARE','GRENADE','OFFICER','FLAMER'];
const specialties={
  medic:['First aid','#69efbf','Patches up a wounded ally in sight every 7s during combat.'],
  shield:['Bulwark','#72cfff','A shield halves one bite, then recharges for 6s.'],
  ricochet:['Ricochet','#ffd061','A bullet bounces to a second nearby zombie every 3s.'],
  dash:['Smoke dash','#efa0ff','Bursts away from a close attacker every 6s. Ice blocks the dash.']
};
const specKeys=Object.keys(specialties);
const specTimers=['medicCD','guardCD','ricochetCD','dashCD','chill'];
const traitTimers=['classCD','sprinting','arcCD','springCD','cinderCD','scrapCD','howlCD','frostCD','frenzy'];
const bitePower={rifle:40,heavy:55,sniper:34,flame:39,scout:32,grenadier:29,medic:28};
// Every merc keeps a stable class through incubation. Role genes have their own
// random stream so extra rolls cannot change universal mutations or the map.
const roles={
  rifle:{merc:'Rifleman',form:'Walker',color:'#cbfa68',genes:['maul','feast'],
    weapon:'Patrols with a mid-range rifle.',
    power:'Bites deal 6 extra damage with another zombie nearby and in sight.'},
  heavy:{merc:'Heavy',form:'Brute',color:'#ffac59',genes:['quake','plate'],
    weapon:'Armoured gunner. Places traps even without stars.',
    power:'Breaks doors in one blow. Every 3s a bite also hits surrounding mercs for 18 damage.'},
  scout:{merc:'Scout',form:'Runner',color:'#74edff',genes:['ambush','wind'],
    weapon:'Fast skirmisher with a short-range carbine.',
    power:'Sprints at exposed prey every 4s. Snares stop the burst.'},
  grenadier:{merc:'Grenadier',form:'Plague Bomber',color:'#def54b',genes:['volatile','fallout'],
    weapon:'Throws grenades into groups from the start.',
    power:'Explodes once on death for 52 damage and leaves gas for 2s. Cover blocks both.'},
  medic:{merc:'Medic',form:'Witch',color:'#dd95ff',genes:['curse','wither'],
    weapon:'Restores 30 HP to a nearby wounded ally every 5s in combat.',
    power:'A violet aura cuts enemy gun and flame damage by 30%. Cover blocks it. Only the strongest aura applies.'},
  sniper:{merc:'Sniper',form:'Stalker',color:'#91bfff',genes:['barbs','finish'],
    weapon:'Picks off distant targets with a slow, powerful rifle.',
    power:'Long claws reach farther than bites and slow a merc every 3s.'},
  flame:{merc:'Flamer',form:'Carrier',color:'#ff8865',genes:['seep','choke'],
    weapon:'Ignites groups at close range. Fire jumps between zombies.',
    power:'Vents infectious gas on a bite every 5s and leaves a larger cloud on death.'}
};
const classGenes={
  maul:['Pack maul',roles.rifle.color,'Increases the damage of bites made alongside allies.'],
  feast:['Feast',roles.rifle.color,'A finishing bite heals the Walker and nearby zombies.'],
  quake:['Aftershock',roles.heavy.color,'Slams reach farther and slow everyone they hit.'],
  plate:['Bone plates',roles.heavy.color,'Reduces all damage taken by the Brute.'],
  ambush:['Ambush',roles.scout.color,'The first bite during a sprint inflicts extra damage.'],
  wind:['Tailwind',roles.scout.color,'Shortens the wait between sprints and extends each burst.'],
  volatile:['Volatile core',roles.grenadier.color,'Increases blast damage and the explosion radius.'],
  fallout:['Fallout',roles.grenadier.color,'Leaves a wider, longer-lasting gas cloud after detonation.'],
  curse:['Deep curse',roles.medic.color,'Extends the aura and further weakens enemy shots.'],
  wither:['Wither',roles.medic.color,'Mercs in the aura also move more slowly.'],
  barbs:['Barbed claws',roles.sniper.color,'Extends claw reach and makes the slow last longer.'],
  finish:['Executioner',roles.sniper.color,'Claws do more damage to mercs at half health or below.'],
  seep:['Seepage',roles.flame.color,'Vents gas more frequently and in a wider area.'],
  choke:['Choking mist',roles.flame.color,'Carrier gas also slows exposed mercs.']
};
const genePower=(n,max)=>n?max*n/(n+2):0;
function evolveClass(u,rolls,random){
  const pair=roles[u.kind].genes;
  for(let i=0;i<rolls;i++){
    const key=pair[random()<.5?0:1];
    u.genes[key]=(u.genes[key]||0)+1;u.lastGene=key;
  }
  // Called immediately after evolveUnit, which resets the base modifiers.
  const g=u.genes;
  if(u.kind==='heavy')u.damageFactor*=1-genePower(g.plate,.48);
  if(u.kind==='sniper')u.biteRange+=22+genePower(g.barbs,36);
  if(u.kind==='medic')u.aura=132+genePower(g.curse,78);
}

const gasInterval=6,gasDamage=5,openingDuration=4; // five 5 HP ticks per second at 30 Hz
const traits = {
  shell:   ['Carapace','#63eaff','Reduces incoming damage.'],
  swift:   ['Adrenaline','#ffe94b','Moves faster while hunting and rallying.'],
  reach:   ['Talons','#ff923f','Bites from farther away with a clear line of sight.'],
  siphon:  ['Siphon','#ff65aa','Recovers health with each bite.'],
  regen:   ['Regrowth','#60ffbb','Heals continuously during combat.'],
  rupture: ['Rupture','#c68cff','Releases gas on death. Expands a carrier’s cloud.'],
  arc:     ['Volt','#78afff','Bites arc to two more mercs. Striking a chilled target shatters ice for extra damage.'],
  spring:  ['Pounce','#b5ff5d','Leaps across open floor to close the gap on a merc.'],
  cinder:  ['Cinder','#ff733e','Turns incoming fire into a blast that scorches nearby mercs.'],
  scrap:   ['Saboteur','#ff77dc','Returns a grenade or rewires a trap to hit mercs instead. Watch for pink.'],
  howl:    ['Howl','#ba92ff','A bite frees nearby zombies from snares and speeds them up.'],
  frost:   ['Frostbite','#81fff7','Chills a merc on contact. Extinguishes nearby zombies in a burst of scalding steam.']
};
const traitKeys=Object.keys(traits);
const bonuses=['mist','leech','rush','overcharge','rescue','winter'];
// Smaller cooldown reductions on repeated rolls keep high ranks playable.
const recharge=(seconds,n)=>seconds*(.55+1.35/(n+2));
function evolveUnit(u,rolls,random){
  for(let i=0;i<rolls;i++){
    const trait=traitKeys[Math.floor(random()*traitKeys.length)];
    u.traits[trait]=(u.traits[trait]||0)+1;u.lastTrait=trait;
  }
  const {shell=0,swift=0,reach=0,siphon=0,regen=0,rupture=0}=u.traits;
  u.damageFactor=1/(1+.19*Math.sqrt(shell));
  u.stride=1+.54*swift/(swift+2);
  u.biteRange=34+36*reach/(reach+2);
  u.lifeSteal=18*Math.sqrt(siphon);
  u.healing=2.8*Math.sqrt(regen);
  u.deathGas=(u.kind==='flame'?66:0)+(rupture? (u.kind==='flame'?0:32)+64*rupture/(rupture+3):0);
  // The sprite must still fit a corridor, even for a very high veteran rank.
  u.scale=1+.52*u.star/(u.star+4);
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
class Battle {
  constructor(stage=0,wide=false,lv={},seed=1001){
    this.stage=stage;this.endless=stage===6;this.info=sectors[stage];this.lvl=this.endless?2:stage;
    this.r=rng(seed);this.seed=seed;
    // Separate streams keep mutation rolls independent of map layout and radio calls.
    this.evolution=rng(seed^0x72a3fd11);
    this.classRoll=rng(seed^0x7ac62435);this.classRoll();
    this.hordeRoll=rng(seed^0x5ed12481);
    this.specRoll=rng(seed^0x2e7ace49);this.specRoll();
    this.evolution();this.hordeRoll();this.hordeRoll();
    this.peakRank=0;
    this.f=new Field(makeMap(stage,wide,seed));this.tier=Object.assign({shell:0,pace:0,cloud:0,pulse:0},lv);
    this.time=0;this.tick=0;this.started=false;this.done='';this.score=0;this.wave=0;this.next=this.info[5];this.call=null;
    this.uid=0;this.units=[];this.gas=[];this.packs=[];this.pools=[];this.traps=[];this.events=[];
    this.grenades=[];this.stats={plagues:0,smashes:0,sprints:0,rends:0,weakShots:0,grenades:0,traps:0,spreads:0,ignited:0,backup:0,
      arcs:0,pounces:0,cinders:0,hacks:0,howls:0,frosts:0,shatters:0,steam:0,heals:0,blocks:0,ricochets:0,dashes:0};
    this.converted=0;this.bitten=0;this.recovered=0;this.absorbed=0;this.dead=0;this.breaches=0;
    this.mutation=null;this.jams=0;this.surge=0;this.mark=null;this.stance='hunt';this.cool={rally:0,surge:0,bloom:12};this.startRadius=109+this.tier.cloud*8;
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
  spawn(p,n,wave=0){
    let lv=this.lvl+Math.floor(wave/2),r=this.r();
    // Every garrison contains all seven classes. Rotate the incoming roster
    // so a small wave is different each time, without tying roles to a door.
    const initial={0:'rifle',1:'scout',2:'heavy',4:'medic',7:'grenadier',10:'sniper',13:'flame'};
    const squad=['rifle','scout','heavy','medic','rifle','grenadier','sniper','rifle','flame'];
    const extra=r<.1?'scout':r<.16?'medic':r<.22?'grenadier':r<.28?'sniper':r<.32?'flame':r<.4?'heavy':'rifle';
    const kind=wave?squad[(n+wave*2+(this.seed>>>0))%squad.length]:initial[n]||
      (n===3||n===6||n===8?'rifle':n%7===2&&lv>0?'heavy':n%9===7&&lv>2?'flame':extra);
    // Introduce stronger defenders gradually. Most starting units still have no rank.
    const leader=wave===0&&n===6?[1,2,2,3,3,4,3][this.stage]:0;
    const star=Math.max(leader,(lv>=4&&n%3===0?1:0)+Math.floor(wave/3));
    const max=mercHealth(kind,star);
    let u={...pos(p),team:'merc',kind,id:++this.uid,hp:max,max,angle:this.r()*Math.PI*2,scale:1,star,incubate:0,exposed:false,protection:wave?SPAWN_PROTECTION:0,
      flash:0,firing:0,cd:.1+this.r()*.68,vx:0,vy:0,kills:0,gear:0,moving:false,build:3+this.r()*5,slow:0,order:'guard',advance:wave?7:0,
      weak:0,wither:0,grenadeCD:0,burn:0,fireLock:0,specs:[],medicCD:0,guardCD:0,ricochetCD:0,dashCD:0,chill:0};
    this.rankSpecialties(u);
    if(wave&&(star||kind==='heavy'))u.build*=.2;
    this.units.push(u);return u;
  }
  refresh(){
    this.mercs=this.units.filter(u=>u.team==='merc'&&!u.incubate&&!u.dead);
    this.zeds=this.units.filter(u=>u.team==='zombie'&&!u.dead);
    this.turning=this.units.filter(u=>u.incubate>0);
  }
  event(key,p,details={}){
    if(this.events.length<180)this.events.push({key,x:p.x,y:p.y,...details});
  }
  nearest(p,list,filter=null){
    let hit=null,d=1e6;
    for(let q of list){
      if(p===q||q.dead||q.used||q.incubate||q.entry||shielded(q))continue;
      let v=dist(p,q);if(v<d&&(!filter||filter(q,v))){hit=q;d=v}
    }
    return {hit,d};
  }
  covers(p,r){return this.mercs.filter(u=>!u.incubate&&!u.entry&&!shielded(u)&&dist(p,u)<=r&&this.f.visible(p,u))}
  valid(p){return p&&p.x>0&&p.y>0&&p.x<this.f.W&&p.y<this.f.H&&this.f.clear(p.x,p.y,2)}
  rankSpecialties(u){
    const slots=Number(u.star>=1)+Number(u.star>=4);
    while(u.specs.length<slots){
      const pool=specKeys.filter(key=>!u.specs.includes(key)&&(key!=='medic'||u.kind!=='medic'));
      u.specs.push(pool[Math.floor(this.specRoll()*pool.length)]);
    }
  }
  promote(u,stars){
    if(u.team!=='merc'||u.incubate||u.dead||stars<=0)return;
    const before=mercHealth(u.kind,u.star);
    u.star+=stars;
    const extra=mercHealth(u.kind,u.star)-before;
    u.max+=extra;u.hp+=extra;
    const oldSlots=u.specs.length;
    this.rankSpecialties(u);
    if(u.star-stars<4){
      const perk=mercPerks[Math.min(4,u.star)];
      const gained=u.specs.length>oldSlots&&specialties[u.specs[u.specs.length-1]];
      this.event('promote',u,{msg:u.star+'★ '+(gained?gained[0].toUpperCase():perk),color:gained?gained[1]:GOLD});
    }
  }
  hurtMerc(u,damage){
    if(u.team!=='merc'||u.dead||u.incubate>0||shielded(u)||u.hp<=0||!(damage>0))return;
    u.hp=Math.max(0,u.hp-damage);
    if(u.hp>0)return;
    u.incubate=5;u.moving=false;u.exposed=false;u.firing=0;u.order='turning';u.loot=null;this.bitten++;
    this.packs.push({...pos(u),rank:Math.max(1,Math.ceil((1+u.star)/2)),ready:this.time+1.5,life:44});
    this.event('bite',u);this.score+=35;
  }
  cloud(p,r,life,cold=false,choke=0){
    this.gas.push({...pos(p),radius:r,life,max:life,age:0,cold,choke});
    this.event('gas',p,{r});
  }
  get openingDamage(){return gasDamage*Math.floor(openingDuration/STEP/gasInterval)}
  gasStep(){
    for(const g of this.gas){
      g.age=(g.age||0)+1;
      const pulse=g.age%gasInterval===0;
      for(const u of this.covers(g,g.radius)){
        u.exposed=true;
        if(g.choke)u.slow=Math.max(u.slow,g.choke);
        if(g.cold)u.chill=Math.max(u.chill,1.6);
        if(pulse)this.hurtMerc(u,gasDamage);
      }
      g.life-=STEP;
    }
    this.gas=this.gas.filter(g=>g.life>1e-6);
  }
  get bloomRadius(){return this.mutation==='mist'?98:71}
  mutate(type){
    if(this.mutation||this.converted<7||!bonuses.includes(type))return;
    this.mutation=type;
    if(type==='mist')this.cool.bloom=0;
    if(type==='rush')this.cool.surge=0;
    if(type==='winter')this.cool.bloom=0;
    if(type==='overcharge')this.cool.surge=0;
    if(type==='rescue')this.cool.rally=0;
  }
  deploy(p){
    if(this.started||!this.valid(p)||!this.covers(p,this.startRadius).some(u=>u.hp<=this.openingDamage))return false;
    this.started=true;this.cloud(p,this.startRadius,openingDuration);return true;
  }
  ability(k,p){
    if(this.done||!this.started||this.cool[k]!==0)return false;
    if(k!=='surge'&&!this.valid(p))return false;
    if(k==='bloom'){
      if(!this.covers(p,this.bloomRadius).length)return false;
      this.cloud(p,this.bloomRadius,3.2,this.mutation==='winter');this.cool[k]=22-this.tier.pulse*1.5;
    }else if(k==='rally'){
      this.mark={...pos(p),life:5};this.cool[k]=6;this.event(k,p);
      if(this.mutation==='rescue'){
        for(const z of this.zeds)if(z.hp<z.max&&dist(z,p)<=155&&this.f.visible(p,z)){
          z.hp=Math.min(z.max,z.hp+26);this.event('medic',p,{tx:z.x,ty:z.y});
        }
      }
    }else{
      if(!this.zeds.length)return false;
      this.surge=4;this.cool[k]=15-this.tier.pulse;this.event(k,this.zeds[0]);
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
  turn(u){
    if(u.team!=='merc'||u.hp>0||u.dead)return;
    u.protection=SPAWN_PROTECTION;u.order='hunt';u.firing=0;
    u.team='zombie';u.incubate=0;u.cd=.1;u.star=Math.ceil(u.star/2);u.gear=0;
    u.specs=[];u.chill=0;u.weak=u.wither=0;u.entry=null;u.slow=0;
    for(const key of traitTimers)u[key]=0;
    u.hp=u.max=Math.round(stats[u.kind][5]*(1+.13*this.tier.shell+.14*veteran(u.star)));
    u.traits={};evolveUnit(u,1+u.star,this.evolution);
    u.genes={};evolveClass(u,1+Math.floor(u.star/2),this.classRoll);
    this.peakRank=Math.max(this.peakRank,u.star);
    u.flash=1;this.converted++;this.score+=70;this.event('turn',u,{first:this.converted===1});
    if(this.converted===7){
      this.mutate(bonuses[Math.floor(this.hordeRoll()*bonuses.length)]);
      this.event('adapt',u,{bonus:this.mutation});
    }
  }
  hit(u,dmg,by,periodic=false){
    if(shielded(u))return;
    if(u.team==='merc')return this.hurtMerc(u,dmg);
    if(u.dead)return;
    u.hp-=dmg*(u.damageFactor||1)*(this.surge>0?.57:1);
    if(!periodic)u.flash=1;
    if(u.hp>0)return;
    u.dead=true;this.dead++;this.event('death',u);
    this.pools.push({...pos(u),rank:1+u.star,life:32,ready:this.time+.6});
    if(by&&by.team==='merc'&&!by.incubate&&++by.kills%2===0)this.promote(by,1);
    if(u.kind==='grenadier'){
      const {volatile,fallout}=u.genes,r=92+genePower(volatile,51);
      this.stats.plagues++;this.event('plague',u,{r});
      for(const m of this.covers(u,r))this.hurtMerc(m,52+Math.round(genePower(volatile,45)));
      // Rupture expands the same cloud instead of adding a second stack.
      this.cloud(u,78+genePower(fallout,72)+u.deathGas*.45,2+genePower(fallout,2.4));
    }else if(u.deathGas)this.cloud(u,u.deathGas,2.6,false,genePower(u.genes.choke,2.1));
  }
  auras(){
    // Recompute from active witches after movement. Each merc uses the strongest
    // damage and movement penalties in sight, regardless of overlapping auras.
    for(const m of this.mercs)m.weak=m.wither=0;
    for(const z of this.zeds)if(z.aura&&!z.dead&&!shielded(z)){
      const victims=this.covers(z,z.aura);
      for(const m of victims){
        m.weak=Math.max(m.weak,.30+genePower(z.genes.curse,.27));
        m.wither=Math.max(m.wither,genePower(z.genes.wither,.54));
      }
      if(victims.length&&!z.cursing)this.event('hex',z,{r:z.aura});
      z.cursing=!!victims.length;
    }
  }
  classBite(z,m,damage){
    const g=z.genes;
    if(z.kind==='rifle'&&this.nearest(z,this.zeds,(v,d)=>d<=82&&this.f.visible(z,v)).hit)
      damage+=6+genePower(g.maul,24);
    if(z.kind==='scout'&&z.sprinting>0){
      damage+=genePower(g.ambush,45);
      z.sprinting=0;
    }
    if(z.kind==='sniper'&&m.hp<=m.max*.5)damage+=genePower(g.finish,54);
    return Math.round(damage);
  }
  classStrike(z,m){
    if(shielded(z)||shielded(m))return;
    const g=z.genes;
    if(z.kind==='rifle'&&m.incubate&&g.feast){
      for(const ally of this.zeds)if(!ally.dead&&dist(z,ally)<=82&&this.f.visible(z,ally)&&ally.hp<ally.max){
        ally.hp=Math.min(ally.max,ally.hp+genePower(g.feast,30));
        if(ally!==z)this.event('medic',z,{tx:ally.x,ty:ally.y});
      }
    }
    if(z.classCD>0)return;
    if(z.kind==='heavy'){
      const r=77+genePower(g.quake,54);
      this.stats.smashes++;this.event('smash',z,{r});z.classCD=3;
      for(const other of this.covers(z,r)){
        if(g.quake)other.slow=Math.max(other.slow,genePower(g.quake,2.1));
        if(other!==m)this.hurtMerc(other,18);
      }
    }else if(z.kind==='sniper'){
      this.stats.rends++;this.event('rend',z,{tx:m.x,ty:m.y});z.classCD=3;
      if(!m.incubate)m.slow=Math.max(m.slow,.65+genePower(g.barbs,1.5));
    }else if(z.kind==='flame'){
      const r=49+genePower(g.seep,42);
      this.event('miasma',z,{r});z.classCD=5-genePower(g.seep,2.7);
      this.cloud(z,r,1,false,genePower(g.choke,2.1));
    }
  }
  shock(from,m,damage){
    if(shielded(from)||shielded(m))return;
    const brittle=m.chill>0;
    if(brittle){
      m.chill=0;this.stats.shatters++;
      this.event('shatter',m,{r:36});
    }
    this.stats.arcs++;
    this.event('arc',from,{tx:m.x,ty:m.y});
    m.flash=1;this.hurtMerc(m,damage+(brittle?16:0));
  }
  specialBite(z,m){
    if(shielded(z)||shielded(m))return;
    const {arc,frost,howl}=z.traits;
    if(frost&&z.frostCD<=0){
      z.frostCD=recharge(3.4,frost);this.stats.frosts++;
      this.event('frost',z,{tx:m.x,ty:m.y});
      if(!m.incubate)m.chill=2.5;
      let steam=false;
      for(const v of this.zeds)if(v.burn>0&&!v.dead&&dist(v,z)<=95&&this.f.visible(z,v)){
        v.burn=0;v.fireLock=3;v.fireSource=null;steam=true;
      }
      if(steam){
        this.event('steam',z,{r:95});this.stats.steam++;
        for(const target of this.covers(z,95))this.hurtMerc(target,12);
      }
    }
    if(arc&&z.arcCD<=0){
      z.arcCD=recharge(2.4,arc);
      if(m.chill>0&&!m.incubate)this.shock(z,m,0);
      let prev=m;
      const seen=new Set([m]);
      for(let i=0;i<2;i++){
        const target=this.nearest(prev,this.mercs,(v,d)=>d<=100&&!seen.has(v)&&this.f.visible(prev,v)).hit;
        if(!target)break;
        this.shock(prev,target,i===0?16:11);
        seen.add(target);prev=target;
      }
    }
    if(howl&&z.howlCD<=0){
      z.howlCD=recharge(6,howl);this.stats.howls++;
      this.event('howl',z,{r:130});
      for(const v of this.zeds)if(!v.dead&&dist(v,z)<=130&&this.f.visible(z,v)){
        v.slow=0;v.frenzy=2.25;
      }
    }
  }
  pounce(z,target){
    const d=dist(z,target),n=z.traits.spring;
    if(shielded(z)||shielded(target)||!n||z.springCD>0||z.slow>0||d<68||d>146||!this.f.visible(z,target,10))return false;
    const k=(d-28)/d;
    const land={x:z.x+(target.x-z.x)*k,y:z.y+(target.y-z.y)*k};
    if(!this.f.clear(land.x,land.y))return false;
    z.springCD=recharge(4,n);this.stats.pounces++;
    this.event('spring',z,{tx:land.x,ty:land.y});
    z.angle=Math.atan2(target.y-z.y,target.x-z.x);z.moving=true;
    z.x=land.x;z.y=land.y;
    return true;
  }
  sabotage(z){
    const n=z.traits.scrap;
    if(shielded(z)||!n||z.scrapCD>0||z.dead)return;
    for(const g of this.grenades){
      if(g.hacked||g.life<=.5||g.life>g.max-.5||dist(g,z)>75||!this.f.visible(z,g))continue;
      const victim=this.nearest(g,this.mercs,(m,d)=>d<=200&&this.f.visible(g,m)).hit;
      if(!victim)continue;
      this.event('scrap',g,{tx:victim.x,ty:victim.y});
      g.hacked=true;g.sx=g.x;g.sy=g.y;g.x=victim.x;g.y=victim.y;g.life=g.max=1;
      z.scrapCD=recharge(5,n);this.stats.hacks++;return;
    }
    for(const t of this.traps){
      if(t.hacked||t.life<=0||dist(t,z)>61||!this.f.visible(z,t))continue;
      t.hacked=true;t.arm=0;
      this.event('scrap',z,{tx:t.x,ty:t.y});
      z.scrapCD=recharge(5,n);this.stats.hacks++;return;
    }
  }
  ignite(z,owner,hops=0){
    if(z.team!=='zombie'||z.dead||shielded(z)||hops>2)return;
    if(hops&&z.fireLock>0)return;
    if(z.traits.cinder&&z.cinderCD<=0){
      z.cinderCD=recharge(5,z.traits.cinder);z.burn=0;z.fireLock=2;z.fireSource=null;
      this.event('cinder',z,{r:95});this.stats.cinders++;
      for(const m of this.covers(z,95))this.hurtMerc(m,22);
      return;
    }
    if(z.burn>0){
      // Direct flame refreshes the burn without stacking damage or postponing its next tick.
      if(hops===0){z.burn=3;z.fireHops=0;z.fireSource=owner}
      return;
    }
    z.burn=3-hops;z.fireHops=hops;z.firePulse=.5;z.fireSource=owner;
    this.stats.ignited++;
    if(hops){this.stats.spreads++;this.event('ignite',z,{color:'#ff862e',r:22})}
  }
  hazards(){
    if(this.grenades.length||this.traps.length)for(const z of this.zeds)this.sabotage(z);
    for(const t of this.traps)if(t.hacked&&t.life>0){
      const victim=this.nearest(t,this.mercs,(m,d)=>d<26&&this.f.visible(t,m)).hit;
      if(victim){
        t.life=0;victim.slow=1.4;
        this.event('snare',t,{r:30,hacked:true});this.hurtMerc(victim,26);
      }
    }
    // Resolve the blast at the marked location, even if the thrower has turned.
    for(const g of this.grenades){
      g.life-=STEP;
      if(g.life>1e-6)continue;
      this.event('blast',g,{r:g.radius,color:'#ff7438',hacked:!!g.hacked});
      if(g.hacked){
        for(const m of this.covers(g,g.radius))this.hurtMerc(m,Math.round(g.damage*(1-.55*dist(m,g)/g.radius)));
        continue;
      }
      for(const z of this.zeds){
        const d=dist(z,g);
        if(!z.dead&&!shielded(z)&&d<=g.radius&&this.f.visible(g,z)){
          this.hit(z,g.damage*(1-.55*d/g.radius),g.owner);
        }
      }
    }
    this.grenades=this.grenades.filter(g=>g.life>1e-6);
    // Apply spread after all damage ticks, so array order cannot advance the chain.
    const spread=[];
    for(const z of this.zeds){
      if(z.dead||shielded(z))continue;
      z.fireLock=Math.max(0,z.fireLock-STEP);
      if(!z.burn)continue;
      z.burn-=STEP;z.firePulse-=STEP;
      if(z.firePulse<=1e-6){
        z.firePulse+=.5;
        this.hit(z,3,z.fireSource,true);
        if(!z.dead&&z.fireHops<2)for(const other of this.zeds){
          if(other===z||other.dead||shielded(other)||other.burn>0||other.fireLock>0||dist(z,other)>50)continue;
          if(this.f.visible(z,other))spread.push([other,z.fireSource,z.fireHops+1]);
        }
      }
      if(z.burn<=1e-6){z.burn=0;z.fireLock=3.5;z.fireSource=null}
    }
    for(const args of spread)this.ignite(...args);
  }
  throwGrenade(u){
    if(shielded(u)||(u.star<2&&u.kind!=='grenadier')||u.grenadeCD>0||this.zeds.length<2||this.grenades.length>=3)return false;
    let target=null,best=1;
    // Prefer a clear throw into the tightest group. Do not waste grenades on the same spot.
    for(const z of this.zeds){
      const d=dist(u,z);
      if(z.dead||shielded(z)||d<96||d>220||!this.f.visible(u,z)||this.grenades.some(g=>dist(g,z)<120))continue;
      let count=1;
      for(const other of this.zeds)if(other!==z&&!other.dead&&!shielded(other)&&dist(z,other)<=65&&this.f.visible(z,other))count++;
      if(count>best){target=z;best=count}
    }
    if(!target)return false;
    const rank=veteran(u.star);
    // Lead a running group a short distance. The warning ring stays fixed for the full fuse.
    const lead={x:target.x+(target.vx||0)*.55,y:target.y+(target.vy||0)*.55};
    const p=this.valid(lead)&&dist(target,lead)<=55&&this.f.visible(u,lead)&&this.f.visible(target,lead)?lead:target;
    this.grenades.push({...pos(p),sx:u.x,sy:u.y,life:1.8,max:1.8,radius:86,damage:39+18*rank/(rank+6),owner:u});
    u.grenadeCD=8+4/(1+rank*.25);u.cd=Math.max(.55,u.cd);u.angle=Math.atan2(p.y-u.y,p.x-u.x);
    this.stats.grenades++;this.event('grenade',p,{r:24,color:'#ff6542'});
    return true;
  }
  // Reserve each safe drop for one reachable survivor. Reassess ownership as danger moves.
  assign(){
    for(let m of this.mercs)m.loot=null;
    const f=this.f;
    for(let p of this.packs){
      if(p.used)continue;
      const unsafe=this.nearest(p,this.zeds).d<76||this.gas.some(g=>dist(p,g)<g.radius&&f.visible(g,p));
      let costs=f.field(f.cell(p)),best=null,score=Infinity;
      for(let m of this.mercs){
        if(m.entry||m.loot||m.incubate)continue;
        if(!shielded(m)&&(unsafe||this.nearest(m,this.zeds).d<75))continue;
        let v=costs[f.cell(m)]*48+dist(p,m)*.2-(p.collector===m.id?96:0);
        if(v<score){best=m;score=v}
      }
      if(best){p.collector=best.id;best.loot=p}
    }
  }
  walk(u,t,speed){
    if(!t||dist(u,t)<2)return;
    const f=this.f;
    let p=f.towards(u,t);
    if(p.i!==undefined){
      if(dist(u,p)<45){
        if(u.team==='merc')p.hp=0;
        else if(!shielded(u)&&u.cd<=0){p.hp-=u.kind==='heavy'?3:1;u.cd=.38;u.firing=1;this.event('hit',p)}
        u.angle=Math.atan2(p.y-u.y,p.x-u.x);
        if(p.hp<=0){f.doors.delete(p.i);this.breaches++;this.event('breach',p)}
        return;
      }
      // Line up with the door's centre before hitting it.
      const c=f.center(f.cell(u));p={x:(c.x+p.x)*.5,y:(c.y+p.y)*.5};
    }
    let angle=Math.atan2(p.y-u.y,p.x-u.x),s=Math.min(speed*STEP,dist(p,u));
    let dx=Math.cos(angle)*s,dy=Math.sin(angle)*s;
    if(!u.firing)u.angle=angle;
    if(f.clear(u.x+dx,u.y))u.x+=dx;
    if(f.clear(u.x,u.y+dy))u.y+=dy;
    u.moving=true;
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
  dash(m,z){
    const a=Math.atan2(m.y-z.y,m.x-z.x);
    for(const len of [56,32,16])for(const turn of [0,.65,-.65,1.14,-1.14]){
      const p={x:m.x+Math.cos(a+turn)*len,y:m.y+Math.sin(a+turn)*len};
      if(!this.f.visible(m,p,10)||this.gas.some(g=>dist(g,p)<g.radius&&this.f.visible(g,p)))continue;
      this.event('dash',m,{tx:p.x,ty:p.y});
      this.stats.dashes++;m.dashCD=6;m.x=p.x;m.y=p.y;m.escape=null;m.moving=true;
      return true;
    }
    return false;
  }
  merc(u){
    if(u.incubate||u.dead||u.team!=='merc')return;
    let [range,damage,rate,sp]=stats[u.kind];
    const near=this.nearest(u,this.zeds),z=near.hit;
    const rank=veteran(u.star),gear=veteran(u.gear);
    sp*=1+.7*rank/(rank+15);
    if(shielded(u)){
      // The entry animation uses a reserved tile. It already counts toward
      // these three seconds, and a pack on the tile is immediately usable.
      if(!u.entry){
        if(u.loot&&!u.loot.used){
          u.order='salvage';this.walk(u,u.loot,sp*1.25);
        }else if(z&&near.d<94&&this.f.visible(u,z)){
          u.order='retreat';this.retreat(u,z,sp);
        }else if(z&&u.advance>0&&near.d>range*.8){
          u.order='pursue';this.walk(u,z,sp);u.advance-=STEP;
        }else u.order='guard';
      }
      this.collectPack(u);return;
    }
    const medic=u.kind==='medic';
    if(z&&(medic||u.specs.includes('medic'))&&!u.medicCD){
      const ally=this.nearest(u,this.mercs,(m,d)=>d<=(medic?140:110)&&m.hp<m.max&&this.f.visible(u,m)).hit;
      if(ally){
        ally.hp=Math.min(ally.max,ally.hp+(medic?30:24));u.medicCD=medic?5:7;this.stats.heals++;
        this.event('medic',u,{tx:ally.x,ty:ally.y});
      }
    }
    let target=this.nearest(u,this.zeds,(v,d)=>d<(u.kind==='flame'?range:range+gear*13)&&this.f.visible(u,v)).hit;
    if(u.wither>0)sp*=1-u.wither;
    if(u.chill>0)sp*=.55;
    if(u.slow>0)sp*=.42;
    if(z&&near.d<94&&this.f.visible(u,z)){
      u.order='retreat';
      if(u.build<=0&&(u.star||u.kind==='heavy')&&!this.traps.some(p=>p.life>0&&dist(p,u)<40)){
        this.traps.push({...pos(u),life:11,arm:.6,owner:u,rank});
        this.stats.traps++;this.event('trap',u,{r:16,color:ICE});
        u.build=7+4/(1+.22*rank);
      }
      if(!u.dashCD&&!u.chill&&u.slow<=0&&u.specs.includes('dash')&&this.dash(u,z)){
        target=this.nearest(u,this.zeds,(v,d)=>d<(u.kind==='flame'?range:range+gear*13)&&this.f.visible(u,v)).hit;
      }else this.retreat(u,z,sp);
    }else if(u.loot&&!u.loot.used){
      u.order='salvage';this.walk(u,u.loot,sp*1.25);
    }else if(!target&&u.advance>0&&z){
      u.order='pursue';this.walk(u,z,sp);u.advance-=STEP;
    }else u.order=target?'fire':'guard';
    const closeFlame=target&&(u.kind==='flame'||(u.star>=4&&dist(u,target)<=115));
    const throwing=!closeFlame&&near.d<=220&&u.cd<=0&&this.throwGrenade(u);
    if(target&&!throwing){
      u.angle=Math.atan2(target.y-u.y,target.x-u.x);
      if(u.cd<=0){
        if(closeFlame){rate=.54;damage=10;range=u.kind==='flame'?125:115}
        u.cd=rate*(.25+.75/(1+.074*rank))*(u.chill>0?1.35:1);u.firing=1;
        let power=damage*(.84+.105*this.lvl+(this.endless?.095*this.wave:0)+.10*rank+.07*gear);
        if(u.weak>0){power*=1-u.weak;this.stats.weakShots++}
        const shot=closeFlame?'flame':u.kind==='heavy'||u.kind==='sniper'?u.kind:'rifle';
        this.event(shot,u,{tx:target.x,ty:target.y});
        if(closeFlame){
          for(let v of this.zeds)if(!v.dead&&!shielded(v)&&dist(u,v)<range+15&&Math.cos(Math.atan2(v.y-u.y,v.x-u.x)-u.angle)>.84&&this.f.visible(u,v)){
            this.hit(v,power,u);this.ignite(v,u);
            if(u.incubate)break;
          }
        }else{
          this.hit(target,power,u);
          if(!u.incubate&&u.specs.includes('ricochet')&&!u.ricochetCD){
            const next=this.nearest(target,this.zeds,(other,d)=>d<=85&&this.f.visible(target,other)).hit;
            if(next){
              u.ricochetCD=3;this.stats.ricochets++;
              this.event('ricochet',target,{tx:next.x,ty:next.y});
              this.hit(next,power*.55,u);
            }
          }
        }
      }
    }
    if(!u.incubate)this.collectPack(u);
  }
  collectPack(u){
    for(let p of this.packs)if(!p.used&&this.time>=p.ready&&dist(p,u)<24&&this.f.visible(u,p)){
      p.used=true;u.gear++;this.promote(u,p.rank);this.recovered++;
      this.event('pickup',u,u.star-p.rank>=4?{msg:'GEAR +'+p.rank,color:GOLD}:{color:GOLD,r:15});break;
    }
  }
  zombie(u){
    const x=u.x,y=u.y;
    const rank=veteran(u.star);
    if(u.healing)u.hp=Math.min(u.max,u.hp+u.healing*STEP);
    let speed=stats[u.kind][4]*(1+.06*this.tier.pace+.92*rank/(rank+12))*u.stride*(this.mutation==='rush'?1.27:1)*(this.surge>0?1.6:1)*(u.slow>0?.32:1);
    let enemy=this.nearest(u,this.mercs),prey=enemy.hit,goal=prey;
    if(u.frenzy>0)speed*=1.3;
    const dodge=this.mark&&this.grenades.some(g=>!g.hacked&&dist(g,u)<g.radius+16&&dist(g,this.mark)>g.radius);
    if(shielded(u)){
      // Rally stays authoritative. Otherwise take nearby essence on the way
      // to prey, even at melee range. Save offensive movement procs for combat.
      const pool=this.nearest(u,this.pools,(p,d)=>this.stance==='feed'||(d<=95&&this.f.visible(u,p))).hit;
      if(this.mark)goal=dist(u,this.mark)>28?this.mark:null;
      else if(pool)goal=pool;
      else if(prey&&enemy.d<=26&&this.f.visible(u,prey))goal=null;
      else if(!prey&&this.call)goal=this.nearest(u,this.f.exits).hit;
      if(goal)this.walk(u,goal,speed);
    }else if(dodge){
      this.walk(u,this.mark,speed);
    }else if(prey&&enemy.d<=u.biteRange&&this.f.visible(u,prey)){
      u.angle=Math.atan2(prey.y-u.y,prey.x-u.x);
      if(u.cd<=0){
        u.firing=1;prey.flash=1;
        let damage=this.classBite(u,prey,bitePower[u.kind]*(1+.6*rank/(rank+6)));
        if(prey.specs.includes('shield')&&!prey.guardCD){
          prey.guardCD=6;damage=Math.ceil(damage/2);
          this.stats.blocks++;this.event('block',prey,{r:32});
        }
        this.hurtMerc(prey,damage);
        this.classStrike(u,prey);
        this.specialBite(u,prey);
        if(!prey.incubate)this.event('hit',prey);
        u.hp=Math.min(u.max,u.hp+u.lifeSteal+(this.mutation==='leech'?46:0));u.cd=.55/(1+.1*rank);
      }
    }else{
      if(this.mark&&(!prey||enemy.d>55))goal=dist(u,this.mark)>28?this.mark:null;
      else if(this.stance==='feed'&&this.pools.length&&enemy.d>64)goal=this.nearest(u,this.pools).hit||goal;
      if(!goal&&!prey&&!this.mark&&this.call)goal=this.nearest(u,this.f.exits).hit;
      if(u.kind==='scout'&&prey&&goal===prey&&u.slow<=0){
        if(u.classCD<=0&&enemy.d>=64&&enemy.d<=220&&this.f.visible(u,prey,10)){
          u.classCD=4-genePower(u.genes.wind,2.4);u.sprinting=1.15+genePower(u.genes.wind,1.2);
          this.stats.sprints++;this.event('sprint',u,{angle:Math.atan2(prey.y-u.y,prey.x-u.x)});
        }
        if(u.sprinting>0)speed*=1.72;
      }
      if(!prey||goal!==prey||!this.pounce(u,prey))this.walk(u,goal,speed);
    }
    for(let p of this.pools)if(!p.used&&this.time>=p.ready&&dist(p,u)<30&&this.f.visible(p,u)){
      p.used=true;this.absorbed++;u.star+=p.rank;
      this.peakRank=Math.max(this.peakRank,u.star);
      u.max+=22*(veteran(u.star)-rank);u.hp=Math.min(u.max,u.hp+42*p.rank);
      evolveUnit(u,p.rank,this.evolution);
      const genes=Math.floor(u.star/2)-Math.floor((u.star-p.rank)/2);
      evolveClass(u,genes,this.classRoll);
      const [name,color]=genes?classGenes[u.lastGene]:traits[u.lastTrait];
      this.event('pickup',u,{msg:name.toUpperCase()+' +'+p.rank+'★',color});break;
    }
    u.vx=(u.x-x)/STEP;u.vy=(u.y-y)/STEP;
    if(shielded(u))return;
    for(let p of this.traps)if(!p.hacked&&p.life>0&&p.arm<=0&&dist(u,p)<26&&this.f.visible(u,p)){
      u.slow=1.4+.7*p.rank/(p.rank+4);u.sprinting=0;p.life=0;
      this.event('snare',p,{r:30,color:ICE});this.hit(u,17+12*p.rank/(p.rank+4),p.owner);break;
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
    let best=pad,room=-1;
    const inward=pad.x===72?0:pad.x===f.W-72?Math.PI:pad.y===72?Math.PI/2:-Math.PI/2;
    for(const radius of [0,32,46,64,79,96,110,124,144]){
      const samples=radius?48:1;
      for(let j=0;j<samples;j++){
        const a=inward+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/24;
        const p=radius?{x:pad.x+radius*Math.cos(a),y:pad.y+radius*Math.sin(a)}:pad;
        if(radius&&(!f.clear(p.x,p.y,11)||!f.visible(pad,p,11)))continue;
        let clearance=Infinity;
        for(const u of this.units)clearance=Math.min(clearance,dist(p,u));
        if(clearance>=30)return p;
        if(clearance>room){room=clearance;best=p}
      }
    }
    // If the entire doorway is surrounded, squeeze through the largest gap.
    return best;
  }
  reinforcements(){
    if(!this.call&&this.time>=this.next&&(this.mercs.length||this.endless)){
      const available=72-this.units.length+(this.endless?Math.max(0,this.zeds.length-32):0);
      // Wait for four slots instead of announcing a wave with a missing door.
      if(available<this.f.exits.length||!this.f.exits.length){this.next=this.time+1;return}
      let caller=this.mercs[Math.floor(this.r()*this.mercs.length)];
      for(const m of this.mercs)if(m.star>=3&&m.star>caller.star)caller=m;
      const base=Math.min(14,6+2*this.wave);
      const amount=Math.min(available,base+mercBackup(caller?.star||0));
      const bonus=Math.max(0,amount-base),entries=this.waveEntries(amount);
      this.call={arrival:this.time+3,entries,caller,amount,bonus};
      this.event('radio',caller||{x:this.f.W/2,y:this.f.H/2},{n:amount,bonus});
    }
    if(this.call?.caller?.incubate){
      this.event('jam',this.call.caller);this.jams++;this.call=null;
      this.next=this.time+this.info[5];this.score+=180;
    }
    if(!this.call||this.time<this.call.arrival)return;
    const {entries,amount:requested}=this.call;
    this.call=null;
    const middle={x:this.f.W/2,y:this.f.H/2};
    if(this.endless&&this.zeds.length>32){
      const retired=this.zeds.slice().sort((a,b)=>b.star-a.star||b.hp-a.hp).slice(32);
      this.units=this.units.filter(u=>!retired.includes(u));
      this.event('reserve',middle,{n:retired.length});
    }
    const base=Math.min(14,6+2*this.wave);
    const amount=Math.min(requested??base,Math.max(0,72-this.units.length));
    const doors=entries&&amount===requested?entries:this.waveEntries(amount);
    this.wave++;
    let count=0;
    for(const {pad,amount:n} of doors){
      this.event('entry',pad,{n});
      for(let i=0;i<n;i++){
        const m=this.spawn(this.entrySlot(pad),count++,this.wave);
        m.entry={...pos(pad),at:this.time,delay:i*.065};
        m.cd=0;
        m.angle=Math.atan2(middle.y-pad.y,middle.x-pad.x);m.order='enter';
      }
    }
    this.stats.backup+=Math.max(0,count-base);
    this.event('wave',middle,{n:count});
    this.next=this.time+Math.max(10,this.info[5]-3-Math.floor(this.wave/2));
    this.refresh();
  }
  separate(){
    // Weak separation only. Movement toward a waypoint wins over crowd pressure.
    let a=this.units,f=this.f;
    for(let i=0;i<a.length;i++)for(let j=0;j<i;j++){
      let u=a[i],v=a[j];if(u.dead||v.dead||u.team!==v.team)continue;
      let x=u.x-v.x,y=u.y-v.y;
      if(Math.abs(x)>31||Math.abs(y)>31)continue;
      let d=Math.hypot(x,y);if(d>30)continue;
      if(d<.001){d=1;x=1}
      let push=Math.min(.74,(30-d)*.18)/d;x*=push;y*=push;
      if(!u.incubate&&f.clear(u.x+x,u.y+y)) {u.x+=x;u.y+=y}
      if(!v.incubate&&f.clear(v.x-x,v.y-y)) {v.x-=x;v.y-=y}
    }
  }
  step(){
    if(!this.started||this.done)return;
    this.time=(++this.tick)*STEP;
    for(let k in this.cool)this.cool[k]=Math.max(0,this.cool[k]-STEP);
    this.surge=Math.max(0,this.surge-STEP);
    if(this.mark&&(this.mark.life-=STEP)<=0)this.mark=null;
    for(let k of ['pools','packs','traps'])this[k]=this[k].filter(a=>!a.used&&(a.life-=STEP)>0);
    for(const trap of this.traps)trap.arm=trap.arm<STEP+1e-6?0:trap.arm-STEP;
    for(let u of this.units){
      // Use an integer count of simulation steps, including at double speed.
      // This runs before conversion, so a new zombie gets all 90 ticks.
      if(u.protection>0)u.protection=Math.max(0,Math.round(u.protection/STEP)-1)*STEP;
      if(u.entry&&this.time-u.entry.at>=u.entry.delay+.28)u.entry=null;
      u.exposed=false;
      u.flash=Math.max(0,u.flash-STEP*4);u.firing=Math.max(0,u.firing-STEP*6);
      u.cd-=STEP;u.slow-=STEP;u.build-=STEP;u.moving=false;
      u.grenadeCD=Math.max(0,u.grenadeCD-STEP);
      for(const key of u.team==='merc'?specTimers:traitTimers)if(u[key]>0)u[key]=Math.max(0,u[key]-STEP);
      if(u.incubate>0&&(u.incubate-=STEP)<.0001)this.turn(u);
    }
    if(this.gas.length)this.gasStep();
    this.refresh();
    this.hazards();
    if(this.tick%10===1)this.assign();
    for(let u of this.zeds)if(!u.dead)this.zombie(u);
    this.auras();
    for(let m of this.mercs)if(!m.incubate)this.merc(m);
    this.separate();
    this.units=this.units.filter(u=>!u.dead);
    this.refresh();
    if(!this.zeds.length&&!this.turning.length&&!this.gas.length)this.done='loss';
    if(this.done)return;
    if(!this.mercs.length&&!this.call&&this.endless)this.next=Math.min(this.next,this.time+1);
    this.reinforcements();
    if(!this.endless&&!this.mercs.length&&!this.call&&!this.turning.length)this.done='win';
  }
}
if(typeof module!=='undefined'&&module.exports)module.exports={Battle,Field,STEP,sectors,makeMap,traits,specialties,bonuses,roles,classGenes};
