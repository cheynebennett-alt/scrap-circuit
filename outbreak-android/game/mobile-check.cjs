// Offline mobile regression harness. On a Linux runner use
// node game/mobile-check.cjs path/to/index.html
// For a local logic/rendering run without a browser, add --canvas.
// Browser mode has no package dependencies. Each viewport runs in its
// own iframe because headless Chrome can adjust the top-level height.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const htmlPath=process.argv[2]||'game/dist/index.html',source=fs.readFileSync(htmlPath,'utf8');
const canvasOnly=process.argv.includes('--canvas');
const legacy=process.argv.includes('--baseline');
const views=[[360,800],[800,360],[320,568],[892,412]];
const raw=source.match(/<script>([\s\S]*?)<\/script>/);
if(!raw||!raw[1].trim().endsWith('})();'))throw Error('Unexpected game script format');
if(!source.includes(legacy?'V131':'V133'))throw Error('Wrong package version');
function checkGame(width,height,dom,old){
  const verify=(ok,...why)=>{if(!ok)throw Error(why.join(' '))};
  const text=node=>node.textContent.replace(/\s+/g,' ').trim();
  const tagCount=cls=>($('dialog').innerHTML.match(new RegExp('class="'+cls+'(?:\\s|")','g'))||[]).length;
  const checkText=()=>{
    const d=$('dialog');
    verify(!/\b(?:undefined|NaN|Infinity|null)\b/.test(d.innerHTML),'invalid display value');
    if(!dom)return;
    for(const el of [d,d.querySelector('.content'),...d.querySelectorAll('.splitPreview,.waveReport,.sharePreview,.floorPack,.kitSummary')]){
      if(!el||!el.clientWidth)continue;
      verify(el.scrollWidth<=el.clientWidth+2,'horizontal clipping',el.className,el.scrollWidth,el.clientWidth);
    }
  };
  function click(selector,actionName){
    if(!dom)return action(actionName);
    const el=document.querySelector(selector);
    verify(el&&!el.disabled,'missing control',selector);
    el.scrollIntoView({block:'center'});
    const r=el.getBoundingClientRect();
    verify(r.width>0&&r.height>0,'invisible control',selector);
    el.click();
  }
  const dismiss=()=>click('#dialog .title [data-a="close"]','close');
  const ar=innerWidth/innerHeight>=1.3;
  verify(innerWidth===width&&innerHeight===height,'viewport',innerWidth,innerHeight);
  data.fx=false;data.music=false;settings();
  click('[data-a="sectors"]','sectors');click('[data-a="level-6"]','level-6');
  click('#home [data-a="start"]','start');verify(b.endless&&!b.started,'Lockdown start');
  function reset(){
    b=new Battle(6,ar,{},60211,true);b.units=[];b.refresh();b.started=true;b.time=10;b.tick=300;b.next=50;
    $('fight').hidden=false;$('plan').hidden=true;$('bossMeter').hidden=true;$('arena').classList.remove('mechLive');
    v=new View(cv,b);v.resize();hud();
  }
  function render(){
    last=0;acc=0;lastHUD=0;run(performance.now()+300);
    verify(!b.done&&!b.offer,'unexpected simulation end');
    hud();v.draw(.06,aim,command,false);v.draw(.06,aim,command,true);
    verify(cv.width>0&&cv.height>0,'invalid canvas');
  }
  const keys=k=>[packWeapons[k.weapon].name,packAbilities[k.ability].name,ammoTypes[k.ammo].name];
  const identity=k=>[k.weapon,k.ability,k.ammo].join('/');
  const gearText=(el,kits)=>{
    const t=text(el).toLowerCase();
    for(const k of kits)for(const name of keys(k))verify(t.includes(name.toLowerCase()),'missing kit item',name,t.slice(0,280));
  };
  if(!old){
    reset();
    const people=playableKinds.map((kind,i)=>b.spawn(b.f.floor[i*3],0,0,kind));
    for(const [i,u] of people.entries())b.promote(u,16+i);
    for(const u of people)verify(new Set(u.upgrades.slice(0,3)).size===3,'repeated opening');
    const host=b.spawn(b.f.floor[36],0,0,'commander');host.hp=0;b.turn(host);host.protection=0;
    b.refresh();b.commandAuras();render();
    click('[data-a="mercs"]','mercs');
    const showList=()=>{
      if(!dom)return;
      const el=document.querySelector('.abilitySummary');
      verify(!!el,'missing ability summary');el.open=true;
      for(const node of document.querySelectorAll('.holders'))node.open=true;
      for(const node of document.querySelectorAll('.unitRow'))node.open=true;
      for(const node of document.querySelectorAll('.skillLine,.abilitySummary'))verify(node.scrollWidth<=node.clientWidth+2,'summary width',node.scrollWidth,node.clientWidth);
    };
    showList();checkText();
    verify($('dialog').innerHTML.includes('Commander')&&$('dialog').innerHTML.includes('Merc upgrades'),'missing Merc skills');
    for(const u of people)for(const id of u.upgrades)verify($('dialog').innerHTML.includes(specialties[id][0]),'skill not listed',id);
    dismiss();
    b.promoteZombie(host,32);
    let choices=0;
    showEvolution();
    while(b.offer){
      const fixed=b.tick;b.step();verify(fixed===b.tick,'choice not paused');
      checkText();const id=b.offer.ids[0];
      click('[data-a="evolve-'+id+'"]','evolve-'+id);choices++;
    }
    verify(choices===6&&host.lord==='blood'&&host.ascended,'Blood Lord preview');
    click('[data-a="inspect"]','inspect');showList();checkText();
    for(const word of ['Blood Lord','Consumer','Devour','Shared upgrades'])verify($('dialog').innerHTML.includes(word),'missing horde detail',word);
    dismiss();
    b.stats.mechsDestroyed=4;b.wave=25;
    const target=b.spawnMech();target.protection=0;b.refresh();render();
    b.hurtMerc(target,target.max*1e5);b.refresh();
    verify(b.offer?.type==='legend'&&b.bossDNA===5,'legend not offered');showEvolution();checkText();
    const lg=b.offer.ids[2];click('[data-a="evolve-'+lg+'"]','evolve-'+lg);
    verify(!b.offer&&b.legends[lg],'missing legend');
    click('[data-a="inspect"]','inspect');verify($('dialog').innerHTML.includes(legendaryInfo[lg][0]),'missing legendary summary');
    checkText();dismiss();
  }
  const scenarios=old?[2]:[0,2,5,8];
  for(const count of scenarios){
    reset();b.wave=10;
    const kits=Array.from({length:count},(_,i)=>({weapon:weaponKeys[i%weaponKeys.length],ability:abilityKeys[(i*5+1)%abilityKeys.length],ammo:i%2?'ricochet':'penetration'}));
    if(count===8)kits[5]={...kits[0]};
    const make=(i,extras)=>({...pos(b.f.floor[i+2]),life:Infinity,ready:99,rank:1,...extras});
    b.packs=[make(0),make(1),make(2),...kits.map((k,i)=>make(i+3,{...k,rank:1+i%3,mechPack:true}))];
    let expected=13+kits.reduce((n,k,i)=>n+1+i%3,0);
    const boss=b.spawnMech();b.refresh();
    verify(boss.star===expected&&boss.gear===count&&b.packs.length===0,'arrival stats',boss.star,boss.gear,expected);
    const inventory=count?kits:boss.reserveKits;
    if(!old)verify(inventory.length===(count||5),'initial kit count',count);
    if(count===8){
      b.awardKill(boss,{team:'zombie',star:17});expected+=17;
      b.awardKill(boss,{team:'zombie',star:31,summoned:true});
      verify(boss.killStars===17&&boss.star===expected,'Mech kill rewards');
    }
    render();verify(!$('bossMeter').hidden&&$('bossState').textContent.includes(expected+'★'),'boss meter',expected);
    click('#bossMeter','boss');verify(screen==='mercs'&&$('dialog').innerHTML.includes('mechRow'),'boss row');
    if(count===8)verify($('dialog').innerHTML.includes('+17★ earned.')&&$('dialog').innerHTML.includes('×2 identical kits'),'kill and stacked gear preview');
    if(!old)verify(tagCount('splitPreview')===1&&tagCount('sharePreview')===5,'split preview',tagCount('splitPreview'),tagCount('sharePreview'));
    if(dom){
      const row=document.querySelector('.mechRow');
      verify(row.open,'boss details not open');gearText(row,kits);
      if(!old){
        const preview=row.querySelector('.splitPreview');
        const items=[...preview.querySelectorAll('.sharePreview')];
        verify(items.length===5,'split count',items.length);
        items.forEach((el,i)=>{
          el.querySelector('summary')?.click();
          const actual=inventory.filter((_,j)=>j%5===i),n=actual.length;
          const rank=Math.floor(expected/5)+Number(i<expected%5);
          const t=text(el).toLowerCase();
          verify(t.includes(rank+'★')&&t.includes(n?n+' kit':'stars only'),'preview mismatch',count,i,t);
          gearText(el,actual);
        });
      }
    }
    checkText();dismiss();
    const noRoll=()=>{throw Error('UI or death replaced existing loot')};
    if(!old)b.gearRoll=b.ammoRoll=noRoll;
    boss.protection=0;b.hurtMerc(boss,1e12);b.refresh();
    const drops=b.packs.filter(p=>p.mechPack&&!p.used);
    verify(drops.length===5&&drops.reduce((n,p)=>n+p.rank,0)===expected,'wreck payout');
    if(!old){
      const paid=drops.flatMap(p=>p.kits);
      verify(paid.map(identity).sort().join(',')===inventory.map(identity).sort().join(','),'gear changed during split',count);
      drops.forEach((p,i)=>verify(p.kits.length===Math.floor(inventory.length/5)+Number(i<inventory.length%5),'uneven split'));
    }
    render();b.time+=2;v.draw(.09,null,'',false);
    click('[data-a="mercs"]','mercs');verify(screen==='mercs'&&tagCount('floorPack')===5,'drop listing',tagCount('floorPack'));
    if(!old)verify(tagCount('kitSummary')===5,'missing kit summaries',tagCount('kitSummary'));
    if(dom){
      click('.packPanel > summary','');
      const listed=[...document.querySelectorAll('.floorPack')];verify(listed.length===5,'DOM listing');
      listed.forEach((el,i)=>{
        const p=drops[i],t=text(el).toLowerCase();
        verify(t.includes('+'+p.rank+'★'),'pack stars',i,t);
        if(!old){
          const summary=text(el.querySelector('.kitSummary')).toLowerCase(),n=p.kits.length;
          verify(summary.includes(n?n+' kit':'stars only'),'kit count',i,n,summary);
          gearText(el,p.kits);
          if(!n)verify(!el.querySelector('.ammoMod,.upgradeCard'),'phantom equipment');
        }
      });
    }
    checkText();dismiss();
    if(!old){
      const carrier=b.spawn(drops[0],1,0,'scout');b.refresh();
      b.collectPack(carrier,drops[0]);verify(carrier.star===drops[0].rank&&carrier.gear===drops[0].kits.length,'collector payout');
      b.wave=15;const later=b.spawnMech();b.refresh();
      verify(later.star===15+expected-carrier.star&&later.gear===inventory.length-carrier.gear,'next Mech payout');
      render();
    }
  }
  reset();b.wave=39;b.next=b.time;
  b.reinforcements();verify(b.call&&b.call.amount===247,'wave 40 planned',b.call?.amount);
  b.time=b.call.arrival;b.tick=Math.round(b.time/STEP);b.reinforcements();render();
  if(old)return 'v131 baseline, boss and floor panels, wave 40';
  const report=b.lastWave;
  verify(report&&report.requested===247&&report.folded>0&&report.arrived+report.folded===247,'missing wave totals');
  const roster=b.mercs.filter(m=>!m.boss),bonuses=roster.map(m=>m.waveBonus||0);
  verify(roster.length===report.arrived&&bonuses.reduce((x,y)=>x+y,0)===report.stars,'bonus total');
  verify(Math.max(...bonuses)-Math.min(...bonuses)<=1,'bonus imbalance');
  verify(!b.pendingWave&&!/queue/i.test($('wave').textContent),'pending wave');
  click('[data-a="mercs"]','mercs');verify(tagCount('waveReport')===1&&$('dialog').innerHTML.includes(report.stars+'★'),'missing wave report');
  if(dom){
    const reportText=text(document.querySelector('.waveReport')).replaceAll(',','');
    for(const value of [report.arrived,report.folded,report.stars])verify(reportText.includes(String(value)),'incorrect report',value,reportText);
    verify(!/queue|waiting for space/i.test(text($('dialog'))),'obsolete queue');
  }
  checkText();dismiss();
  return 'Both counters, Commander, Consumer, Blood Lord, legendary choice, 0/2/5/8 kits, previews and exact payouts. Wave 40 sent '+report.arrived+' and split '+report.stars+' stars from '+report.folded+' omitted Mercs.';
}
function inject(w,h,browser){
  const test='('+checkGame.toString()+')('+w+','+h+','+browser+','+legacy+')';
  const invoke=browser?
    'window.addEventListener("load",()=>document.fonts.ready.then(()=>{try{qaReport("PASS "+'+test+')}catch(e){qaReport("FAIL "+e+" "+e.stack)}}));':
    'globalThis.testResult='+test+';';
  // Keep UI handlers, simulation, normal HUD update and draw code intact.
  // Drive frames synchronously to make all four scenarios replayable.
  const script=raw[1].trim().slice(0,-5).replaceAll('requestAnimationFrame(run);','');
  return script+'\n'+invoke+'\n})();';
}
function browserRun(w,h){
  const chrome=process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(f=>fs.existsSync(f));
  if(!chrome)throw Error('Google Chrome or Chromium missing');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mobile133-'));
  const prelude=`
  function qaReport(message){window.parent.postMessage({report:message},'*')}
  addEventListener('error',e=>qaReport('FAIL '+e.message+' at '+e.lineno));
  addEventListener('unhandledrejection',e=>qaReport('FAIL '+e.reason));
  `;
  const inner=source.replace(raw[0],()=>'<script>'+prelude+inject(w,h,true)+'</script>');
  const outer=`<!doctype html><meta charset=utf-8><style>body{margin:0}</style><pre id="report">WAITING</pre>
  <iframe width="${w}" height="${h}" style="display:block;border:0"></iframe><script>
  const frame=document.querySelector('iframe'),out=document.querySelector('pre');
  window.addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data?.report&&!out.textContent.startsWith('FAIL'))out.textContent=e.data.report});
  frame.srcdoc=${JSON.stringify(inner).replaceAll('<','\\u003c')};
  </script>`;
  const file=path.join(temp,'case.html');fs.writeFileSync(file,outer);
  try{
    const flags=['--headless=new','--disable-background-networking','--no-first-run','--disable-extensions','--disable-default-apps','--disable-sync','--disable-gpu','--disable-dev-shm-usage','--no-sandbox','--mute-audio','--window-size=1100,1250','--force-device-scale-factor=1','--virtual-time-budget=10000','--user-data-dir='+temp+'/profile','--dump-dom',require('node:url').pathToFileURL(file).href];
    const r=spawnSync(chrome,flags,{encoding:'utf8',maxBuffer:32*1024*1024,timeout:45000});
    if(r.error)throw r.error;
    const msg=r.stdout.match(/<pre id="report">([\s\S]+?)<\/pre>/)?.[1];
    if(r.status||!msg?.startsWith('PASS '))throw Error([w,h,msg,r.stderr.slice(-580)].join(' '));
    return msg;
  }finally{fs.rmSync(temp,{recursive:true,force:true,maxRetries:3})}
}
function canvasRun(w,h){
  const vm=require('node:vm'),{createCanvas,Path2D,ImageData,DOMMatrix}=require('@napi-rs/canvas');
  const nodes=new Map(),stub=()=>{};
  const element=(tag='div')=>{
    const extras={parentNode:{classList:{toggle:stub}},hidden:false,textContent:'',innerHTML:'',style:{setProperty:stub},dataset:{},classList:{toggle:stub,add:stub,remove:stub},focus:stub,addEventListener:stub,append:stub,setAttribute:stub,querySelector:()=>element(),querySelectorAll:()=>[]};
    return tag==='canvas'?Object.assign(createCanvas(200,200),extras,{clientWidth:w,clientHeight:Math.max(150,h-(w<h?190:96))}):extras;
  };
  const document={body:element(),hidden:false,activeElement:null,createElement:element,querySelector:()=>element(),querySelectorAll:()=>[],addEventListener:stub,getElementById:k=>{
    if(!nodes.has(k))nodes.set(k,element(k==='cv'?'canvas':'div'));return nodes.get(k);
  }};
  const context={console,document,performance,setTimeout,clearTimeout,Path2D,ImageData,DOMMatrix,addEventListener:stub,requestAnimationFrame:stub,innerWidth:w,innerHeight:h,devicePixelRatio:1,
    localStorage:{getItem:()=>null,setItem:stub},matchMedia:q=>({matches:q.includes('aspect')&&w/h>=1.3})};
  context.window=context;
  vm.runInNewContext(inject(w,h,false),context,{filename:'mobile-game-'+w+'x'+h,timeout:30000});
  return 'PASS canvas and generated markup only. '+context.testResult;
}
for(const [w,h] of views)console.log(w+'x'+h,(canvasOnly?canvasRun:browserRun)(w,h));
