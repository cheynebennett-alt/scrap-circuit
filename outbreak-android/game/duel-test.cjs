// Run all 49 equal-star matchups, through normal promotion and conversion.
// Four maps x five distances. No radio, pickups, spawn shields or Lab upgrades.
// Fighters begin at full HP, with varied readiness and class rolls.
const assert=require('node:assert/strict');
const {Battle,Field,STEP}=require('./sim.js');
const rounds=20,stars=[0,1,4,8,20],base=326081,stage=2;
const classes=['rifle','heavy','scout','grenadier','medic','sniper','flame'];
const slot=[0,2,1,7,4,10,13]; // roles of merc slots in the initial squad
const terrain=['open','hall','wall','corner'];
const fields=terrain.map((_,k)=>new Field(Array.from({length:11},(__,y)=>Array.from({length:17},(__,x)=>{
  if(x===0||y===0||x===16||y===10)return '#';
  if(k===1&&y!==5)return '#'; // straight hallway
  if(k===2&&(x<=2||x>=14||y<=2||y>=8))return '#'; // finite room with wall at merc's back
  if(k===3&&(x<8&&y<5||x>8&&y>5))return '#'; // right-angle entrance
  return '.';
}).join(''))));
const rand=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
function duel(a,c,star,i,rewards=true,shared=false){
 const seed=(base+Math.imul(i,30047)+Math.imul(star,89041)+Math.imul(a,590071)+Math.imul(c,185297))>>>0;
 const R=rand(seed^912812566);
 const b=new Battle(stage,false,{},seed,shared); b.endless=false; b.next=Infinity;
 const picks=rand(seed^0x79bd57ed);
 function clearOffers(){
   while(b.offer){
     const ids=b.offer.ids;
     assert.ok(b.chooseEvolution(ids[Math.floor(picks()*ids.length)]));
   }
 }
 const m=b.spawn({x:72,y:72},slot[a]),z=b.spawn({x:72,y:72},slot[c]);
 assert.equal(m.kind,classes[a]);assert.equal(z.kind,classes[c]);
 assert.ok(!m.star&&!z.star,'Choose test stage 0-3, all fighters must start at 0');
 b.units=[m,z];b.promote(m,star);b.promote(z,star);b.hurtMerc(z,101*z.hp);b.turn(z);
 if(shared){clearOffers();assert.equal(b.evolutionPath.length,star?1+Math.floor(Math.log2(star)):0)}
 assert.equal(z.star,m.star);assert.equal(z.star,star);
 b.events=[];b.packs=[];b.refresh();b.started=true;z.protection=0;
 const k=i%4,D=i%5,flip=(i+Math.floor(i/20))%2===0?1:-1;
 b.f=fields[k];
 const dist=48*(D+1)+(R()-.5)*22;
 const axis=(p,x,y)=>{p.x=408+flip*x;p.y=264+flip*y};
 if(k===0){
  const ang=(R()-.5)*Math.PI/2;axis(m,.5*dist*Math.cos(ang),.5*dist*Math.sin(ang));axis(z,-.5*dist*Math.cos(ang),-.5*dist*Math.sin(ang));
 }else if(k===1){
   axis(m,.5*dist,0);axis(z,-.5*dist,0);
 }else if(k===2){
   const x=216+R()*29;axis(m,x,0);axis(z,x-dist,(R()-.5)*34);
 }else{
   axis(m,0,dist*.7);axis(z,dist*.7,0);
 }
 for(const u of b.units){
   assert.ok(b.f.clear(u.x,u.y));const readiness=shared?1+star/10:1;
   u.cd=R()*.36/readiness;u.build=R()*5/readiness;
 }
 // Control for the extra HP that a kill now gives before a death blast
 // or cloud resolves. All real-match trials keep the reward enabled.
 if(!rewards)b.awardKill=()=>{};
 const seconds=shared?(star>=145?600:star>=50?150:45):(star>=188?480:star>=50?150:25);
 const maxFrames=Math.ceil(seconds/STEP);
 for(let n=0;n<maxFrames;n++){
   b.step(); b.events.length=0;if(b.offer)clearOffers();
   if(m.incubate||m.hp<=0)return z.dead?'D':'Z';
   if(z.dead&&!b.gas.length)return 'M';
   if(b.done)throw Error('Unexpected early end '+b.done);
 }
 return '?';
}

