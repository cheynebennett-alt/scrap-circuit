const $=id=>document.getElementById(id);
const signs={
 venom:'M8 2h8m-7 0v7L3 19q-1 3 2 3h14q3 0 2-3L15 9V2M7 14h10M10 17h.1m4 2h.1M11 11h.1',
 bone:'M5 3l7 2 7-2 2 7-3 8-6 4-6-4-3-8zM8 7l1 2-1 2 2-1 4 5-1 2 2-1 2 1-1-2 1-2-2 1-5-5 1-2-2 1z',
 magnet:'M5 3v10a7 7 0 0014 0V3h-4v10a3 3 0 01-6 0V3zM5 8h4m6 0h4M1 3l1 2m20-2-1 2',
 dread:'M6 8v5l2 2v5h4v-5l2-2V8L10 5zM8 10h.1m4 0h.1M17 8q4 4 0 8m3-11q6 7 0 14M3 7q-4 5 0 10',
 gift:'M5 4l5 1 2 6 2-6 5-1-2 8-5 9-5-9zM2 11l4 4m16-4-4 4M12 2v4M10 4h4',
 link:'M8 4L3 11q-3 8 5 8 5 0 5-5M16 20l5-7q3-8-5-8-5 0-5 5M7 12h10m-3-3 3 3-3 3',
 pack:'M2 4l6 5-2 4zm20 0-6 5 2 4zM12 2l3 7-3 3-3-3zM4 20l4-6 4 1 4-1 4 6-8-2z',
 molt:'M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12A8 8 0 016 17l-2-2m0 5v-5h5M12 7l3 5-3 5-3-5z',
 echo:'M12 9l3 3-3 3-3-3zM6 6q-6 6 0 12m12-12q6 6 0 12M4 3q-8 9 0 18m16-18q8 9 0 18',

 crate:'M3 6h18v14H3zM8 6V3h8v3M3 11h6m6 0h6M10 9h4v5h-4zM7 17h10',
 medal:'M4 3h5l3 5 3-5h5l-5 8M4 3l5 8M18 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0M10 15l2-2 2 2-2 2z',
 rail:'M2 18l5-5 4 4-5 5M7 13L18 2l4 4-11 11M13 11l6-6M11 7l6 6',
 scatter:'M4 13l5 5-4 4-3-3zM9 13L19 3M7 10l3-7m3 12 8-3M15 8l4-4',
 mech:'M7 4h10l2 4v9l-3 3H8l-3-3V8zM8 10h8m-6 6h4M2 8v8m20-8v8M10 4V2m4 2V2',
 bio:'M10 4a5 5 0 1 0 4 0M20 11a5 5 0 1 0-4 9M8 20a5 5 0 1 0-4-9M10 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 7l-2 2M18 7l2 2M10 19h4',
 dna:'M4 2c0 10 16 10 16 20M20 2C20 12 4 12 4 22M6 5h12M6 19h12M9 9h6M9 15h6',
 settings:'M4 6h16M4 12h16M4 18h16M8 4v4M16 10v4M8 16v4',
 map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
 next:'M9 5l7 7-7 7',run:'M4 5l7 7-7 7M13 5l7 7-7 7',
 flask:'M8 3h8M10 3v7l-6 9 1 2h14l1-2-6-9V3M7 15h10',
 book:'M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3zM12 6v15',
 pause:'M6 4h3v16H6zM15 4h3v16h-3z',
 zoom:'M20.5 20.5L16 16M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0M7 10.5h7M10.5 7v7',
 out:'M4 9h5V4M15 4v5h5M4 15h5v5M15 20v-5h5',
 star:'M12 2l3 6.5 7 .8-5.1 5 1.4 7L12 18l-6.3 3.3 1.4-7-5.1-5 7-.8z',
 close:'M5 5l14 14M19 5L5 19',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 surge:'M14 2L4 14h7l-1 8 10-13h-7z',
 golem:'M8 4l4-2 4 2v5l-4 2-4-2zM7 10l5 3 5-3 4 2 1 8-4 1-2-5v6H8v-6l-2 5-4-1 1-8z',
 penetration:'M4 5v14M13 5v14M2 12h19m-4-4 4 4-4 4',
 multishot:'M12 21V3m-3 3 3-3 3 3M12 21 3 8m0 5V8h5m4 13 9-13m-5 0h5v5',
 hunt:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M12 1v6M12 17v6M1 12h6M17 12h6',
 feed:'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13M9 14q-1 3 2 4',
 shell:'M12 2l8 4v6q-1 6-8 10-7-4-8-10V6zM12 7v10',
 cloud:'M6 19a4 4 0 1 1 0-8 6 6 0 0 1 12-2 5 5 0 0 1 0 10zM10 14h4',
 swift:'M2 8h7M4 12h3M2 16h7M13 4l8 8-8 8m-2-12 4 4-4 4',
 reach:'M3 21C3 11 7 5 13 3C7 8 6 14 6 18ZM10 21C10 12 14 6 21 5C15 9 14 14 13 18ZM17 21q0-6 5-10',
 siphon:'M4 7l4 7 2-5m4 0 2 5 4-7M3 4q9 5 18 0M12 14q-5 6 0 8 5-2 0-8Z',
 regen:'M20 9a8 8 0 1 0-2 9M20 4v5h-5M8 12h8m-4-4v8',
 rupture:'M7 3l3 5 5-6v7l7-1-6 5 5 6-8-2-4 5-1-7-6-2 5-3-4-4',
 arc:'M13 2 7 13h5l-1 9 6-12h-5zM5 6 2 9l3 2-3 4m17-2 3 2-3 3',
 spring:'M2 20h5m-2-4h4m-5-4h3M5 8Q13-2 21 15m-6-3 6 3 1-6M10 8l3 1-1-3',
 cinder:'M12 2c1 6-5 6-4 11L5 9C0 21 13 26 19 18q3-5-2-11l-1 4q0-6-4-9ZM10 21q-2-3 3-7 3 5 0 7',
 scrap:'M5 3h4l2 4-4 4-4-2V5M8 11l11 10 2-2L11 8m4-3a5 5 0 0 1 6 6M10 16l-5 5-2-2 5-5',
 howl:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
 frost:'M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3 7l18 10M3 17 21 7M3 10l4-1-1-4M21 14l-4 1 1 4M6 19l1-4-4-1M18 5l-1 4 4 1',
 medic:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
 shield:'M12 2 3 6v5q0 6 9 11 9-5 9-11V6ZM8 9l4-2 4 2m-8 5 4-2 4 2',
 ricochet:'M3 20 13 5l7 11m-6-1 6 1 1-6M3 4h5m10 0h3',
 dash:'M2 6h8l-2 4H4m-2 8h6l2-4H5M14 4l8 8-8 8h-4l6-8-6-8Z',
 thorns:'M3 21 15 9l5-6 1 7-6-1M8 16l-5-2 7-4m3 1-2-3 4-6m-3 11 3 2-1 6m3-10 4 3-3 1',
 blast:'M12 2l2 7 5-4-3 6 6 1-6 2 3 5-5-3-2 6-2-6-5 3 3-5-6-2 6-1-3-6 5 4ZM12 12h.1',
 command:'M5 6h12l2 3v12H5ZM7 6V2m8 4V4m-6 7h6m-6 5h2m4 0h.1M20 2q2 2 2 5',
 wire:'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4M6 7l12 10M6 17 18 7m-6 2a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
 reflex:'M2 13Q12-1 22 13 12 27 2 13Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM5 4l1 2m6-4v2m7 0-1 2',
 shrapnel:'M4 3l7 4 5-5-1 7 7 2-6 3 3 7-8-4-5 5 1-7-5-3 5-3ZM10 12h3',
 fuse:'M4 14a8 8 0 1 0 16 0 8 8 0 1 0-16 0ZM9 2h6m-3 0v4m0 4v4l4 2m2-8 2-2',
 stimulant:'M4 15 15 4l5 5L9 20ZM2 22l5-5M12 3l9 9M21 3l-4 4M19 1l4 4M7 12l2 2m1-5 2 2',
 focus:'M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0ZM12 1v6m0 10v6M1 12h6m10 0h6m-11 0h.1',
 pierce:'M5 14 14 5l7-2-2 7-9 9ZM8 11l5 5M3 17l4 4m-5 1 2-2',
 napalm:'M8 3q1 5-3 9a8 8 0 0 0 15 2q1-8-7-12l-1 8ZM9 20q-1-4 4-7 4 6 0 8',
 bellows:'M2 10h4l14-5v14L6 14H2Zm5-1v6m4-7v8m4-9v10m5-9h2m-2 8h2',
 steam:'M4 20h16M6 16Q2 13 6 10T6 4m6 11q-4-3 0-6t0-6m6 13q-4-3 0-6t0-6',
 shatter:'M3 7l7-4-2 6 3 2-4 2 1 6-5-3ZM15 4l6 4v8l-8 5 3-7-3-3 4-2Z',
 plague:'M10 4 8 2m6 2 2-2M5 8 2 7m17 1 3-1M4 14l-2 2m18-2 2 2M9 20l-1 2m7-2 1 2M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0ZM9 10h1m4 2h1m-5 3h1',
 smash:'m5 3 8 1 2 7-7 3-6-5Zm9 5 7 6M2 20h5l2-2 4 4 3-3h6M4 15l-2-1m17 3 3-1',
 curse:'M2 10q10-13 20 0-10 13-20 0Zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0ZM8 19l4 3 4-3',
 infinity:'M12 12C9 8 8 6 5 7c-5 1-4 10 1 10 4 0 8-10 12-10 5 0 6 9 1 10-3 1-5-2-7-5'
};
const bladeMark='M4 20l5-5m-3-3 6 6M9 13l9-10 3-1-1 4-9 9';
const hookMark='M4 20C20 16 22 3 14 3c-5 0-5 7-2 7 3 0 3-3 2-4M7 18C22 7 7 13 5 8';
Object.assign(signs,{cqc:bladeMark,edge:bladeMark,lunge:signs.run,parry:signs.shield,skewer:signs.pierce,arcblade:bladeMark,flurry:bladeMark,bladeguard:signs.shield,
  gorge:signs.siphon,barbed:hookMark,strangle:hookMark,tendril:hookMark,constrict:hookMark,pin:signs.frost,mender:signs.medic,suppress:signs.heavy||signs.ricochet});
Object.assign(signs,{fortify:signs.shield,standard:signs.medal,inspire:signs.surge,rally:signs.run,
  gullet:signs.venom,digest:signs.feed,commander:signs.medal,bleed:signs.feed});
