// Run all sixteen equal-star matchups, through normal promotion and conversion.
// Four maps x five distances. No radio, pickups, spawn shields or Lab upgrades.
// Fighters begin at full HP, with varied readiness and class rolls.
const assert=require('node:assert/strict');
const {Battle,Field,STEP}=require('./sim.js');
const rounds=20,stars=[0,1,4,8,20],base=326081,stage=2;
const classes=['heavy','scout','medic','cqc'];
const slot=[2,1,4,3]; // roles of merc slots in the initial squad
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
 b.events=[];b.packs=[];b.grenades=[];b.refresh();b.started=true;z.protection=0;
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
 const seconds=star>=60?780:star>=50?150:60;
 const maxFrames=Math.ceil(seconds/STEP);
 for(let n=0;n<maxFrames;n++){
   b.step(); b.events.length=0;if(b.offer)clearOffers();
   if(m.incubate||m.hp<=0)return z.dead?'D':'Z';
   if(z.dead&&!b.zeds.length&&!b.gas.length&&!b.necrotic.length)return 'M';
   if(b.done)throw Error('Unexpected early end '+b.done);
 }
 return '?';
}


const sample=process.argv.includes('--veterans')?[64,100,128,200]:[0,1,2,4,8,16,20,32,50];
const points=[];
for(const rank of sample){
 const results={M:0,D:0,Z:0,'?':0},grid=[];
 for(let a=0;a<4;a++)for(let c=0;c<4;c++){
   let score=0;
   for(let i=0;i<rounds;i++){
     const r=duel(a,c,rank,i,true,true);results[r]++;
     score+=r==='M'?1:r==='Z'?0:.5;
   }
   grid.push(score);
 }
 const mean=grid.reduce((sum,n)=>sum+n,0)/(16*rounds);
 console.log(rank+'★',Math.round(100*mean)+'%',results,grid.join(' '));
 points.push(mean);
 assert.equal(results['?'],0,'Every duel must resolve at '+rank+' stars');
 assert.ok(Math.abs(mean-.5)<=.15,'Mercs score '+mean+' at '+rank+' stars');
}

const score=points.reduce((a,b)=>a+b,0)/points.length;
assert.ok(Math.abs(score-.5)<.08,'Equal rank Merc score '+score);
console.log('PASS:',sample.length*16*rounds,'equal-level matchups with shared evolution. Merc points',(score*100).toFixed(1)+'%');