const mean=values=>values.reduce((sum,x)=>sum+x,0)/values.length;
const pct=value=>(value*100).toFixed(1)+'%';
const balanced=(value,margin,label)=>{
  assert.ok(Math.abs(value-.5)<=margin,label+' scored '+pct(value)+' for mercs');
};
const controls=[];
for(const rewards of [false,true]){
  let trial=0;
  const results={M:0,Z:0,D:0};
  const grids=stars.map(rank=>{
    const grid=classes.map((_,a)=>classes.map((_,c)=>{
      let score=0;
      for(let i=0;i<rounds;i++){
        const result=duel(a,c,rank,i,rewards);
        assert.notEqual(result,'?','Unresolved duel at '+rank+' stars');
        // Until the killing hit both trials must agree. Extra HP may
        // save the killer from a death effect or a last trap.
        if(!rewards)controls.push(result);
        else{
          const prior=controls[trial];
          if(result!==prior)assert.ok(prior==='D'&&(result==='Z'||(result==='M'&&['grenadier','flame'].includes(classes[c]))),
            'Unexpected result change in trial '+trial+' ('+prior+' to '+result+')');
        }
        trial++;
        results[result]++;
        score+=result==='M'?1:result==='D' ? .5 : 0;
      }
      return score/rounds;
    }));
    balanced(mean(grid.map(mean)),.07,rank+' stars');
    return grid;
  });
  // Pool by class across trials so a specific counter or a bad roll can
  // still matter. A mutual knockout gives each side half a point.
  const grid=classes.map((_,m)=>classes.map((_,z)=>mean(grids.map(g=>g[m][z]))));
  classes.forEach((name,i)=>{
    balanced(mean(grid[i]),.07,name+' merc');
    // The 7-point class constraint measures equal-rank strength. Record
    // live results against each form separately to expose death effects.
    const against=mean(grid.map(r=>r[i]));
    if(!rewards||!['grenadier','flame'].includes(name))balanced(against,.07,name+' zombie');
    else if(Math.abs(against-.5)>.07)console.warn('Death effect after promotion',name,pct(against),'merc points');
    balanced(grid[i][i],.14,name+' vs own form');
    grid[i].forEach((value,j)=>balanced(value,.26,name+' vs '+classes[j]));
  });
  const overall=mean(grid.map(mean));
  balanced(overall,.035,'All 49 matchups');
  assert.ok(results.D < rounds*stars.length*49*.2,'Too many mutual knockouts');
  const byForm=Object.fromEntries(classes.map((name,i)=>[name,pct(mean(grid.map(r=>r[i])))]));
  console.log('PASS: 4,900 duels at ranks 0, 1, 4, 8 and 20',rewards?'with kill rewards':'at fixed rank','Merc points',pct(overall),results,byForm);
}

// Optional longer runs retain every terrain, distance, trait and weapon.
// node game/duel-test.cjs --veterans
if(process.argv.includes('--veterans')){
  for(const rank of [50,100,150,175,188,200]){
    const tally={M:0,Z:0,D:0};
    for(let a=0;a<classes.length;a++)for(let c=0;c<classes.length;c++){
      for(let i=0;i<rounds;i++){
        const outcome=duel(a,c,rank,i);
        assert.notEqual(outcome,'?','Unresolved '+rank+'★ '+classes[a]+' vs '+classes[c]);
        tally[outcome]++;
      }
    }
    const score=(tally.M+tally.D/2)/(rounds*classes.length**2);
    console.log(rank+'★ veteran duels. Merc points',pct(score),tally);
    balanced(score,.07,rank+' stars');
  }
}

// Live rules. Each trial selects from actual offers with an independent,
// deterministic stream. Keep all class traits and post-kill effects.
const late=process.argv.includes('--shared-veterans')?[188,200]:[];
const sharedScores=[];
for(const rank of [0,1,2,4,8,16,20,32,50,64,100,128,...late]){
  const tally={M:0,Z:0,D:0};
  classes.forEach((merc,a)=>classes.forEach((form,c)=>{
    for(let i=0;i<rounds;i++){
      const outcome=duel(a,c,rank,i,true,true);
      assert.notEqual(outcome,'?','Unresolved '+rank+'★ '+merc+' vs '+form);
      tally[outcome]++;
    }
  }));
  const total=rounds*classes.length**2;
  const score=(tally.M+.5*tally.D)/total;
  console.log(rank+'★ shared evolutions. Merc points',pct(score),tally);
  balanced(score,.075,rank+'★ with shared upgrades');
  assert.ok(tally.D<total*.2,'Too many shared evolution mutual knockouts');
  sharedScores.push(score);
}
balanced(mean(sharedScores),.035,'Live rules across all levels');