function svg(k){
 return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="'+(k==='star'||k==='pause'?'currentColor':'none')+'" aria-hidden="true"><path d="'+(signs[k]||signs.dna)+'"/></svg>'
}
const icon=k=>'<i>'+svg(k)+'</i>';
document.querySelectorAll('i[data-i]').forEach(el=>el.innerHTML=svg(el.dataset.i));
const pad=n=>String(n).padStart(2,'0'),clock=n=>pad(Math.floor(n/60))+':'+pad(Math.floor(n%60));
const stars=n=>[1,2,3].map(i=>'<i class="'+(n>=i?'lit':'')+'">'+svg('star')+'</i>').join('');
const key='outbreak-protocol-v96',sound=new SoundTrack(),cv=$('cv');
const data={dna:0,rank:[0,0,0,0,0,0],stage:0,best:0,record:0,music:true,fx:true,trueSize:false,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,tier:{shell:0,pace:0,cloud:0,pulse:0}};
let persistent=true;
try{
  const saved=JSON.parse(localStorage.getItem(key)||'null');
  if(saved&&Array.isArray(saved.rank)&&saved.rank.length===6&&saved.tier){
    for(let k in data)if(typeof saved[k]===typeof data[k]&&k!=='tier')data[k]=saved[k];
    for(let k in data.tier)data.tier[k]=clamp(saved.tier[k]|0,0,4);
    data.stage=clamp(data.stage|0,0,6);
  }
}catch{persistent=false}
function save(){try{localStorage.setItem(key,JSON.stringify(data))}catch{persistent=false}}
function settings(){
  sound.configure(data);document.body.classList.toggle('reduced',data.reduced);
  if(b)b.trueSize=data.trueSize;
}
for(let i=0;i<26;i++){
  const el=document.createElement('span');
  el.style.cssText='left:'+Math.random()*100+'%;animation-delay:-'+Math.random()*13+'s;animation-duration:'+(6+Math.random()*15)+'s';
  $('ashes').append(el);
}
let b=null,v=null,aim=null,command='',speed=1,screen='',last=0,acc=0,lastHUD=0,toastUntil=0,toastColor=GREEN;
let result=null,seed=0,modalFocus=null;
const upgrades=[
 ['shell','shell','Horde armour','+13% base horde health per rank.'],
 ['pace','run','Fast twitch','+6% Leaper speed and +6% bite rate for other zombies per rank.'],
 ['cloud','cloud','Wide release','+8 range for your opening cloud.'],
 ['pulse','surge','Catalyst','Cut Frenzy by 1s and Wither by 1.5s per rank.']
];
const groupEffects=[
 ['mist','cloud','Dense mist','Recharge Wither and make its first target easier to select.'],
 ['leech','feed','Leech','Each bite restores 10% of HP taken, up to 46 HP.'],
 ['rush','run','Stampede','Speed up Leapers and other zombies’ bites. Recharge Frenzy.'],
 ['overcharge','arc','Overcharge','Recharge Frenzy and shock mercs within 132 of a zombie.'],
 ['rescue','medic','Second wind','Recharge Blood Golem. Its arrival heals nearby allies.'],
 ['winter','frost','Cold front','Recharge Wither and chill its host.']
];
const schoolGlyph={blood:'feed',unholy:'bio',frost:'frost'};
const schoolText={
  blood:'Health, life steal and protection',
  unholy:'Toxins, decay and death effects',
  frost:'Speed, bite damage and slowing attacks'
};
const evolutionInk=id=>evolutionSchools[schoolOf(id)].color;
const bonusColors=Object.fromEntries(groupEffects.map(([id])=>[id,evolutionInk(id)]));
function schoolGuide(team){
  return Object.entries(evolutionSchools).map(([key,school])=>{
    const cards=team?school.bonuses:school.ids;
    const heading='<div class="schoolHeading" style="--ink:'+school.color+'">'+icon(schoolGlyph[key])+'<strong>'+school.name+'</strong><span>'+schoolText[key]+'</span></div>';
    return heading+cards.map(id=>{
      if(team){
        const [,glyph,name,desc]=groupEffects.find(row=>row[0]===id);
        return intel(glyph,name,school.color,desc);
      }
      const [name,glyph,,desc,limit]=evolutionCards[id];
      return intel(glyph,name,school.color,desc+(limit>1?' Up to '+limit+' ranks.':''));
    }).join('');
  }).join('');
}
const bonusMoves={overcharge:'frenzy',rush:'frenzy',rescue:'golem',winter:'wither',mist:'wither'};
const cost=k=>35+35*data.tier[k];
function homeUI(){
  let i=data.stage;
  $('mode').textContent=i===6?'Endless  /  Best wave '+pad(data.best):'Campaign / '+pad(i+1)+' of 06';
  $('sector').textContent=sectors[i][1];$('stars').innerHTML=i===6?icon('infinity'):stars(data.rank[i]);
  $('startLabel').textContent=i===6?'Start lockdown':'Start outbreak';
  $('bank').textContent=data.dna;$('flag').className=upgrades.some(([k])=>cost(k)<=data.dna&&data.tier[k]<4)?'active':'';
}
function scene(){
  sound.scene(document.hidden?'hidden':!b?'menu':b.done?'end':screen?'pause':b.started?'battle':'plan');
}
function close(){
  $('game').inert=false;screen='';$('shade').hidden=true;last=0;acc=0;scene();
  if(modalFocus&&modalFocus.isConnected)modalFocus.focus({preventScroll:true});
  modalFocus=null;
}
function home(){
  touches.clear();press=null;b=v=result=aim=null;command='';$('game').hidden=true;$('home').hidden=false;homeUI();close();
}
function button(a,label,style='secondary'){
  return '<button data-a="'+a+'" class="'+style+'">'+label+'</button>'
}
function panel(k,eyebrow,title,body,canClose=true){
  if(!screen)modalFocus=document.activeElement;
  touches.clear();press=null;screen=k;scene();$('shade').hidden=false;
  $('game').inert=k==='evolution';
  $('dialog').classList.toggle('evoPanel',k==='evolution');
  $('dialog').classList.toggle('mercPanel',k==='mercs');
  $('dialog').innerHTML='<div class="title"><div class="grow"><div class="over">'+eyebrow+'</div><h2 id="heading">'+title+'</h2></div>'+(canClose?'<button class="square" aria-label="Close" data-a="close">'+icon('close')+'</button>':'')+'</div><div class="content">'+body+'</div>';
  if(k==='evolution'){
    // Keep keyboard navigation accessible without preselecting a school.
    const heading=$('heading');heading.tabIndex=-1;heading.focus({preventScroll:true});
  }else $('dialog').querySelector('button')?.focus({preventScroll:true});
}
function levels(){
  let html=sectors.map((r,i)=>{
    let lock=i>0&&i!==6&&!data.rank[i-1];
    const goal=campaignGoals(i);
    const medals=i===6?'Mech every 5 waves':'★ '+goal.seconds+'s or less · ★ Lose ≤ '+goal.losses;
    return '<button class="tile '+(i===data.stage?'active':'')+'" data-a="level-'+i+'" '+(lock?'disabled':'')+'><span class="num">'+(i===6?icon('infinity'):pad(i+1))+'</span><div class="left grow"><strong>'+r[1]+'</strong><small>'+(i===6?'Endless · wave '+pad(data.best):r[4]+' mercs · radio '+r[5]+'s')+'</small><small class="goals">'+medals+'</small></div>'+(lock?icon('lock'):i===6?icon('next'):'<div class="stars">'+stars(data.rank[i])+'</div>')+'</button>'
  }).join('');
  panel('sectors','Campaign + endless','Choose sector',html);
}
function lab(){
  panel('lab',data.dna+' DNA available','Mutation lab','<p>Upgrade the entire horde for future outbreaks. Earn DNA from conversions and cleared sectors.</p>'+upgrades.map(([k,s,title,copy])=>{
    const lv=data.tier[k],c=cost(k);
    return '<button class="skill" data-a="buy-'+k+'" '+(lv>=4||data.dna<c?'disabled':'')+'>'+icon(s)+'<div class="left"><strong>'+title+'</strong><p>'+copy+'</p><div class="pips">'+[0,1,2,3].map(i=>'<b class="'+(i<lv?'full':'')+'"></b>').join('')+'</div></div><span>'+(lv===4?'MAX':c+' DNA')+'</span></button>';
  }).join('')+button('close','Done','secondary'));
}
function intel(k,name,color,desc){
  return '<div class="intel" style="--ink:'+color+'">'+icon(k)+'<div><strong>'+name+'</strong><p>'+desc+'</p></div></div>';
}
const portraitCanvas='<canvas width="156" height="156" aria-hidden="true"></canvas>';
const mechBrief='A different Mech lands every five waves. Siege, Inferno, Cryo, Harvester and Titan lead the first 25. Elites combine systems from wave 30. Apocalypse brings all five every 50 waves. It starts at the wave level, then draws in all unclaimed packs. Each ordinary pack adds 1★. Gold packs give all their stars and equipment. Each kill of a regular zombie adds its full level, minimum 1★. Essence stays put. Its shield lasts five seconds. It fires within 240 units and seeks fresh packs when it has no shot.';
const gearBrief='When a Mech falls, its full level and every inherited kit are split across five gold packs. A kit keeps its weapon, ability and ammo together. With two kits, two packs carry gear and three carry stars only. An unequipped Mech arrives with five sealed starter kits. Tap the boss meter to inspect each drop.';
const ammoBrief='Duplicate kits stack. Penetration hits a zombie behind the target. Ricochet bounces to another zombie. Both effects can combine. The next Mech absorbs any unclaimed packs when it lands. Mercs lose their gear when they turn. Packs and essence never expire.';
const masteryBrief='Mercs unlock masteries at 4★ and 8★. Zombies unlock them at 3★ and 7★. Masteries trigger automatically with an enemy in sight and an ally or second enemy nearby.';
const abilityRanks='Each star adds 10% of the base power and size of every unlocked ability, even between picks. A 5★ fighter gets 150%, a 10★ fighter gets 200%. Repeated picks still add a separate 10% per extra rank. Armour stops at 99%.';
const mercBrief='Each merc rolls a personal upgrade at 1★, 2★, 4★, 8★, 16★ and every doubling after that. The first three upgrades are distinct. Commanders, Gunners, Scouts and Medics can also roll Ricochet, Penetration and Multishot. CQC fighters roll sword techniques. '+abilityRanks;
const golemBrief='Tap once to summon beside the highest-level zombie. The Golem draws fire from Mercs and Mechs within 180 units in sight. Each zombie within 145 units in sight heals by the HP the golem actually loses. It takes the highest living zombie’s level and keeps it. Only one golem can be active. It drops no essence and awards no stars.';
const witherBrief='Tap Wither, then a merc. The virus deals 100% of the target’s maximum HP over five seconds. If its host falls while infected, it jumps to the nearest eligible merc. Each jump deals 20% less than the previous one, starting at 80%, then 64%.';
const bossBrief='At 70% HP the Mech enters Assault and deploys repair drones. Hit it to break them. At 35% it enters Meltdown. Bait attacks with the Golem, then use Frenzy when the vents open for 3s of +50% damage. Red zones show incoming attacks. The Mech can resist its most frequent damage type for 4s.';
const victoryBrief='Each Mech kill grants 5 DNA, cuts command waits by 5s and starts a 10s Blood Moon (+25% bite damage, +15% attack and movement speed). Each boss also grants a stacking run bonus to health, damage or speed. Every fifth boss offers a legendary mutation.';
const lordBrief='The first school with three picks becomes your Lord form. One of each first makes a Death Lord. At six matching picks, or two of each for Death, the form ascends. Only earned milestones count.';
const mechGuide=()=>'<article class="mechGuide">'+portraitCanvas+'<small>Lockdown · Boss</small><strong>Mech variants</strong><p>'+mechBrief+'</p><p>'+bossBrief+'</p><p>'+victoryBrief+'</p></article>';
const classOrder=playableKinds;
function recruits(targets){
  return classOrder.map(k=>{
    const count=targets.filter(u=>u.kind===k).length;
    if(!count)return '';
    return count+' '+roles[k].form+(count===1?'':k==='medic'?'es':'s');
  }).filter(Boolean).join(' · ');
}
const thrallBrief='Each Witch can keep two Thralls alive, with a limit of ten on the field. These basic zombies drop 1★ essence when they die. Killing a Thrall awards no stars, even if it has levelled up. From 8★, mercs can target the summoning Witch instead when she is in sight and in range.';
const necroticBrief='A Witch can turn nearby essence into a necrotic pool. Zombies inside recover HP. Mercs in the pool take damage, slow down and deal less damage. The Witch spends the essence and gains no star from it.';
const radioBrief='Medics call reinforcements. Drop the marked Medic to zero HP during the three-second countdown to cancel the wave. With no Medic, the radio calls backup automatically.';
const formName=u=>u.golem?'Blood Golem':u.summoned?'Thrall':roles[u.kind].form;
function classCard(kind){
  const role=roles[kind];
  const side=(team,name,desc)=>'<div>'+portraitCanvas+'<strong>'+name+'</strong><p>'+desc+
    '</p><small>2★ '+signatures[kind][team].name+'</small></div>';
  const pair=(label,keys,catalog,color)=>'<p style="--gene:'+color+'"><b>'+label+'</b><span>'+keys.map(k=>catalog[k][0]).join(' · ')+'</span></p>';
  return '<article class="classCard" style="--ink:'+role.color+'"><div class="pair">'+side('merc',role.merc,role.weapon)+
    '<div class="turnArrow">'+icon('run')+'<small>5s</small></div>'+side('zombie',role.form,role.power)+
    '</div><div class="genes">'+pair('Merc skills',[...role.specs,fieldSkills[kind]],specialties,GOLD)+
    pair('Mutations',role.mutations,traits,role.color)+pair('Genes',role.genes,classGenes,role.color)+'</div></article>';
}
function classGuide(kind,merc){
  const role=roles[kind];
  const group=(label,keys,catalog)=>'<div class="catalogTitle">'+label+'</div>'+
    keys.map(k=>intel(catalog===classGenes?'dna':k,...catalog[k])).join('');
  const heading=merc?role.merc:role.form;
  const origin=merc?'Turns into '+role.form:'Former '+role.merc;
  const contents=merc?group('Random milestone upgrades',mercOptions(kind),specialties):
    group('Starter trait · Optional trait',role.mutations,traits)+group('Genes · Every two stars',role.genes,classGenes);
  return '<details class="unitRow classGuide" style="--ink:'+role.color+'"'+(kind===classOrder[0]?' open':'')+'>'+
    '<summary>'+portraitCanvas+'<div class="grow"><strong>'+heading+'</strong><small>'+origin+'</small></div>'+icon('next')+'</summary>'+
    '<p>'+(merc?role.weapon:role.power)+'</p>'+passiveSummary(kind,merc?'merc':'zombie')+signaturePanel(kind,merc?'merc':'zombie')+masteryPanel(kind,merc?'merc':'zombie')+contents+'</details>';
}
function guide(part='basics'){
  const tabs={basics:'Basics',classes:'Classes',mutations:'Traits',mercs:'Mercs',bonuses:'Bonuses'};
  const items=entries=>entries.map(([h,d])=>'<div class="briefing"><strong>'+h+'</strong><p>'+d+'</p></div>').join('');
  let html='<div class="tabs">'+Object.entries(tabs).map(([k,name])=>'<button data-a="guide-'+k+'" aria-pressed="'+(part===k)+'">'+name+'</button>').join('')+'</div>';
  if(part==='basics'){
    html+=items([
    ['Deploy the cloud','Aim for as many green rings as possible. Every 0.2s for four seconds, the opening cloud takes 100% of each exposed merc’s maximum HP, regardless of stars or armour. Walls, closed doors and spawn shields block it.'],
    ['Wear them down','Gas and bites drain HP. Mercs keep fighting until their HP runs out. At zero they drop a 1★ pack and start turning. Five seconds later they join your horde. Turn every merc to win.'],
    ['Pick your first recruits','Gunners become Brutes, Scouts become Leapers, Medics become Witches and CQC fighters become Abominations. Open Classes for details.'],
    ['Thralls',thrallBrief],
    ['Necrotic pools',necroticBrief],
    ['Earning stars','A merc who kills a Brute, Leaper, Witch, Consumer or Abomination gains the zombie’s full star level, with a minimum of 1★. A 3★ merc killing a 20★ zombie becomes 23★. Siege Mechs earn the same bounty as Mercs. Zombies earn 1★ per kill. Thralls and golems award no kill stars. Each ordinary pack or essence pickup gives 1★. Gold packs award their marked stars.'],
    ['Merc upgrades',mercBrief],
    ['Merc and mech packs',gearBrief],
    ['Ammo upgrades',ammoBrief],
    ['Turning teammates','Mercs back away from visible teammates during the five-second turn. They avoid nearby loot until the danger passes and keep firing at active zombies.'],
    ['Scout the gear','Look for gold packs after a mech falls. Tap Mercs to see pack locations, upgrades and equipment.'],
    ['Class masteries',masteryBrief],
    ['Combat stars','Each star adds 10% of base damage, attack rate, class power and size. Health grows with damage and attack rate together. Each class gains a different amount. Merc training adds health and primary weapon power as the horde evolves. See Mercs for final stats.'],
    ['Top LVL','The side counter shows the highest level among active zombies and regular mercs. Mechs and mercs that are turning are excluded. A dash means nobody is active. Zero means the highest fighter is unranked.'],
    ['Armour','Heavy Gunners and Brutes start with 14% base armour. Everyone else starts at 5%. Each star adds 10% of that starting value. At 10★ the two rates are 28% and 10%.'],
    ['Why 99%?','Combined damage reduction stops at 99% so even a veteran can fall. Tap Horde or Mercs for current protection, including active bonuses. Spawn shields briefly block all damage.'],
    ['Faster attacks','Each star adds 10% of the base firing or biting rate and 10% of the base ability recharge rate. A 10★ fighter attacks twice as often and recharges in half the time. Your horde commands keep their own timers.'],
    ['Lockdown','Endless waves start with six reinforcements. Each wave brings 10% more, rounded to whole troops, before Medic bonuses. Reinforcements arrive as one group. If the gates or arena fill up, the Mercs who enter split the remaining recruits’ stars. Each skipped 0★ recruit contributes 1★. Every fifth wave adds an elite leader and a boss.'],
    ])+mechGuide()+items([
    ['Three-second shield','A cyan ring counts down from the moment a zombie turns or reinforcements arrive at the doors. Protected units can pass through enemies and collect packs or essence. Allies and walls still block them. They can’t attack, use combat abilities or take damage until the ring expires.'],
    ['Gas damage','When a Brute or a zombie with Death cloud dies, each star adds 10% of the base gas radius, damage per pulse and duration. Mercs can retreat from the cloud.'],
    ['Command the horde','Hunt pursues mercs. Switch to Feed to collect green essence before hunting. Pinch to zoom or drag while zoomed.'],
    ['Horde movement','Leapers bite quickly and vault over obstacles and units. Brutes and Witches start at 75% of their former class’s speed. Pick Run speed to increase it. Snares still slow them. Mercs fall back in short bursts to fire.'],
    ['Blood Golem',golemBrief],
    ['Frenzy','For four seconds, all zombies move and attack 60% faster. Use it to close a gap or overwhelm a formation.'],
    ['Wither',witherBrief],
    ['Stop the call',radioBrief],
    ['Lord forms',lordBrief],
    ['Boss tactics',bossBrief],['Boss rewards',victoryBrief],
    ['Shared evolution','Choose one of three abilities at 1★, 2★, 4★, 8★, 16★ and every doubling after that. Each zombie unlocks the same choices at those stars. Named class powers activate only on the matching form. Tap Horde to see your next milestone.'],
    ['Three schools','Blood grows crimson fangs and restores health. Unholy adds green sacs and toxin attacks. Frost grows blue blades for speed and damage. Mix schools to combine their features.'],
    ['Upgrade previews','Each choice shows the leading zombie’s current and upgraded stats. Other zombies use their own class and level. '+abilityRanks],
    ['Veteran armour','After 100★, extra passive zombie defences have less effect as base armour approaches 99%. Shields absorb damage after armour.'],
    ['Crossfire','From 9★, mercs within 96 units of a visible teammate gain up to 6% more primary damage and focus on zombies at 40% HP or less. Split them up or break their line of sight.'],
    ['Crowd control','Unshielded units block each other on foot. Flank a crowded door or send Leapers over the front line. Mechs need more room. Large veterans keep the same footprint as recruits.'],
    ['Even fights','At equal stars, clear firing lanes favour mercs. Summon a Blood Golem to absorb incoming fire. Watch out for mercs carrying extra weapons.'],
    ['Veteran size','Larger zombies can bite farther, up to a limit. They need a clear line of sight to bite. Open Horde or Mercs and tap a fighter to compare sizes. Map figures stop growing at 2× to keep corridors visible. Full-size veterans in Settings shows their full growth without changing bite reach.'],
    ['Class signatures','At 2★ each class gains a signature ability. It triggers automatically on attack when it has a suitable target. Mercs unlock elite effects at 4★ and zombies at 5★. A signature’s base cooldown is 5s. At 10★ it takes 2.5s. Tap Mercs or Horde to check cooldowns.'],
    ['Conversion chains','Turn another merc within 4s to grow your chain. Every third turn in the chain awards 1 DNA and cuts 2s from both Wither and Frenzy cooldowns.'],
    ['Keeping stars','A turning merc keeps every star. A 200★ merc becomes a 200★ zombie and inherits every ability already chosen through 200★. Choose only the missing milestones. Merc equipment is lost. Each essence puddle gives 1★ and heals up to 42 HP.'],
    ['Campaign medals','Clear the sector for one star. Earn two more independently for speed and low losses. Check the sector list for your targets. Later sectors allow more time and losses.'],
    ['Endless survival','Reinforcements keep coming in Lockdown, even without a caller. Between waves, surplus zombies beyond the strongest 32 leave the field. End the run from Pause to bank DNA.']
    ]);
  }else if(part==='classes'){
    html+='<p>Turn one of five merc classes to recruit its zombie form. Each keeps every star and gains new traits in place of merc skills and gear. Open <b>Mercs</b> or <b>Traits</b> for each form’s abilities.</p>';
    html+=classOrder.map(classCard).join('')+items([['Witch summons',thrallBrief],['Necrotic pools',necroticBrief]]);
  }else if(part==='mutations'){
    html+='<p>Earn 1★ per kill or essence puddle. Combat pauses at 1★, 2★, 4★, 8★, 16★ and every doubling after that. Choose one ability for the whole run at each milestone. Other zombies inherit it at that star, even when they turn at a higher level.</p>'+
      '<p>The portraits preview how each choice changes your zombie. Mix schools or keep strengthening one. '+abilityRanks+' Each converted form starts with one trait and one gene. The two class genes alternate every two stars.</p><p>'+masteryBrief+'</p>';
    html+='<div class="catalogTitle">Lord forms</div><p>'+lordBrief+'</p>'+
      Object.entries(lordInfo).map(([key,[title,desc]])=>intel('medal',title,evolutionSchools[key]?.color||'#df9bff',desc)).join('')+schoolGuide(false);
    html+='<div class="catalogTitle">Class traits</div>'+classOrder.map(kind=>classGuide(kind,false)).join('');
    html+=items([['Witch summons',thrallBrief],['Necrotic pools',necroticBrief]]);
  }else if(part==='mercs'){
    html+='<p>Mercs earn the defeated zombie’s stars (minimum 1★) and 1★ per ordinary pack. Gold packs give their marked stars. Thrall kills award 0★. '+mercBrief+' Figures below show base effects before star bonuses.</p>';
    html+=classOrder.map(kind=>classGuide(kind,true)).join('');
    html+='<div class="catalogTitle">Countermeasures</div>';
    html+=items([
    ['Heavy Gunner','Break line of sight to avoid machine gun fire. Use Frenzy to cross the blast zone quickly. A Gunner drops one last grenade at zero HP. Stars increase blast size, damage and burn duration.'],
    ['CQC','Sword fighters rush into close combat. Pull one away from its allies before it can cut through a crowd.'],
    ['Scout','A Scout backs up to the edge of rifle range. Use cover to get close to a Scout. A frost trap damages and slows the horde, so spread out or lead the Scout away from the trap.'],
    ['Medic','Separate Medics from their squad to cut off healing. An area heal can restore several wounded allies at once.'],
    ['Commander','Wither a Commander to remove its aura. The resulting Consumer absorbs the stars of zombies it touches, including Thralls. Other Consumers and Blood Golems are safe.'],
    ['Radio calls',radioBrief+' At 3★ or higher a Medic with '+specialties.command[0]+' can call extra troops.']
    ]);
    html+='<p>'+masteryBrief+'</p>'+packCatalogue()+mechGuide();
  }else{
    html+='<p>Turn seven mercs to choose one of three horde bonuses for the rest of the run. The bonus applies immediately to every zombie and costs no milestone. Tap Horde to see the active bonus.</p>';
    html+=schoolGuide(true)+'<div class="catalogTitle">Boss rewards</div><p>'+victoryBrief+'</p>'+
      Object.values(legendaryInfo).map(([title,desc,k])=>intel(k,title,GOLD,desc)).join('');
  }
  panel('guide','Outbreak Protocol / v133','Field guide',html+button('close','Understood','attack'));
  portraits([{boss:true,team:'merc',kind:'heavy',max:1}],'.mechGuide canvas');
  if(part==='classes'){
    const pairs=classOrder.flatMap(kind=>['merc','zombie'].map(team=>({team,kind,max:1})));
    portraits(pairs,'.pair canvas');
  }else if(part==='mutations'||part==='mercs'){
    const team=part==='mercs'?'merc':'zombie';
    portraits(classOrder.map(kind=>({team,kind,max:1})),'.classGuide canvas');
  }
}
function options(){
  const opts=[['music','Music'],['fx','Sound effects'],['reduced','Reduced motion'],['trueSize','Full-size veterans']];
  const rows=opts.map(([k,label])=>'<div class="row"><span><strong>'+label+'</strong></span>'+
    '<button class="secondary '+(data[k]?'lime':'')+'" data-a="toggle-'+k+'" aria-pressed="'+data[k]+'" aria-label="'+label+'">'+(data[k]?'On':'Off')+'</button></div>').join('');
  const sizeHint=data.trueSize?'Fighters grow with every star. Large veterans may cover nearby units.':'Map figures grow up to 2×. Switch on to see a 200★ fighter at 21× size.';
  panel('settings','Outbreak Protocol / v133','Settings',rows+'<p>'+sizeHint+' Combat stays the same.</p><p>'+(persistent?'Progress is saved on this device.':'Storage is unavailable. Progress is temporary.')+'</p>'+button('privacy','Privacy & credits')+button('close','Done','attack'));
}
function privacy(){
  panel('privacy','Outbreak Protocol','Privacy policy','<p>Outbreak Protocol saves your settings, upgrades and mission records locally until you clear app storage or uninstall. The game has no network access. It collects and shares no personal data. There are no accounts, ads, trackers or analytics.</p><p>For privacy questions, use the developer contact on the game’s Google Play listing when available.</p><strong>Credits</strong><p>Original game and art developed for Cheyne Bennett with AI assistance. Oswald, Barlow Condensed and DM Mono are included under the SIL Open Font License.</p><details><summary>Font licences</summary>'+$('ofl').innerHTML+'</details>'+button('settings','Back to settings'));
}
const activeTimers={arc:'arcCD',spring:'springCD',cinder:'cinderCD',scrap:'scrapCD',howl:'howlCD',frost:'frostCD',shield:'guardCD',ricochet:'ricochetCD',dash:'dashCD'};
function tag(k,name,color){
  return '<span class="tag" style="--ink:'+color+'">'+icon(k)+name+'</span>';
}
const secondsLeft=t=>t<1?Math.max(1,Math.ceil(t*100-1e-7))/100+'s':Math.ceil(t*10-1e-7)/10+'s';
const displayRate=power=>Math.round(power*10)/10+'×';
function readyState(u,cd){
  if(u.protection>0)return cd>u.protection?'Cooldown '+secondsLeft(cd):'Locked';
  return cd>0?'Ready in '+secondsLeft(cd):'Ready';
}
const statNumber=n=>Math.round(n*100)/100;
function classPower(u,role){
  const color=u.golem?'#ff7685':u.summoned?GREEN:role.color;
  const perk=(k,name,state,desc)=>'<div class="perk classPower" style="--ink:'+color+'">'+icon(k)+'<b>'+name+'</b><small>'+state+'</small><p>'+desc+'</p></div>';
  let html;
  if(u.golem)return perk('golem','Blood Golem','0★ bounty',golemBrief);
  if(u.summoned)html=perk('bio','Witch summon','0★ bounty','Drops 1★ essence. Shares upgrades with the horde. Has no class genes, signature or masteries.');
  else if(u.kind==='commander'){
    const split=!canSplit(u)?'Needs 2★ + prey':Math.ceil(u.star/2)+'★ + '+Math.floor(u.star/2)+'★ on death';
    html=perk('feed','Devour',split,role.power+' '+(u.meals||0)+' devoured · '+(u.consumedStars||0)+'★ absorbed. Blood Golems are protected.');
  }
  else if(u.kind==='cqc'){
    const a=tentacleStats(u);
    html=perk('barbed','Tentacle',readyState(u,u.classCD),statNumber(a.range)+' reach · '+statNumber(a.stun)+'s stun · '+statNumber(a.damage)+' damage. Bodies and cover stop the pull. A Merc gets 3s of protection from further pulls after the stun.');
  }
  else if(u.kind==='heavy')html=perk('smash','Slam',readyState(u,u.classCD),role.power);
  else if(u.kind==='scout')html=perk('spring','Leap',u.leap?'Airborne':readyState(u,u.springCD),role.power);
  else html=perk('bio','Summon',readyState(u,u.summonCD),b.zeds.filter(z=>z.summoned&&z.witchId===u.id).length+' / 2 Thralls active. '+thrallBrief)+
    perk('curse','Necrotic pool',readyState(u,u.poolCD),necroticBrief+' Heals or damages '+statNumber(ranked(u,7))+' HP before armour every 0.5s.');
  const cloud=deathCloudStats(u);
  return html+(cloud?'<p><b>Death cloud</b> · '+statNumber(cloud.radius)+' radius · '+statNumber(cloud.damage)+' damage every 0.2s · '+statNumber(cloud.life)+'s duration</p>':'');
}
// Use the same two milestones for the field guide and the paused combat roster.
function signaturePanel(kind,team,u){
  const skill=signatures[kind][team],color=team==='merc'?GOLD:roles[kind].color;
  const rank=u?.star??2,locked=rank<2,tier=team==='merc'?4:5,elite=rank>=tier;
  const gap=n=>n===1?'1 star away':n+' stars away';
  const wait=u?.signatureCD||0;
  const recharge=secondsLeft(signatureCooldown(Math.max(2,rank)));
  let status='Cooldown '+recharge;
  if(u){
    if(locked)status=gap(2-rank);
    else if(u.protection>0)status=wait>u.protection?'Cooldown '+secondsLeft(wait):'Shield '+secondsLeft(u.protection);
    else status=wait>0?readyState(u,wait):'Ready · '+recharge+' cooldown';
  }
  const next=u?(elite?'Unlocked':gap(tier-rank)):'';
  const state=!u?'':locked?'locked':u.protection>0?'shielded':wait>0?'charging':'available';
  return '<div class="signature" style="--ink:'+color+'">'+
    '<div class="sigLine"><b>2★ Signature</b><small class="'+state+'">'+status+'</small></div>'+
    '<strong>'+skill.name+'</strong><p>'+skill.desc+'</p>'+
    '<div class="sigLine sigElite"><b>'+tier+'★ Elite</b><small class="'+(elite?'earned':'')+'">'+next+'</small></div><p>'+skill.elite+'</p></div>';
}
const packNumber=n=>String(Math.round(n*100)/100);
const stackLabel=(name,count)=>name+(count&&count!==1?' ×'+packNumber(count):'');
function mercRankText(u,k){
  const amp=abilityWeight(u,u.skills[k]),n=statNumber,p=showPercent,m=shotMods(u);
  const up='Rank '+u.skills[k]+' · '+p(amp)+' · ';
  switch(k){
    case 'ricochet':return up+p(ammoPower(k,m.ricochet)*amp)+' of the shot bounces up to '+n(m.ricRange)+' units.';
    case 'penetration':return up+p(ammoPower(k,m.penetration)*amp)+' damage up to '+n(m.penRange)+' units behind the target.';
    case 'multishot':return up+p(.4*amp)+' damage to a second target within '+n(m.multiRange)+' units.';
    case 'pierce':return up+'Beyond 144 units, allied attacks deal +'+p(m.markPower)+' damage for '+n(m.markDuration)+'s.';
    case 'inspire':return up+'Allies deal +'+p(commandStats(u).damage)+' damage.';
    case 'fortify':return up+'Allies block '+p(commandStats(u).guard)+' of incoming damage before the cap.';
    case 'rally':return up+'Allies attack '+p(commandStats(u).rate)+' faster.';
    case 'standard':return up+'Aura radius '+n(commandStats(u).range)+' · faster recovery from chills and slows.';
    case 'shield':return up+'Blocks '+p(Math.min(.99,.5*amp))+' of a bite, subject to the 99% armour cap. Recharges in '+n(6/amp)+'s.';
    case 'dash':return up+'Dash up to '+n(dashReach(u))+' units every '+n(6/amp)+'s. Ice prevents dashing.';
    case 'focus':return up+'Adds '+p(.23/3*amp)+' damage beyond 144 units. Maximum range '+n(mercRange(u))+'.';
    case 'fuse':case 'shrapnel':{
      const g=grenadeStats(u);
      return up+'Grenade hits for '+n(g.damage)+' at the centre with a radius of '+n(g.radius)+'.';
    }
    case 'medic':case 'stimulant':
      return up+'First aid reaches '+n(aidReach(u))+' units. Group heal restores '+n(ranked(u,18+(u.skills.medic?4:0))*medicStrength(u))+' HP within '+n(triageRadius(u))+' units.';
    case 'edge':return up+n(4*amp)+' extra blade damage before training.';
    case 'lunge':return up+n(55*amp)+' extra lunge reach.';
    case 'parry':return up+'Blocks '+p(Math.min(.99,.37*amp))+' of a bite within the 99% armour cap.';
    case 'arcblade':return up+'Sweeps for '+p(.55*amp)+' damage within '+n(58*amp)+' units.';
    case 'skewer':return up+'Thrusts for '+p(.60*amp)+' damage up to '+n(44*amp)+' units past the first victim.';
    case 'flurry':return up+'Adds a second hit for '+p(.18*amp)+' of sword damage.';
    case 'mender':return up+'Restores '+n(19*amp)+' HP within '+n(124*amp)+' units.';
    case 'pin':case 'suppress':return up+'Slows enemies for '+n((k==='pin'?1.15:.5)*amp)+'s within '+n((k==='pin'?46:67)*amp)+' units of impact.';
    case 'bladeguard':return up+'Intercept within '+n(112*amp)+' units. Block '+p(Math.min(.95,.6*amp))+' of the next bite for an ally.';
    case 'command':return up+'Faster pack retrieval. '+(u.star<3?'Extra troops unlock at 3★.':n(backupPower(u))+' extra troops per call on average. Fractions carry over.');
    default:return up+specialties[k][2];
  }
}
function abilityDetail(u,k,entry){
  const [name,color,desc]=entry;
  const gene=u.genes?.[k];
  const stack=gene||u.traits?.[k]||u.skills?.[k],timer=activeTimers[k],cd=u[timer];
  const state=gene?'Class gene':timer?readyState(u,cd):'Passive';
  return '<div class="perk" style="--ink:'+color+'">'+icon(gene?'dna':k)+'<b>'+stackLabel(name,stack)+'</b><small>'+state+'</small><p>'+(u.team==='merc'&&u.skills[k]?mercRankText(u,k):desc)+'</p></div>';
}
// Percentage boosts can leave a tiny fraction above a whole HP value.
const displayHP=n=>n>0?Math.max(1,Math.ceil(n-1e-8)):0;
const showPercent=ratio=>Math.round(ratio*1000)/10+'%';
function armourReadout(u){
  const total=mitigation(u);
  const reduction=Math.round(total*10000)/100+'%';
  const base=showPercent(u.kind==='heavy'&&!u.boss?armour(u.star,.14):rankResistance(u.star));
  const extra=[];
  if(u.traits?.shell)extra.push('Carapace');
  if(u.genes?.plate)extra.push('Bone plates');
  if(evo(u,'hide'))extra.push('Iron hide');
  if(u.team==='merc'&&u.ward>0)extra.push('Shield for the next hit');
  const sources=extra.length?base+' armour + '+extra.join(' + '):'Armour';
  const note=u.skills?.shield?' Bulwark can also block bites within the 99% cap.':'';
  const badge='<small class="rankResist" aria-label="'+reduction+' less damage before special defences">'+icon('shell')+'−'+reduction+'</small>';
  const details='<p class="rolePower" style="--ink:#ffd676"><b>'+sources+'</b> · '+reduction+' less damage'+(total>=.99?' (cap)':'')+'.'+note+'</p>';
  return {badge,details};
}
function rankDetails(u){
  const merc=u.team==='merc',power=strength(u.star),size=u.scale||power;
  const crossfire=merc?b.crossfire(u):0;
  const raw=(merc?(stats[u.kind][1]+(u.kind==='cqc'?4*rankWeight(u.skills.edge):0))*(u.firePower||1)*(1+crossfire):bitePower[u.kind]*veteranBite(u))*power;
  const hit=Math.round(raw*10)/10;
  const baseHP=merc?mercHealth(u.kind,0):hordeHealth(u.kind,0,b.tier.shell);
  const boost=showPercent(u.max/baseHP-1);
  const factor=Math.round(size*10)/10;
  // Use the same pose for both sizes. Keep the comparison proportional
  // even when a very large sprite would obscure the tactical map.
  const comparison='<div class="sizePair" style="--baseSize:'+(100/size)+'%" aria-label="Body size '+factor+' times base">'+
    '<div><img alt=""><small>0★</small></div><div><img alt=""><small>'+u.star+'★</small></div></div>';
  return '<div class="rankBonus">'+comparison+'<div class="rankValues">'+
    '<strong>'+factor+'× size</strong>'+
    '<span>+'+boost+' max HP</span>'+
    '<span>'+hit+' '+(merc?u.kind==='cqc'?'sword':'shot':'bite')+' damage</span><span>'+displayRate(power)+' class power</span>'+
    '<span>'+displayRate(power*(1+.12*effect(u,'fury'))*(!merc&&b.frenzy>0?1.6:1))+' '+(merc?'fire':'bite')+' rate</span><span>'+displayRate(power)+' ability recharge</span>'+
    (merc&&u.firePower>1?'<span>Training · +'+showPercent(u.firePower-1)+' firepower</span>':'')+
    (!merc&&veteranBite(u)>1?'<span>Veteran bite · +'+showPercent(veteranBite(u)-1)+'</span>':'')+
    (crossfire?'<span>Crossfire · +'+showPercent(crossfire)+' damage</span>':'')+
    (!merc&&u.boneHP>0?'<span>'+displayHP(u.boneHP)+' shield HP</span>':'')+
    (!merc&&u.biteRange?'<span>'+Math.round(u.biteRange)+' bite reach</span>':'')+
    '</div></div><p class="baseNote">Damage shown before combat modifiers. Ranked abilities show their current effects.</p>';
}
function unitRow(u,name,tags,info){
  const armour=armourReadout(u);
  const unlocked=!u.summoned&&masteries[u.kind][u.team].filter(m=>u.star>=m.star).length;
  if(unlocked)tags+=' '+tag('medal',unlocked===1?'1 mastery':'2 masteries',roles[u.kind].color);
  if(u.gear&&u.team==='merc')tags+=' '+tag('crate',kitLabel(u.gear),GOLD);
  if(u.mechGear)tags+=' '+tag('mech','Mech gear',GOLD);
  if(!u.summoned)info+=passiveSummary(u.kind,u.team)+signaturePanel(u.kind,u.team,u)+masteryPanel(u.kind,u.team,u);
  if(u.star>0&&!u.golem)info=rankDetails(u)+info;
  info=armour.details+equippedGear(u)+info;
  if(u.protection>0){
    const pickup=u.team==='merc'?'packs':'essence';
    tags=tag('shield','Protected '+secondsLeft(u.protection),ICE)+tags;
    info='<p class="rolePower" style="--ink:'+ICE+'">Can cross enemies and collect '+pickup+'. Combat abilities, attacks and damage are blocked until the shield expires.</p>'+info;
  }
  const bar='<span class="healthTrack"><span style="width:'+clamp(100*u.hp/u.max,0,100)+'%"></span></span>';
  const vitals='<div class="vitals"><small class="health">'+bar+displayHP(u.hp)+' / '+displayHP(u.max)+' HP</small>'+armour.badge+'</div>';
  return '<details class="unitRow"><summary>'+portraitCanvas+'<div class="grow"><div class="unitName"><strong>'+name+' #'+u.id+'</strong><span>'+icon('star')+u.star+'</span></div><div class="traitList">'+tags+'</div>'+vitals+'</div>'+icon('next')+'</summary>'+info+'</details>';
}
function portraits(units,selector='.unitRow canvas'){
  $('dialog').querySelectorAll(selector).forEach((canvas,i)=>{
    const ctx=canvas.getContext('2d'),u=units[i];
    const scale=u.boss?1.6:(u.team==='zombie'?{commander:1.72,heavy:1.74,cqc:1.74,medic:1.96,scout:2.2}:
      {commander:1.9,scout:1.7,cqc:1.55,heavy:1.79,medic:2.12})[u.kind]||1.9;
    ctx.translate(u.boss?78:73,78);ctx.scale(scale,scale);
    drawActor(ctx,{...u,x:0,y:0,scale:1,star:0,angle:u.boss ? .5 : 0,moving:false,flash:0,firing:0,hp:u.max},0,!!u.boss);
    const row=canvas.closest('details');
    if(row?.querySelector('.sizePair')){
      const compare=()=>{
        if(!row.open)return;
        const [base,now]=row.querySelectorAll('.sizePair img');
        now.src=canvas.toDataURL();
        if(u.hordeBonus||u.evolvedThrough||u.upgrades?.length||u.legends){
          const plain=canvas.cloneNode();
          const g=plain.getContext('2d');g.translate(73,78);g.scale(scale,scale);
          drawActor(g,{...u,x:0,y:0,scale:1,star:0,angle:0,moving:false,flash:0,firing:0,hp:u.max,skills:{},upgrades:[],evolutions:{},hordeBonus:null,portraitBase:true},0,true);
          base.src=plain.toDataURL();
        }else base.src=now.src;
        row.removeEventListener('toggle',compare);
      };
      row.addEventListener('toggle',compare);
    }
  });
}
function openingTargets(){
  return !b.started&&aim&&b.valid(aim)?b.covers(aim,b.startRadius):[];
}
const bossInbound=()=>b.endless&&b.call&&(b.wave+1)%5===0;
const killLabel=u=>u.kills+(u.kills===1?' kill':' kills');
const kitLabel=n=>n===0?'Stars only':n+(n===1?' kit':' kits');
const packLabel=n=>packNumber(n)+(n===1?' pack':' packs');
const itemIcons={rail:'rail',scatter:'scatter',tesla:'arc',cryo:'frost',mortar:'fuse',laser:'focus',
  pulse:'blast',repair:'medic',barrier:'shield',haste:'swift',disrupt:'wire',siphon:'siphon'};
function triggerState(u,remaining){
  if(!u)return '';
  if(u.protection>0&&u.protection>=remaining)return 'Shield '+secondsLeft(u.protection);
  return remaining>0?'Ready in '+secondsLeft(remaining):'Ready';
}
function upgradeCard(iconName,entry,label,status,cooldown,extra=''){
  return '<div class="upgradeCard" style="--accent:'+entry.color+'">'+icon(iconName)+
    '<div><div class="upgradeInfo"><b>'+label+'</b><small class="'+(status==='Ready'?'lime':'')+'">'+status+'</small></div>'+
    '<strong>'+entry.name+'</strong>'+extra+'<p>'+entry.desc+'</p>'+
    '<small>'+cooldown+' cooldown</small></div></div>';
}
function masteryPanel(kind,team,u){
  const color=team==='merc'?GOLD:roles[kind].color;
  return '<div class="masteryPanel">'+masteries[kind][team].map((entry,i)=>{
    const locked=u&&u.star<entry.star;
    const state=locked?'Locked':triggerState(u,u?.masteryCD?.[i]||0);
    const time=locked||!u?secondsLeft(entry.seconds)+' base':secondsLeft(interval(u,entry.seconds));
    return upgradeCard(locked?'lock':'medal',{...entry,color},entry.star+'★ Mastery',state,time);
  }).join('')+'</div>';
}
function gearItem(id,u){
  const weapon=packWeapons[id],entry=weapon||packAbilities[id];
  if(!entry)return '';
  const copies=u?.[weapon?'weapons':'abilities']?.[id]||1;
  const extra=copies>1?'<span class="itemExtra">×'+copies+' · +'+showPercent(itemPower(copies)-1)+' power</span>':'';
  const time=u?secondsLeft(interval(u,entry.seconds)):secondsLeft(entry.seconds)+' base';
  return upgradeCard(itemIcons[id]||'crate',entry,weapon?'Weapon':'Ability',triggerState(u,u?.gearCD?.[id]||0),time,extra);
}
function ammoList(counts,owner){
  if(!counts)return '';
  const badges=Object.entries(counts).map(([id,n])=>{
    const a=ammoTypes[id];
    return '<div class="ammoMod" style="--ink:'+a.color+'">'+icon(a.icon)+'<b>'+stackLabel(a.name,n)+'</b><small>'+showPercent(owner?gearPower(owner,id):ammoPower(id,n))+' hit</small></div>';
  }).join('');
  return badges?'<div class="ammoList">'+badges+'</div>':'';
}
function equippedGear(u){
  if(!u.gear||u.team!=='merc')return '';
  const items=Object.keys({...u.weapons,...u.abilities});
  if(!items.length)return '';
  return '<div class="gearList"><div class="kitTitle">'+icon('crate')+'Equipped gear<small>'+kitLabel(u.gear)+'</small></div>'+
    ammoList(u.ammo,u)+'<p class="baseNote">Base effects shown. Cooldowns include star bonuses.</p>'+
    items.map(id=>gearItem(id,u)).join('')+'</div>';
}
function gearPanel(title,subheading,content){
  return '<details class="packPanel"><summary>'+icon('crate')+'<div class="grow"><strong>'+title+'</strong><small>'+subheading+'</small></div>'+
    icon('next')+'</summary>'+content+'</details>';
}
function packCatalogue(){
  const ids=Object.keys({...packWeapons,...packAbilities});
  return gearPanel('Gold pack guide',Object.keys(packWeapons).length+' weapons · '+Object.keys(packAbilities).length+' abilities · 2 ammo upgrades',
    '<p>'+gearBrief+'</p>'+ammoList({penetration:1,ricochet:1})+'<p>'+ammoBrief+'</p>'+ids.map(id=>gearItem(id)).join(''));
}
function gearManifest(kits){
  // Keep named items together in each kit. Only identical triples stack.
  const rows=new Map();
  for(const kit of kits){
    const {weapon,ability,ammo}=kit,key=weapon+'/'+ability+'/'+ammo;
    if(rows.has(key))rows.get(key).count++;
    else rows.set(key,{weapon,ability,ammo,count:1});
  }
  return [...rows.values()].map(({weapon,ability,ammo,count})=>{
    const gun=packWeapons[weapon],skill=packAbilities[ability],mod=ammoTypes[ammo];
    return '<div class="kitItems">'+(count>1?'<strong>×'+count+' identical kits</strong>':'')+
      [[gun,itemIcons[weapon]],[skill,itemIcons[ability]],[mod,mod?.icon]].map(([e,i])=>e?
        '<span style="--ink:'+e.color+'">'+icon(i||'crate')+e.name+'</span>':'').join('')+'</div>';
  }).join('');
}
function packContents(p){
  if(!p.mechPack)return '<p>Merc pack · One star only</p>';
  const kits=p.kits??(p.weapon?[p]:[]);
  return '<div class="kitSummary">'+kitLabel(kits.length)+'</div>'+gearManifest(kits);
}
function splitPreview(u){
  const shares=mechDistribution(u),stock=u.carriedKits.length||u.reserveKits.length;
  return '<div class="splitPreview"><div class="kitTitle">'+icon('crate')+'If destroyed now<small>'+u.star+'★ · '+kitLabel(stock)+'</small></div>'+
    shares.map(({rank,kits},i)=>{
      const row='<span class="packIndex">'+pad(i+1)+'</span><b>'+rank+'★ · '+kitLabel(kits.length)+'</b>';
      return kits.length?'<details class="sharePreview"><summary>'+row+icon('next')+'</summary>'+gearManifest(kits)+'</details>':
        '<div class="sharePreview emptyShare">'+row+'</div>';
    }).join('')+'</div>';
}
function unclaimedPacks(){
  const packs=(b.packs||[]).filter(p=>!p.used&&p.life>0).sort((a,c)=>c.rank-a.rank||a.ready-c.ready);
  if(!packs.length)return '';
  const drops=packs.map(p=>{
    const x=clamp(Math.floor(p.x*3/b.f.W),0,2),y=clamp(Math.floor(p.y*3/b.f.H),0,2);
    const zone=['Top left','Top','Top right','Left','Centre','Right','Bottom left','Bottom','Bottom right'][y*3+x];
    const state=b.turningNear(p)?'Unsafe · turning nearby':p.ready>b.time?'Opens in '+secondsLeft(p.ready-b.time):'Ready · No expiry';
    const badge=p.mechPack?'<div class="mechLoot">'+icon('mech')+(p.shareCount?'Mech '+p.sourceRank+'★ · '+p.shareIndex+'/'+p.shareCount:'Mech pack')+' · Next Mech can absorb</div>':'';
    return '<div class="floorPack">'+badge+'<div class="kitTitle"><span class="packLocation" aria-hidden="true" style="--x:'+x+';--y:'+y+'"></span>'+
      zone+' · +'+p.rank+'★<small>'+state+'</small></div>'+packContents(p)+'</div>';
  }).join('');
  const salvage=packs.filter(p=>p.mechPack);
  return gearPanel(packs.length+' unclaimed '+(packs.length===1?'pack':'packs'),
    salvage.length?salvage.length+' mech · '+salvage.reduce((n,p)=>n+p.rank,0)+'★ · At risk on the next landing':'Tap for locations · 1★ each',drops);
}
function mechRow(u,open){
  const power=strength(u.star),damage=Math.round(120*power)/10;
  const armour=armourReadout(u);
  const status=u.protection>0?tag('shield','Shield '+secondsLeft(u.protection),ICE):tag('hunt','Vulnerable','#ff926b');
  const bar='<span class="healthTrack"><span style="width:'+clamp(100*u.hp/u.max,0,100)+'%"></span></span>';
  return '<details class="unitRow mechRow"'+(open?' open':'')+'><summary>'+portraitCanvas+
    '<div class="grow"><div class="unitName"><strong>'+u.variant+' #'+u.id+'</strong><span>'+icon('star')+u.star+'</span></div>'+
    '<div class="traitList">'+status+tag('mech','Twin cannons',GOLD)+(u.gear?tag('crate',kitLabel(u.gear),GOLD):'')+'</div>'+
    '<div class="vitals"><small class="health">'+bar+displayHP(u.hp)+' / '+displayHP(u.max)+' HP</small>'+armour.badge+'</div></div>'+icon('next')+'</summary>'+
    '<p class="rolePower" style="--ink:'+(u.protection>0?ICE:'#ff9369')+'">'+(u.protection>0?
      'Its five-second shield blocks all damage. Summon a Blood Golem to intercept its fire.':
      'Shield down. Attack from cover, then guard the scattered packs.')+'</p>'+
    '<p><b>Twin cannons</b> · '+damage+' damage each · '+displayRate(power)+' fire rate · 240 range</p>'+
    armour.details+mechIntel(u)+
    '<p class="record">'+killLabel(u)+' · '+packLabel(u.packsTaken||0)+' collected</p>'+
    '<p><b>Landing</b> · '+u.landingWave+'★ wave level + '+(u.landingPacks-u.landingGold)+'★ from ordinary packs'+
      (u.landingGold?' + '+u.landingGoldStars+'★ from '+u.landingGold+' gold '+(u.landingGold===1?'pack':'packs'):'')+
      ' = '+(u.landingWave+u.landingStars)+'★ on arrival.</p>'+
    (u.gear?'<p><b>Inherited gear</b> · '+kitLabel(u.gear)+' active after the shield drops. The same kits go back into the gold packs.</p>':
      '<p><b>Starter cargo</b> · Five sealed kits. They stay in the hold until the Mech falls.</p>')+
    '<p><b>Kill rewards</b> · +'+u.killStars+'★ earned. Each regular zombie pays its full level, minimum 1★. Thralls and Golems pay 0★.</p>'+
    '<p><b>Scavenging</b> · After the shield drops, the mech seeks nearby ordinary packs whenever it has no clear shot. Each ordinary pack adds 1★.</p>'+
    splitPreview(u)+equippedGear(u)+'</details>';
}
function inspectMercs(focusBoss=false){
  if(!b||b.done)return;
  const caller=b.call?.caller,targets=new Set(openingTargets());
  const priority=u=>u.boss?4:u===caller?3:targets.has(u)?b.willTurn(u)?2:1:u.protection>0?1:0;
  const units=b.mercs.slice().sort((a,c)=>priority(c)-priority(a)||(a.boss?c.id-a.id:c.star-a.star||a.id-c.id));
  let html=abilitySummary(units,true);
  if(bossInbound())html+=mechGuide();
  if(b.call)html+='<p class="orange">'+b.call.amount+' requested through '+b.f.exits.length+' doors in '+Math.ceil(b.call.arrival-b.time)+'s'+(caller?' · Stop Medic #'+caller.id+' before backup arrives.':' · Automatic call.')+'</p>';
  if(b.lastWave?.folded){
    const {requested,arrived,folded,stars}=b.lastWave;
    html+='<div class="waveReport"><b>Wave '+b.wave+' · '+arrived+' of '+requested+' arrived</b><p>The '+arrived+
      (arrived===1?' Merc received':' Mercs shared')+' <strong>'+stars+'★</strong> from '+folded+' recruits who could not enter.</p></div>';
  }
  html+=unclaimedPacks();
  if(!units[0]?.boss)html+=targets.size?'<p><b>'+targets.size+' in the cloud</b> · '+recruits([...targets].filter(u=>b.willTurn(u)))+'</p>':
    '<p>Mercs gain the zombie’s full star level on a kill (minimum 1★) and 1★ per ordinary pack. Gold packs give their marked stars. Summons award 0★. Tap a merc to inspect their gear, skills and zombie form.</p>';
  if(!units.length)html+='<div class="row"><strong>No active mercs</strong></div>';
  for(const u of units){
    if(u.boss){html+=mechRow(u,focusBoss&&u===units[0]);continue}
    const role=roles[u.kind];
    const timers=t=>readyState(u,t);
    const forecast=targets.has(u)&&b.willTurn(u)?tag('bio','Will turn',GREEN):'';
    let tags=forecast+tag('run',role.form+' · '+u.star+'★',role.color);
    const [range,damage,seconds,pace]=stats[u.kind];
    let info='<p><b>Base kit</b> · '+role.weapon+'</p><p>'+damage+' damage · '+seconds+(u.kind==='cqc'?'s per swing · ':'s per shot · ')+range+' range · '+pace+' speed</p><p class="rolePower" style="--ink:'+role.color+'"><b>'+role.form+'</b> · '+role.power+'</p>';
    const perk=(title,desc,color)=>{
      tags+='<span style="color:'+color+'">'+title+'</span>';
      info+='<p><b>'+title+'</b> · '+desc+'</p>';
    };
    if(u.stun>0)tags+=tag('barbed','Stunned '+secondsLeft(u.stun),'#ff9a80');
    if(b.tauntTarget(u))tags+=tag('golem','Taunted','#ff7985');
    if(u.kind==='commander'){
      const c=commandStats(u);
      perk('Command aura',statNumber(c.range)+' range · +'+showPercent(c.damage)+' allied damage · +'+showPercent(c.rate)+' attack rate. Strongest bonuses apply.',GOLD);
    }
    if(u.commanded)perk('Under orders','+'+showPercent(u.commanded)+' damage · +'+showPercent(u.orderRate)+' attack speed',GOLD);
    if(u.waveBonus)perk('Wave bonus +'+u.waveBonus+'★','Star power from recruits who could not enter this wave.',GOLD);
    if(u===caller)perk('On radio','Stop the call before backup arrives.',GOLD);
    if(u.ward>0){
      tags+=tag('shield','Guarded '+secondsLeft(u.ward),GOLD);
    }
    if(u.virus){
      tags+=tag('venom','Wither · '+secondsLeft(u.virus.life),'#b6f65e');
      info+='<p>Wither · '+showPercent(u.virus.power)+' max HP over 5s. Next jump · '+showPercent(.8*u.virus.power)+'.</p>';
    }
    if(u.weak>0||u.wither>0){
      tags+=tag('curse',u.wither>0?'Witch hex':'Weakened',roles.medic.color);
      info+='<p>Witch hex · '+(u.weak>0?'Gun damage reduced by '+showPercent(u.weak)+'. ':'')+(u.wither>0?'Movement slowed by '+showPercent(u.wither)+'.':'')+'</p>';
    }
    if(u.chill>0)tags+=tag('frost','Chilled '+Math.ceil(u.chill)+'s','#81fff7');
    if(u.slow>0)tags+=tag('wire','Slowed '+secondsLeft(u.slow),ICE);
    if(u.burn>0)tags+=tag('cinder','On fire '+secondsLeft(u.burn),'#ff986d');
    if(u.kind==='medic'){
      perk('First aid',timers(u.medicCD)+'. Heals a wounded ally. '+(u.selfTreated?'Treat an ally to restore self-care.':'One self-heal ready below 60% HP.'),specialties.medic[1]);
      perk('Triage',timers(u.triageCD)+'. Area heal when two or more nearby mercs need treatment. Can heal the Medic too.',specialties.medic[1]);
    }
    if(u.kind==='cqc')perk('Sword',statNumber(swordStats(u).damage)+' damage per swing before armour. Rushes into melee.',role.color);
    if(u.kind==='scout')perk('Frost traps',timers(u.build)+'. Slows nearby zombies when triggered.',ICE);
    if(u.kind==='heavy'){
      const g=grenadeStats(u);
      perk('Grenades',timers(u.grenadeCD)+'. '+statNumber(g.radius)+' radius · '+statNumber(g.damage)+' centre damage. Burns for '+statNumber(g.burnDamage)+' damage every 0.5s for '+statNumber(g.burnDuration)+'s. Drops a final grenade with a 1.6s fuse at zero HP.','#ff9979');
    }
    const path=u.upgrades||[];
    info+='<div class="mercRolls"><div class="kitTitle">Random upgrades<small>Next '+evolutionStar(path.length)+'★</small></div>'+
      path.map((id,i)=>'<span style="--ink:'+specialties[id][1]+'"><b>'+evolutionStar(i)+'★</b>'+icon(id)+specialties[id][0]+'</span>').join('')+'</div>';
    for(const k of Object.keys(u.skills)){
      const entry=specialties[k];
      tags+=tag(k,stackLabel(entry[0],u.skills[k]),entry[1]);
      info+=abilityDetail(u,k,entry);
    }
    const extra=mercBackup(u);
    if(extra)perk('Backup +'+extra,'Can bring up to '+extra+' extra mercs when calling a wave.',GOLD);
    info+='<p class="record">'+killLabel(u)+' · '+packLabel(u.packsTaken||0)+'</p>';
    html+=unitRow(u,role.merc,tags,info);
  }
  panel('mercs',(b.started?'Combat paused':'Deployment')+' · '+units.length+' active','Merc ranks',html+button('close',b.started?'Resume':'Back to map','attack'));
  if(bossInbound())portraits([{boss:true,team:'merc',kind:'heavy',max:1}],'.mechGuide canvas');
  portraits(units);
}
function passiveSummary(kind,team){
  const perk=rolePassives[kind]?.[team];
  return perk?intel(team==='merc'?'medal':'dna',perk[0],team==='merc'?GOLD:roles[kind].color,perk[1]):'';
}
function abilitySummary(units,merc){
  // Group duplicate rolls, retaining their owner, total count and timing.
  const rows=[];
  if(merc){
    const holders=new Map();
    for(const m of units)if(!m.boss)for(const id of Object.keys(m.skills||{})){
      if(!holders.has(id))holders.set(id,[]);
      holders.get(id).push(m);
    }
    for(const [id,all] of holders){
      const [title,ink,desc]=specialties[id];
      const owners=all.map(u=>roles[u.kind].merc+' #'+u.id+' · R'+u.skills[id]+' ('+u.upgrades.flatMap((k,i)=>k===id?[evolutionStar(i)+'★']:[]).join(', ')+')');
      rows.push({title,ink,desc,glyph:id,n:all.length+' Merc'+(all.length===1?'':'s'),owners});
    }
    rows.sort((a,c)=>c.owners.length-a.owners.length||a.title.localeCompare(c.title));
  }else{
    for(const [i,id] of b.evolutionPath.entries()){
      const [title,glyph,,copy]=evolutionCards[id],star=evolutionStar(i);
      const eligible=units.filter(z=>z.star>=star&&!z.golem&&(!classCards[id]||classCards[id]===z.kind));
      const desc=(classCards[id]?roles[classCards[id]].form+' only · ':'')+copy;
      const rank=b.evolutionPath.slice(0,i+1).filter(k=>k===id).length;
      rows.push({title:title+(rank>1?' · R'+rank:''),ink:evolutionInk(id),desc,glyph,n:star+'★ · '+eligible.length+' active'});
    }
    if(b.mutation){
      const [id,glyph,title,desc]=groupEffects.find(row=>row[0]===b.mutation);
      rows.push({title,ink:bonusColors[id],desc,glyph,n:'Horde'});
    }
    for(const [id,info] of Object.entries(lordInfo)){
      const n=units.filter(z=>z.lord===id).length;
      if(n)rows.push({title:info[0],desc:info[1],ink:evolutionSchools[id]?.color||'#d994ff',glyph:'medal',n:n+' active'});
    }
    for(const [id,n] of Object.entries(b.boons))if(n){
      const [title,desc]=boonInfo[id];rows.push({title,desc,glyph:'mech',ink:GOLD,n:'×'+n+' · Run'});
    }
    for(const id of Object.keys(b.legends)){
      const [title,desc,glyph]=legendaryInfo[id];rows.push({title,desc,glyph,ink:'#efb8ff',n:'Legendary'});
    }
  }
  const heading=merc?'Merc upgrades':'Shared upgrades';
  const tail=merc?'Random rolls':('Next '+evolutionStar(b.evolutionPath.length)+'★');
  return '<details class="evoPath abilitySummary" '+(rows.length>0&&rows.length<=3?'open':'')+'><summary>'+
    icon(merc?'medal':'dna')+'<strong>'+heading+' · '+rows.length+'</strong><small>'+tail+'</small>'+icon('next')+'</summary>'+
    (rows.length?rows.map(r=>'<article class="skillLine" style="--ink:'+r.ink+'">'+icon(r.glyph)+'<div><div><b>'+r.title+'</b><small>'+r.n+'</small></div><p>'+r.desc+'</p>'+
    (r.owners?'<details class="holders"><summary>'+r.owners.length+' carrier'+(r.owners.length===1?'':'s')+' · View ranks</summary><p>'+r.owners.join('<br>')+'</p></details>':'')+'</div></article>').join(''):
    '<p>'+(merc?'No upgrades yet. Mercs roll their first ability at 1★.':'At 1★, choose the first power for the horde.')+'</p>')+'</details>';
}
function showLegend(ids){
  const pick=ids.map(id=>{
    const [title,desc,glyph]=legendaryInfo[id]||boonInfo[id];
    return '<button class="legendPick" data-a="evolve-'+id+'">'+icon(glyph||'mech')+'<span><strong>'+title+'</strong><small>'+desc+'</small></span>'+icon('next')+'</button>';
  }).join('');
  panel('evolution','Mech '+b.stats.mechsDestroyed+' defeated · Lockdown','Legendary mutation',
    '<div class="legendLead">Choose one for the rest of this run.</div>'+pick+'<div class="evoFooter">'+icon('pause')+' Combat paused<span>Pick one to resume</span></div>',false);
}
function mechIntel(u){
  const effect=u.overheat>0?'Vents open · +50% damage taken · '+secondsLeft(u.overheat):
    u.cast?u.cast.name+' · '+secondsLeft(u.cast.life):u.adapt?'Resisting '+u.adapt.name.toLowerCase()+' damage · '+secondsLeft(u.adapt.life):'Tracking targets';
  return '<div class="mechPhase" style="--ink:'+u.mechColor+'"><strong>'+u.phase+' phase</strong><p>'+effect+'</p><small>'+
    u.modules.join(' + ')+' · '+u.drones.filter(d=>d.hp>0).length+' repair drones</small></div>';
}
function inspect(){
  if(!b||b.done)return;
  const units=b.zeds.slice().sort((a,c)=>Number(c.protection>0)-Number(a.protection>0)||c.star-a.star||a.id-c.id);
  const bonus=groupEffects.find(row=>row[0]===b.mutation);
  let html='<div class="adapt" style="--ink:'+(bonus?bonusColors[bonus[0]]:GREEN)+'">'+icon(bonus?bonus[1]:'dna')+'<div>'+(bonus?'<small>Horde bonus</small>':'')+'<strong>'+(bonus?bonus[2]:'Horde bonus · '+b.converted+' / 7')+'</strong><p>'+(bonus?bonus[3]:'Turn seven mercs to choose a bonus for the whole horde.')+'</p></div></div>';
  html=abilitySummary(units,false)+html;
  if(b.bossDNA)html+='<p class="orange">Boss rewards · '+b.bossDNA+' DNA'+(b.moon>0?' · Blood Moon '+secondsLeft(b.moon):'')+'</p>';
  if(b.brood.length)html+='<p>'+b.brood.length+' fragments forming · '+b.brood.reduce((n,e)=>n+e.star,0)+'★ held</p>';
  html+='<p>Gain 1★ per kill or essence pickup. Brutes, Leapers, Witches, Consumers and Abominations gain a class gene every two stars.</p>';
  const summons=units.filter(u=>u.summoned&&!u.golem).length,pools=b.necrotic?.length||0;
  const essence=b.pools.filter(p=>!p.used).length;
  if(essence)html+='<p>Essence on the ground · '+essence+' × 1★ · No expiry</p>';
  if(summons||pools)html+='<p>Thralls · '+summons+' / 10 &nbsp; Necrotic pools · '+pools+'</p>';
  if(!units.length)html+='<div class="row"><strong>No active zombies</strong></div>';
  for(const u of units){
    const role=roles[u.kind],genes=u.summoned?[]:role.genes.filter(k=>u.genes[k]);
    const geneTags=genes.map(k=>tag('dna',stackLabel(classGenes[k][0],u.genes[k]),classGenes[k][1])).join('');
    const types=role.mutations.filter(k=>u.traits?.[k]>0).sort((a,c)=>Number(c===u.lastTrait)-Number(a===u.lastTrait)||u.traits[c]-u.traits[a]);
    const pills=types.map(k=>tag(k,stackLabel(traits[k][0],u.traits[k]),traits[k][1])).join('');
    const picks=Object.keys(u.evolutions||{}).filter(k=>evolutionCards[k]&&(!classCards[k]||classCards[k]===u.kind));
    const barrierHP=(u.boneHP||0)+(u.titanHP||0)+(u.mealShield||0)+(u.overShield||0);
    const barrier=(barrierHP>0?tag('bone','Shield '+displayHP(barrierHP),'#94deff'):'')+
      (u.lord?tag('medal',(u.ascended?'Ascended ':'')+lordInfo[u.lord][0],evolutionSchools[u.lord]?.color||'#d9abff'):'');
    const choices=picks.map(k=>{
      const [name,glyph]=evolutionCards[k];return tag(glyph,stackLabel(name,evo(u,k)),evolutionInk(k));
    }).join('');
    const schools=Object.entries(schoolLedger(u)).filter(([,n])=>n).map(([key,n])=>{
      const school=evolutionSchools[key];
      return tag(schoolGlyph[key],school.name+' ×'+n,school.color);
    }).join('');
    const boost=b.frenzy>0?1.6:1;
    const pace=u.golem?'Heals nearby zombies when hit':statNumber(travelSpeed(u)*boost)+' speed · '+statNumber(strength(u.star)*(1+.12*effect(u,'fury'))*boost/biteInterval(u))+' bites/s';
    const info=(schools?'<div class="traitList schoolTotals">'+schools+'</div>':'')+classPower(u,role)+'<p class="record">'+killLabel(u)+' · '+pace+'</p>'+
      picks.map(k=>{
        const [name,glyph,,desc]=evolutionCards[k],ink=evolutionInk(k);
        const rank=evo(u,k),effect=k==='specialist'?desc:upgradeValues(k,u,rank).map(([label,value])=>label+' '+value).join(' · ');
        return intel(glyph,name+' · R'+rank,ink,desc+' <b>'+showPercent(abilityWeight(u,rank))+'</b> · '+effect);
      }).join('')+
      genes.map(k=>abilityDetail(u,k,classGenes[k])).join('')+
      types.map(k=>abilityDetail(u,k,traits[k])).join('');
    const fire=u.burn>0?tag('cinder','On fire '+secondsLeft(u.burn),'#ff986d'):'';
    const frenzy=b.frenzy>0?tag('surge','Frenzy '+secondsLeft(b.frenzy),GOLD):u.frenzy>0?tag('howl','Howl '+secondsLeft(u.frenzy),'#e5b2ff'):'';
    const snare=u.slow>0?tag('wire','Snared '+secondsLeft(u.slow),ICE):'';
    const summon=u.summoned?tag('bio','0★ bounty',GREEN):'';
    html+=unitRow(u,formName(u),summon+fire+snare+frenzy+barrier+choices+geneTags+pills,info);
  }
  panel('roster','Combat paused · '+units.length+' active','Horde evolution',html+button('close','Resume','attack'));
  portraits(units);
}
function pause(){
  if(!b||b.done)return;
  panel('pause',b.info[1]+' / '+clock(b.time),'Paused',button('resume','Resume','attack')+button('guide','Field guide')+button('settings','Settings')+button('restart','Restart sector')+button('quit',b.started?'End run & bank DNA':'Main menu'));
}
function cloudText(u){
  const c=deathCloudStats(u),round=n=>Math.round(n*10)/10;
  return 'On death, release gas for '+round(c.life)+'s in a radius of '+round(c.radius)+'. Deals '+round(c.damage)+' damage per tick.';
}
// Values describe the passive itself, with concrete examples for the
// highlighted form at its current level. Never mutate a combatant to preview it.
function upgradeValues(id,u,n){
  const weight=k=>abilityWeight(u,k),v=n+1,number=x=>String(statNumber(x)),percent=x=>number(x)+'%',seconds=x=>number(x)+'s';
  const pair=(label,fn)=>[label,fn(n),fn(v)];
  const bonus=(label,each)=>pair(label,k=>percent(weight(k)*each));
  const cap=(label,each,limit)=>pair(label,k=>percent(Math.min(limit,weight(k)*each)));
  const reach=base=>pair('Radius',k=>number(base*weight(k)));
  const power=k=>strength(u.star)*k;
  const cloud=k=>deathCloudStats({...u,evolutions:{...u.evolutions,cloud:k}})||{radius:0,damage:0,life:0};
  switch(id){
    case 'ruptureSlam':return [pair('Slam bonus',k=>number(8*weight(k))),pair('Extra reach',k=>number(26*weight(k)))];
    case 'icefall':return [pair('Ice damage',k=>number(9*weight(k))),reach(71),pair('Slow',k=>seconds(.65*weight(k)))];
    case 'harvest':return [pair('Blast',k=>number(25*weight(k))),reach(98)];
    case 'strangle':return [pair('Heal per ally',k=>number(18*weight(k)))];
    case 'gorgeMass':return [cap('Shield',9,50)];
    case 'bleed':return [pair('Damage/s',k=>number(2*weight(k)))];
    case 'lust':return [cap('Bite rate',18,80),reach(128)];
    case 'resurrect':return [cap('Revive HP',25,60)];
    case 'overheal':return [cap('Shield cap',10,40)];
    case 'cannibal':return [bonus('Extra HP',8)];
    case 'pandemic':return [pair('Poison/s',k=>number(2*weight(k))),reach(90)];
    case 'necrosis':return [cap('Heal cut',30,85)];
    case 'carrier':return [pair('Damage/s',k=>number(5*weight(k))),reach(78)];
    case 'festering':return [pair('Blast',k=>number(18*weight(k))),reach(83)];
    case 'graveborn':return [cap('Thrall chance',15,65)];
    case 'shatter':return [pair('Shard damage',k=>number(23*weight(k))),reach(83)];
    case 'permafrost':case 'talons':return [pair('Freeze',k=>seconds(Math.min(1.5,.5*weight(k))))];
    case 'glacial':return [pair('Chill',k=>seconds(Math.min(4,.5*weight(k))))];
    case 'snap':return [pair('Lockout',k=>k?seconds(Math.max(.8,5/weight(k))):'Off')];
    case 'avalanche':return [cap('Speed per kill',8,70)];
    case 'leeching':return [pair('Life steal',k=>percent(Math.min(100,10*weight(k))))];
    case 'speed':return [bonus('Speed bonus',12),pair('Base speed',k=>number(zombieSpeed(u.kind)*(1+.12*weight(k)))+'/s')];
    case 'cloud':return [pair('Per tick',k=>number(cloud(k).damage)),pair('Radius',k=>number(cloud(k).radius)),pair('Duration',k=>seconds(cloud(k).life))];
    case 'fangs':return [bonus('Finisher',32)];
    case 'fury':return [pair('Rate bonus',k=>percent(12*weight(k))),pair('Base bites/s',k=>number(power(1+.12*weight(k))/biteInterval(u)))];
    case 'hide':return [pair('Hide bonus',k=>percent(Math.min(99,8*weight(k)))),
      pair('Armour',k=>percent(100*mitigation({...u,evolutions:{...u.evolutions,hide:k}})))];
    case 'mend':return [bonus('HP per sec',2.5),reach(36)];
    case 'hunger':return [bonus('HP per kill',10)];
    case 'vitality':return [pair('HP bonus',k=>percent(15*weight(k))),pair('Max HP',k=>displayHP(u.max*(1+.15*weight(k))/(1+.15*weight(n))))];
    case 'spines':return [pair('Bonus return',k=>number(4*weight(k))),reach(76)];
    case 'burst':return [pair('Blast bonus',k=>number(16*weight(k))),reach(76)];
    case 'specialist':return [[u.summoned?'Allied traits':'Class traits','1','2']];
    case 'venom':return [pair('Damage/s',k=>number(3*weight(k)))];
    case 'bone':return [bonus('Shield cap',6),pair('Shield HP',k=>displayHP((u.boneHP||0)+.06*u.max*(weight(k)-weight(n))))];
    case 'magnet':return [pair('Pickup range',k=>number(pullRadius(k,u.star)))];
    case 'dread':return [pair('Shot delay',k=>seconds(.35*weight(k))),reach(132)];
    case 'gift':return [bonus('Ally HP',10),reach(132)];
    case 'link':return [pair('HP shared',k=>percent(Math.min(100,18*weight(k)))),reach(144)];
    case 'pack':return [bonus('Bite bonus',12),reach(104)];
    case 'molt':return [pair('Cooldown',k=>k?seconds(moltTime(k,u.star)):'Off')];
    case 'echo':return [pair('Area damage',k=>number(8*weight(k))),reach(84)];
    case 'frostbite':return [pair('Slow per hit',k=>seconds(.4*weight(k)))];
    case 'mist':return [['Target range','62','90']];
    case 'leech':return [['Team drain','0%','10%']];
    case 'rush':return [['Rate bonus','0%','27%']];
    case 'overcharge':return [['Shock damage','0','23']];
    case 'rescue':return [['Summon heal','0 HP','26 HP']];
    case 'winter':return [['Host chill','0s','5s']];
  }
}
function statRows(id,u,n){
  return '<span class="statSet">'+upgradeValues(id,u,n).map(([label,now,next])=>
    '<span class="evoStat"><span class="statLabel">'+label+'</span><span class="statNow">'+now+'</span>'+
    '<span class="statArrow" aria-hidden="true">→</span><span class="statNext">'+next+'</span></span>').join('')+'</span>';
}
function showEvolution(){
  if(b.offer.type==='legend')return showLegend(b.offer.ids);
  const {type,star,left,ids,unit:u}=b.offer,team=type==='bonus';
  const label=team?'Entire horde':'All zombies at '+star+'★ and up';
  const level=team?'7 conversions':'Next '+evolutionStar(b.evolutionPath.length+1)+'★';
  let body='<div class="evoUnit">'+icon(team?'bio':'dna')+'<b>'+label+'</b><span>'+level+'</span></div>';
  body+='<div class="compareKey"><b>'+(team?'Team bonus':formName(u)+' · '+u.star+'★')+'</b><span>Current</span> → <em>Upgraded</em></div>';
  body+='<div class="evoChoices">'+ids.map(id=>{
    const key=schoolOf(id),school=evolutionSchools[key];
    const rank=b.pathRanks[id]||0;
    const stamp=team?'Team':rank?'Rank '+(rank+1):'New';
    let name,desc;
    if(team){
      [,,name,desc]=groupEffects.find(row=>row[0]===id);
    }else{
      [name,,,desc]=evolutionCards[id];
      if(rank)desc='Next rank · '+showPercent(abilityWeight(u,rank+1))+' at '+u.star+'★.';
      if(classCards[id])desc=roles[classCards[id]].form+' only · '+evolutionCards[id][3];
      if(!rank&&id==='cloud')desc=deathCloudStats(u)?'Boost gas released on death.':'Release gas on death.';
      if(id==='hide'&&mitigation(u)>=MAX_ARMOUR)desc='This zombie is capped. Helps allies below 99%.';
      if(id==='specialist')desc=u.summoned?'Unlock a second trait for each zombie class.':'Unlock a second trait. '+formName(u)+' gains '+traits[roles[u.kind].mutations[1]][0]+'.';
    }
    if(!team){
      const next=formTier([...b.evolutionPath,id]);
      if(next.lord&&(!u.lord||next.ascended&&!u.ascended))desc+=' '+(next.ascended?'Ascend · ':'Unlock · ')+lordInfo[next.lord][0]+'.';
    }
    return '<button data-a="evolve-'+id+'" data-school="'+key+'" class="evoChoice" style="--ink:'+school.color+'">'+
      '<span class="evoGlyph">'+portraitCanvas+'</span><span class="evoSchool">'+icon(schoolGlyph[key])+school.name+'</span>'+
      '<span class="evoRank">'+stamp+'</span><span class="evoCopy"><span class="evoName">'+name+
      '</span><span class="evoDesc">'+desc+'</span></span>'+statRows(id,u,rank)+'</button>';
  }).join('')+'</div>';
  body+='<div class="evoFooter">'+icon('pause')+' Combat paused<span>'+(left>1?left+' picks left':'Pick one to resume')+'</span></div>';
  panel('evolution',team?'Horde bonus':'Horde evolution · This run',team?'Choose a bonus':'Choose an ability',body,false);
  // Preview only the additional rank, without changing this fighter or the shared path.
  const previews=ids.map(id=>team?{...u,hordeBonus:id}:
    {...u,...formTier([...b.evolutionPath,id]),evolutions:{...u.evolutions,[id]:evo(u,id)+1}});
  portraits(previews,'.evoChoice canvas');
}
function back(){
  if(screen==='evolution')return true;
  if(screen==='roster'||screen==='mercs'){close();return true}
  if(screen==='privacy'){options();return true}
  if(screen==='lab'&&b&&b.done){summary();return true}
  if(screen==='end'){home();return true}
  if(screen&&screen!=='pause'&&b&&!b.done){pause();return true}
  if(screen){close();return true}
  if(b){if(command){command='';aim=null;hud()}else pause();return true}
  return false;
}
window.gameBack=back;
window.gamePause=()=>{if(b&&!b.done&&!screen)pause()};
function finish(){
  if(result)return;
  const win=b.done==='win',i=b.stage;
  const goal=campaignGoals(i);
  const rank=win?1+Number(b.time<=goal.seconds)+Number(b.dead<=goal.losses):0;
  const dna=b.bossDNA+b.chainDNA+Math.min(200,Math.floor(b.converted*1.6)+b.jams*3+(win?14+rank*6:0));
  result={rank,dna,win};
  if(win){
    data.rank[i]=Math.max(rank,data.rank[i]);
    if(i<5)data.stage=i+1;
  }
  if(b.endless){data.best=Math.max(data.best,b.wave);data.record=Math.max(b.score,data.record)}
  data.dna+=dna;save();summary();sound.play(win?'win':'loss');
}
function summary(){
  const {win,rank,dna}=result;
  let body=win?'<div class="resultstars">'+stars(rank)+'</div>':'';
  body+='<div class="report">'+[['Turned',b.converted],['Lost',b.dead],['Waves',b.wave],['DNA','+'+dna]].map(([k,n])=>'<div><strong class="'+(k==='DNA'?'lime':'')+'">'+n+'</strong><small>'+k+'</small></div>').join('')+'</div>';
  body+='<p>'+b.score+' points · '+b.jams+' calls stopped · '+b.absorbed+' essence pickups</p>';
  const bonus=groupEffects.find(row=>row[0]===b.mutation);
  body+='<p class="lime">Highest zombie rank · '+b.peakRank+(b.peakRank===1?' star':' stars')+(bonus?' · '+bonus[2]:'')+'</p>';
  if(b.bestChain>=2)body+='<div class="streakResult">'+icon('surge')+'<strong>Best chain ×'+b.bestChain+'</strong><small>'+(b.chainDNA?'+'+b.chainDNA+' DNA':'3 turns earn DNA')+'</small></div>';
  if(win){
    const goal=campaignGoals(b.stage);
    body+='<p>'+(b.time<=goal.seconds?'✓':'–')+' Clear within '+goal.seconds+'s &nbsp; '+(b.dead<=goal.losses?'✓':'–')+' Lose '+goal.losses+' or fewer</p>';
  }
  if(!win&&!b.endless)body+='<p>Aim for more green rings in your opening cloud. Use Wither on a merc near a wounded group.</p>';
  if(b.endless)body+='<p>Personal best · Wave '+pad(data.best)+' / '+data.record+' points</p>';
  const s=b.stats;
  if(s.mechs)body+='<div class="mechResult">'+icon('mech')+'<strong>'+s.mechsDestroyed+' / '+s.mechs+' mechs destroyed</strong><small>'+packLabel(s.packsConsumed)+' collected by mechs · +'+b.bossDNA+' DNA</small></div>';
  const highlights=[
    ['cqc','slashes','Sword strikes','cqc'],['barbed','pulls','Tentacle pulls','cqc'],['golem','golems','Blood Golems','heavy'],['venom','jumps','Wither jumps','medic'],['multishot','multishots','Multishots','scout'],
    ['medal','masteries','Mastery uses','medic'],['rail','packShots','Pack shots','heavy'],['arc','packCasts','Pack abilities','scout'],
    ['dna','zombieSignatures','Horde signatures','medic'],['shield','mercSignatures','Merc signatures','heavy'],['surge','eliteSignatures','Elite uses','medic'],
    ['fuse','deathGrenades','Last grenades','heavy'],['smash','smashes','Brute slams','heavy'],['spring','pounces','Leaps','scout'],['bio','summons','Thralls raised','medic'],
    ['curse','pools','Necrotic pools','medic'],['curse','weakShots','Weak shots','medic'],['medic','triage','Area heals','medic'],
    ['frost','frosts','Frost bites'],['steam','steam','Steam bursts'],
    ['medic','heals','Medic heals'],['shield','blocks','Blocks'],['pierce','penetrations','Penetrations'],['ricochet','ricochets','Ricochets'],['dash','dashes','Dashes']
  ].filter(([,key])=>s[key]);
  if(highlights.length||s.traps+s.grenades+s.ignited+s.backup){
    const counts=highlights.map(([k,key,label,kind])=>'<div style="--ink:'+(roles[kind]?.color||(traits[k]||specialties[k]||['',ICE])[1])+'">'+icon(k)+'<span>'+label+'</span><b>'+s[key]+'</b></div>').join('');
    body+='<details class="unitRow"><summary><strong class="grow">Combat highlights</strong>'+icon('next')+'</summary>'+
      (counts?'<div class="highlights">'+counts+'</div>':'')+
      '<p>Frost traps <b>'+s.traps+'</b> · Total grenades <b>'+s.grenades+'</b></p>'+
      '<p>Ignitions <b>'+s.ignited+'</b> · Fire jumps <b>'+s.spreads+'</b></p>'+
      '<p>Extra troops called by Medics <b>'+s.backup+'</b></p></details>';
  }
  body+=button(win&&b.stage<5?'start':'restart',win&&b.stage<5?'Next sector':'Play again','attack')+'<div class="actionrow">'+button('lab','Mutation lab')+button('home','Main menu')+'</div>';
  panel('end',b.info[1]+' / '+clock(b.time),win?(b.stage===5?'Campaign clear':'Sector cleared'):b.done==='exit'?'Run ended':'Horde wiped out',body,false);
}
function launch(i){
  if(i!==6&&i>0&&!data.rank[i-1])return;
  data.stage=i;save();seed=(Date.now()>>>0)%1000000;
  b=new Battle(i,innerWidth/innerHeight>=1.3,data.tier,seed,true);
  b.trueSize=data.trueSize;
  $('home').hidden=true;$('game').hidden=false;
  $('fight').hidden=true;$('plan').hidden=false;
  $('mapName').textContent=(i===6?'∞ LOCKDOWN':'S'+pad(i+1)+' / '+b.info[1])+'  ·  V133';
  $('bossMeter').hidden=true;$('arena').classList.remove('mechLive');
  $('toast').classList.remove('on');toastUntil=0;
  $('commands').innerHTML=[['mode','hunt','Hunt'],['golem','golem','Blood Golem'],['frenzy','surge','Frenzy'],['wither','venom','Wither']].map(([key,i,name])=>'<button class="move" id="cmd-'+key+'" data-a="'+key+'"><span class="fill"></span>'+icon(i)+'<span class="label">'+name+'</span><span class="sec"></span></button>').join('');
  $('zoom').innerHTML=icon('zoom');v=new View(cv,b);result=null;aim=null;command='';speed=1;acc=0;last=0;lastHUD=0;close();hud();
}
function say(s,c=GREEN,life=1.9,inbound=false){
  $('toast').classList.toggle('inbound',inbound||!!b?.call);
  toastUntil=performance.now()+life*1000;toastColor=c;
  $('toast').textContent=s;$('toast').style.backgroundColor=c;$('toast').classList.add('on');
}
function show(id,text){if($(id).textContent!==String(text))$(id).textContent=text}
function bossHUD(){
  const inbound=bossInbound();
  const boss=b.mercs.reduce((last,u)=>u.boss&&(!last||u.id>last.id)?u:last,null);
  const hide=!inbound&&!boss,meter=$('bossMeter');
  if(meter.hidden!==hide){
    meter.hidden=hide;$('arena').classList.toggle('mechLive',!hide);
    // Reserve space for the health bar so the top entrance stays playable.
    touches.clear();press=null;
    v.resize();
  }
  if(hide)return;
  const shield=!inbound&&boss.protection>0;
  const eta=inbound?b.call.arrival-b.time:0;
  meter.classList.toggle('inbound',!!inbound);
  meter.classList.toggle('shielded',shield);
  show('bossTitle',inbound?'Mech inbound':boss.variant);
  show('bossHP',inbound?'Wave '+(b.wave+1):Math.max(1,Math.ceil(100*boss.hp/boss.max))+'% HP');
  show('bossState',inbound?'Centre · '+secondsLeft(eta):shield?boss.star+'★ · Shield '+secondsLeft(boss.protection):boss.star+'★ · '+boss.phase);
  show('bossPacks',inbound?'5s shield':boss.overheat>0?'Vents '+secondsLeft(boss.overheat):boss.cast?boss.cast.name:boss.drones?.some(d=>d.hp>0)?'Repairing':boss.order==='salvage'&&boss.loot?'Seeking pack':boss.landingGold?boss.landingGold+' gold · +'+boss.landingGoldStars+'★':boss.packsTaken?packLabel(boss.packsTaken)+' collected':'Twin cannons');
  $('bossBar').style.transform='scaleX('+clamp(inbound?eta/3:shield?boss.protection/5:boss.hp/boss.max,0,1)+')';
}
// Recompute from the current rosters so the level can fall when a veteran
// dies or starts turning. The mech has its own meter. Zero is a real rank.
function topLevel(roster){
  let highest=-1;
  for(const u of roster)if(!u.boss&&!u.dead&&!u.incubate&&u.hp>0&&u.star>highest)highest=u.star;
  return highest<0?'—':highest;
}
const rankDock=matchMedia('(min-aspect-ratio:13/10) and (min-height:360px)');
const rankSidebar=document.querySelector('.hud');
function rankHUD(){
  show('topZombie',topLevel(b.zeds));
  show('topMerc',topLevel(b.mercs));
  // Dock underneath the team counts in landscape. On narrow screens
  // use the arena margin so the controls keep their full touch area.
  const panel=$('rankLeaders'),parent=rankDock.matches?rankSidebar:$('arena');
  if(panel.parentElement!==parent)parent.append(panel);
  // The side panel may use half the outer wall, never the entrance lane.
  // Use the unzoomed fit so the layout stays stable during pinch and pan.
  const rail=!rankDock.matches&&v.w-(b.f.W-CELL)*v.fit>=140;
  panel.classList.toggle('rail',rail);
  panel.classList.toggle('slim',!rankDock.matches&&!rail&&v.h-25-b.f.H*v.fit<82);
}
function hud(){
  if(!b)return;
  if(b.endless)bossHUD();
  rankHUD();
  show('mercs',b.mercs.length);show('turning',b.turning.length);show('horde',b.zeds.length);
  const meter=$('chainMeter');
  meter.hidden=b.chain<2;
  if(!meter.hidden){
    const reward=b.tick<b.rewardUntil;
    show('chainLabel','Chain ×'+b.chain+(reward?'  +1 DNA':''));
    meter.classList.toggle('paid',reward);
    meter.style.setProperty('--left',clamp((b.chainUntil-b.tick)*STEP/4,0,1));
  }
  show('elapsed',clock(b.time));show('speed',speed+'×');
  show('clock',clock(Math.max(0,Math.ceil((b.call?b.call.arrival:b.next)-b.time))));
  show('wave',b.call?'WAVE '+pad(b.wave+1):(b.endless?'NEXT ':'WAVE ')+pad(b.wave+1));$('clock').parentNode.classList.toggle('hot',!!b.call);
  if(!b.started){
    const turns=openingTargets().filter(u=>b.willTurn(u)),down=turns.length;
    show('deployInfo',down?down+' will turn · Tap Mercs':'CLOUD / 100% HP PER TICK');
    show('hint',down?recruits(turns):aim?'Aim closer to mercs':'Tap mercs to aim');
    $('deploy').disabled=!down;return;
  }
  show('points',b.moon>0?'MOON '+secondsLeft(b.moon):b.score+' PTS');
  let grenade=0,returned=false;
  for(const g of b.grenades){
    if(g.hacked)returned=true;
    else if(!grenade||g.life<grenade)grenade=g.life;
  }
  $('instructions').classList.toggle('returned',!command&&returned&&!grenade);
  const golem=b.zeds.find(z=>z.golem&&!z.dead),host=b.mercs.find(m=>m.virus);
  $('instructions').classList.toggle('danger',!command&&grenade>0);
  if(command==='wither'){
    const target=aim&&b.witherTarget(aim);
    show('instructions',target?'Infect '+roles[target.kind].merc+' #'+target.id:'Tap a merc to infect');
  }else if(grenade>0)show('instructions','Grenade · '+(Math.ceil(grenade*10)/10).toFixed(1)+'s');
  else if(returned)show('instructions','Grenade returned · Safe');
  else show('instructions',b.call?.caller?'Stop Medic #'+b.call.caller.id:b.frenzy>0?'Frenzy · '+Math.ceil(b.frenzy)+'s':host?'Wither · '+showPercent(host.virus.power)+' · '+Math.ceil(host.virus.life)+'s':b.stance==='feed'?'Seeking essence':!b.zeds.length&&b.turning.length?'Turning in '+Math.ceil(Math.min(...b.turning.map(u=>u.incubate)))+'s':golem?'Golem · '+Math.ceil(100*golem.hp/golem.max)+'% HP':'Hunting mercs');
  for(const k of ['frenzy','golem','wither']){
    const e=$('cmd-'+k),time=b.cool[k],max=k==='golem'?22:k==='frenzy'?15-b.tier.pulse:22-b.tier.pulse*1.5;
    const active=k==='golem'?golem:k==='frenzy'&&b.frenzy>0;
    e.classList.toggle('selected',k===command||!!active);
    e.classList.toggle('wait',time>0&&!active);e.querySelector('.fill').style.height=(time/max*100)+'%';
    e.querySelector('.sec').textContent=active?(k==='golem'?Math.ceil(100*golem.hp/golem.max)+'%':Math.ceil(b.frenzy)+'s'):time>0?Math.ceil(time)+'s':'';
    e.classList.toggle('running',!!active);
    e.setAttribute('aria-disabled',String(time>0||!!active));
  }
  let mode=$('cmd-mode');
  if(mode.dataset.mode!==b.stance){
    mode.dataset.mode=b.stance;mode.querySelector('i').innerHTML=svg(b.stance);
    mode.querySelector('.label').textContent=b.stance;mode.classList.toggle('selected',b.stance==='feed');
  }
}
function action(a){
  if(screen==='evolution'){
    const pending=b.offer,id=a.slice(7);
    if(a.startsWith('evolve-')&&b.chooseEvolution(id)){
      sound.play('upgrade');
      if(b.offer)showEvolution();
      else{
        close();hud();
        if(pending.type==='legend')say((legendaryInfo[id]||boonInfo[id])[0]+' unlocked',GOLD);
        if(pending.type==='evolution')say(pending.star+'★ · '+evolutionCards[id][0]+' locked in',evolutionInk(id));
      }
    }
    return;
  }
  if(a.startsWith('evolve-'))return;
  if(a==='settings')options();
  else if(a==='privacy')privacy();
  else if(a==='sectors')levels();
  else if(a==='close')back();
  else if(a==='guide')guide();
  else if(a.startsWith('guide-'))guide(a.slice(6));
  else if(a==='lab')lab();
  else if(a==='home')home();
  else if(a==='inspect')inspect();
  else if(a==='mercs')inspectMercs();
  else if(a==='boss')inspectMercs(true);
  else if(a==='pause')pause();
  else if(a==='resume')close();
  else if(a==='start')launch(data.stage);
  else if(a==='restart')launch(b.stage);
  else if(a==='quit'){if(!b.started)home();else{b.done='exit';finish()}}
  else if(a.startsWith('level-')){data.stage=Number(a.slice(6));save();home()}
  else if(a.startsWith('toggle-')){
    let k=a.slice(7);data[k]=!data[k];settings();save();sound.unlock();options();
  }else if(a.startsWith('buy-')){
    const k=a.slice(4);
    if(data.tier[k]<4&&cost(k)<=data.dna){data.dna-=cost(k);data.tier[k]++;save();sound.play('upgrade');homeUI();lab()}
  }else if(!screen&&b){
    if(a==='speed')speed=speed===1?2:1;
    if(a==='zoom'){
      v.scaleAt(v.zoom>1.01?1:2,v.w*.5,v.h*.5);
      $('zoom').innerHTML=icon(v.zoom===1?'zoom':'out');
    }
    if(a==='deploy'&&b.deploy(aim)){
      $('plan').hidden=true;$('fight').hidden=false;aim=null;scene();v.resize();last=0;acc=0;
      say('Gas · '+b.covers(b.gas[0],b.startRadius).length+' exposed');
    }
    if(a==='mode'){b.stance=b.stance==='hunt'?'feed':'hunt';command='';aim=null}
    if(b.started&&Object.prototype.hasOwnProperty.call(b.cool,a)){
      if(a==='golem'&&b.zeds.some(z=>z.golem&&!z.dead))say('Blood Golem already active','#ff8a95',1);
      else if(b.cool[a]>0)say('Recharging · '+Math.ceil(b.cool[a])+'s',GOLD,.9);
      else if(a==='frenzy'){
        command='';aim=null;
        if(!b.ability(a))say('Wait for the first conversion',GOLD);
        else say('Frenzy · +60% move and attack speed',GOLD,1.5);
      }else if(a==='golem'){
        command='';aim=null;
        if(b.ability(a))say('Blood Golem · Taunting nearby mercs','#ff9c9e',1.35);
        else say(!b.zeds.length?'Wait for the first conversion':'No space near the leader',GOLD);
      }
      else{command=command===a?'':a;aim=null}
    }
    hud();
  }
}
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-a]');if(!t||t.disabled)return;
  sound.unlock();sound.play('ui');action(t.dataset.a);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){back();e.preventDefault()}
  if(e.key===' '&&b&&!screen&&e.target===document.body){pause();e.preventDefault()}
});
function point(p){
  if(screen||!b||b.done)return;
  if(!b.started){
    if(!b.valid(p)){
      const q=b.nearest(p,b.mercs);
      if(q.d<39)p=pos(q.hit);
    }
    aim=p;
  }else{
    if(!command)return;
    const k=command;
    if(b.ability(k,p)){
      command='';aim=null;
      say('Wither · 100% HP over 5s',GREEN,1);
    }else if(b.cool[k])say('Recharging · '+Math.ceil(b.cool[k])+'s',GOLD,1);
    else if(k==='wither'&&b.mercs.some(m=>!m.boss&&m.protection>0&&dist(p,m)<=b.witherRadius))
      say('Wait for the shields to drop',ICE,1);
    else say('Choose an uninfected merc',GOLD);
  }
  hud();
}
let touches=new Map(),press=null,pinch=0;
function local(e){const r=cv.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
cv.addEventListener('pointerdown',e=>{
  if(!b||screen)return;
  const p=local(e);touches.set(e.pointerId,p);cv.setPointerCapture(e.pointerId);
  if(touches.size===1){press={...p,drag:false};if(command)aim=v.world(p.x,p.y)}
  else {press=null;if(command)aim=null;pinch=dist(...touches.values())}
});
cv.addEventListener('pointermove',e=>{
  if(!v||screen)return;
  let p=local(e),prev=touches.get(e.pointerId);
  if(!prev){if(command&&e.pointerType==='mouse')aim=v.world(p.x,p.y);return}
  touches.set(e.pointerId,p);
  if(touches.size===2){
    const [a,c]=touches.values(),d=dist(a,c);
    if(pinch>2)v.scaleAt(v.zoom*d/pinch,(a.x+c.x)/2,(a.y+c.y)/2);
    pinch=d;$('zoom').innerHTML=icon(v.zoom>1.01?'out':'zoom');
  }else if(press){
    if(dist(p,press)>7)press.drag=true;
    if(press.drag&&v.zoom>1.01&&!command){v.dx+=p.x-prev.x;v.dy+=p.y-prev.y;v.place()}
    else if(press.drag&&(!b.started||command)){aim=v.world(p.x,p.y);hud()}
  }
});
cv.addEventListener('pointerup',e=>{
  if(v&&!screen&&press&&(!press.drag||v.zoom<=1.01||command)){
    let p=local(e);point(v.world(p.x,p.y));
  }
  touches.delete(e.pointerId);press=null;
});
cv.addEventListener('pointercancel',e=>{touches.delete(e.pointerId);press=null});
cv.addEventListener('wheel',e=>{
  if(!v||screen)return;
  e.preventDefault();const p=local(e);v.scaleAt(v.zoom*(e.deltaY<0?1.16:.86),p.x,p.y);
  $('zoom').innerHTML=icon(v.zoom>1.01?'out':'zoom');
},{passive:false});
addEventListener('resize',()=>{if(v){v.resize();v.draw(0,aim,command,data.reduced)}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)window.gamePause();last=0;scene()});
addEventListener('pagehide',window.gamePause);
function run(now){
  requestAnimationFrame(run);
  if(!b||screen||document.hidden)return;
  const dt=last?clamp((now-last)*.001,0,.25):0;last=now;
  if(b.started){
    acc+=dt*speed;
    while(acc>=STEP&&!b.done&&!b.offer){
      b.step();acc-=STEP;
    }
    for(let e of b.events){
      v.push(e);sound.play(e.key,clamp(e.x/b.f.W*2-1,-1,1),e);
      if(e.key==='adapt'){
        const perk=groupEffects.find(row=>row[0]===e.bonus);
        const move=bonusMoves[e.bonus],color=bonusColors[e.bonus];
        if(move){
          const btn=$('cmd-'+move);
          btn.style.setProperty('--bonus',color);
          btn.classList.add('boosted');
          btn.insertAdjacentHTML('beforeend','<span class="boostIcon">'+icon(perk[1])+'</span>');
          btn.setAttribute('aria-label',move+' · '+perk[2]+'. '+perk[3]);
        }
        sound.play('upgrade');say('Horde bonus · '+perk[2],color,2.6);
      }
      if(e.key==='turn'&&e.first)say('Tap Horde to see shared upgrades',ICE,2.3);
      if(e.key==='radio'&&b.call)say(bossInbound()?'Boss wave · Mech inbound':b.call.amount+' called · '+(b.call.caller?'Medic #'+b.call.caller.id:'Auto call'),GOLD,1.8,true);
      if(e.key==='jam')say('Radio silenced · Wave stopped',GREEN,1.9,true);
      if(e.key==='wave'&&e.n>0){
        if(e.folded)say((e.elite?'Mech + ':'')+e.n+(e.n===1?' Merc':' Mercs')+' · +'+e.stars+'★ shared',GOLD,2.6,true);
        else if(!e.elite)say('Wave '+b.wave+' · '+e.n+' reinforcements',GOLD,1.9,true);
      }
      if(e.key==='mech')say('Mech '+e.star+'★ · '+(e.gold?'+'+e.rank+'★ · '+e.gold+' gold':e.n?packLabel(e.n)+' absorbed':'Wave '+b.wave),e.gold?GOLD:ICE,2.2,true);
      if(e.key==='wreck')say('Mech down · +5 DNA · Blood Moon · '+e.rank+'★',GOLD,2.6,true);
      if(e.key==='virusJump')say('Wither spread',GREEN,1.1,true);
      if(e.key==='pickup'&&e.mechPack)say('Merc claimed +'+e.rank+'★ mech pack',GOLD,1.9,true);
    }
    b.events.length=0;
    if(b.offer){
      acc=0;hud();v.draw(0,aim,command,data.reduced);showEvolution();return;
    }
  }
  if(now>toastUntil)$('toast').classList.remove('on');
  if(now-lastHUD>85){hud();lastHUD=now}
  v.draw(dt*speed,aim,command,data.reduced);
  if(b.done)finish();
}
settings();save();homeUI();requestAnimationFrame(run);
