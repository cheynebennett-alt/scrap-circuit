// Tactical mode fits a body to two tiles. True size follows the full growth
// multiplier even when a single sprite would cover the map.
function fieldBodyScale(u,trueSize=false){
  const shape=u.boss?1.8:u.golem?1.32:u.summoned?.8:u.kind==='cqc'&&u.team==='zombie'?1.1:u.kind==='heavy'?1.13:(u.kind==='scout'||u.kind==='sniper') ? .94 : 1;
  const size=u.scale||1;
  return shape*(trueSize?size:Math.min(2,size));
}
const fieldRankY=u=>-Math.round(17*fieldBodyScale(u)+7);
const fieldBarY=u=>Math.round(17*fieldBodyScale(u)+2);
// Both the tracer and the recoiling barrel use the same local mounts.
function mechMuzzle(side,angle,fire){
  const reach=13-2*fire,dx=Math.cos(angle),dy=Math.sin(angle);
  return {x:12*side*dy+reach*dx,y:-2-11*side*dx+reach*dy};
}

// Three-quarter tactical rigs. Cache the painted layers once per silhouette. Limbs,
// heads, recoil, attack, conversion and rank move independently in world space.
const drawActor = (() => {
  const art = new Map(), ink='#050f13', bone='#fff4d8', lime='#c1ff24', amber='#ff6727', tau=Math.PI*2;
  const guns={rifle:25,heavy:30,sniper:33,flame:24,scout:36,grenadier:26,medic:23};
  const giantDensity=6, giantSide=128*giantDensity;
  let giantCtx;
  function paint(key, x,y,w,h, fn,cache=art){
    let a=cache.get(key);
    if(a) return a;
    function raster(density){
      const sheet=document.createElement('canvas');
      sheet.width=w*density;sheet.height=h*density;
      const c=sheet.getContext('2d'); c.scale(density,density); c.translate(-x,-y); c.lineJoin='round'; c.lineCap='round';
      function path(d,color,width=0,edge=ink){
        const p=new Path2D(d);
        if(color){c.fillStyle=color; c.fill(p)}
        if(width){c.strokeStyle=edge; c.lineWidth=width; c.stroke(p)}
      }
      function dot(a,b,r,color,width=0){
        c.beginPath(); c.arc(a,b,r,0,tau); c.fillStyle=color;c.fill();
        if(width){c.strokeStyle=ink; c.lineWidth=width;c.stroke()}
      }
      fn(c,path,dot);
      return sheet;
    }
    const normal=raster(3);
    let enlarged;
    a=(ctx,ox=0,oy=0)=>{
      if(ctx===giantCtx&&!enlarged)enlarged=raster(giantDensity);
      ctx.drawImage(ctx===giantCtx?enlarged:normal,x+ox,y+oy,w,h);
    };
    cache.set(key,a);return a
  }
  // A shared path has only a handful of distinct appearances. Paint each
  // once. A weak reference per fighter avoids rescanning its DNA every frame.
  // Keep these combinations separate from the permanent class sprite atlas.
  const looks=new WeakMap(), variants=new Map();
  // Keep the silhouette readable at tactical scale. Rank accents grow
  // independently from unit scale and never change contact footprints.
  const accent=n=>1+.1*Math.min(3,Math.max(0,n-1));
  const grafts=new Map(), dye={blood:'#ff5f73',unholy:'#a2ff37',frost:'#70d7ff'};
  function graft(u){
    const genes=u.evolutions,bonus=u.hordeBonus;
    if(!genes&&!bonus)return null;
    const cached=looks.get(u);
    if(cached&&cached.genes===genes&&cached.through===u.evolvedThrough&&cached.bonus===bonus)return cached.look;
    const n=schoolLedger(u);
    const key=[n.blood,n.unholy,n.frost,bonus,...Object.keys(genes||{}).sort()].join('/');
    let look=variants.get(key);
    if(look===undefined){
      if(variants.size>=40){variants.clear();grafts.clear()}
      look=null;
      if(n.blood+n.unholy+n.frost){
        const main=n.blood>=n.unholy&&n.blood>=n.frost?'blood':n.unholy>=n.frost?'unholy':'frost';
        const layer=(id,x,y,w,h,fn)=>paint('graft'+id+key,x,y,w,h,(c,p,d)=>{
          c.save();fn(c,p,d);c.restore();
          if(id==='eyes')return;
          // Glaze the exposed rim and shade the side facing the floor.
          c.save();c.globalCompositeOperation='source-atop';
          c.fillStyle=ramp(c.createLinearGradient(x+w*.25,y,x+w*.79,y+h),
            '#f3efe470','#82909822','#16233763','#080e1ebf');
          c.fillRect(x,y,w,h);c.restore();wear(c,24,20,144);
        },grafts);
        const e=genes||{};
        // Swollen spore chimneys along the spine. A new mutation can
        // sprout a vent, an acid sac, a rattle or a hooked feeler.
        const spine=n.unholy&&layer('spore',-34,-23,32,46,(c,p,d)=>{
          const power=Math.min(5,n.unholy);
          c.translate(-.85*(power-1),0);
          if(e.magnet)p('M-14 2Q-31 6 -25 16L-23 10L-20 16L-17 11L-20 8L-13 6','#caff36',1.5);
          if(e.molt)p('M-8 5L-18 14L-25 11L-19 17L-13 16L-7 12Z','#61bf18',1.6);
          if(e.dread)p('M-13 -1L-26 -6L-29 1L-26 7L-20 1L-23 -2L-12 6Z','#76c02a',1.5);
          for(const s of [-1,1]){
            c.save();c.scale(1,s);
            p('M-6 4Q-10 19 -19 14L-15 7L-18 1L-10 -3Z','#296a24',1.7);
            if(e.cloud||power>=2){
              p('M-11 8L-20 19L-25 14L-16 3Z','#66bf27',1.6);
              d(-22,16,3.9,'#b9ff27',1.4);d(-22,16,2.1,'#234e24');
            }
            d(-15,10,5,'#7cd11e',1.5);d(-14,9,2.6,'#d8ff3e');d(-14,8,1,'#ffffdf');
            if(e.venom)p('M-14 9Q-20 15 -17 19Q-14 22 -13 18L-11 13Z','#deff3b',1.2);
            if(e.specialist)d(-22,9,2.8,'#f1ff75',1.3);
            c.restore();
          }
          if(e.burst)p('M-17 -6L-27 -10L-24 -4L-28 -2L-22 5L-24 9L-13 5Z','#e4ff3a',1.5);
          infection(c,p,d,-16,0,7.6,'#acf24f');infection(c,p,d,-11,4,2.4);
          if(e.dread){d(-17,-1,3.3,ink);d(-18,-2,1.3,'#adff34')}
          if(power>=3){d(-25,5,2.8,'#acff34',1.4);d(-26,-8,2,'#eeff67',1)}
        });
        // Veined crimson antlers and enamel ornaments hug the skull.
        const crown=n.blood&&layer('blood',-24,-26,46,47,(c,p,d)=>{
          const power=Math.min(5,n.blood);
          c.save();c.translate(0,-.9*(power-1));
          if(e.gift)p('M-7 -7L-16 -14L-17 -8L-12 -7L-17 -4L-8 -2Z','#f04769',1.5);
          if(e.link)p('M-9 -9Q-19 -10 -21 -2Q-15 -7 -12 -4L-6 -7Z','#ff496a',1.3);
          if(e.hide||power>=2)p('M-9 -3L-13 -8L-9 -14L-4 -11L2 -13L8 -11L11 -6L7 -3L3 -7L-1 -3Z','#a71947',1.6);
          if(e.bone||power>=3)p('M-6 -6L-10 -17L-3 -13L1 -21L4 -12L10 -17L8 -7Z','#ffe0b7',1.4);
          for(const s of [-1,1]){
            c.save();c.scale(s,1);
            p('M1 -7Q9 -9 11 -17Q14 -7 7 -4L3 -3Z','#ad193b',1.8);
            p('M3 -7Q9 -8 11 -15Q11 -7 6 -6L4 -4Z',bloom(c,8,-9,8,'#ffb696','#cf364e','#85252d'));
            p('M7 -9L11 -15L9 -10Z','#fff4cf');c.restore();
          }
          p('M-4 -8L0 -14L4 -8L1 -4L-2 -5Z','#f92450',1.4);
          p('M-3 -8L0 -12L-1 -8L2 -8L0 -6Z','#ffc2ad');
          if(e.vitality)p('M-5 -13Q-8 -20 0 -16Q7 -20 5 -13L0 -9Z','#ff305e',1.5);
          if(e.mend)p('M-2 -16H1V-13H4V-10H1V-7H-2V-10H-5V-13H-2Z',bone,1.3);
          c.restore();
          if(e.hunger)p('M-4 4L0 9L5 11L11 8L8 13L2 14L-4 10Z','#eb2349',1.6);
          if(e.leeching||power>=2){
            p('M-3 4L1 5L1 11ZM6 5L10 4L8 12Z',bone,1.3);
            d(8,13,1.9,'#ff2449',1);
          }
        });
        // Blue crystal blades move with each arm, even during a bite.
        const claw=n.frost&&layer('frost',-11,-12,44,27,(c,p,d)=>{
          const power=Math.min(5,n.frost);
          if(e.speed||power>=2)p('M8 1L-9 7L-3 8L-6 11L8 8L12 4Z','#3792ed',1.7);
          if(e.echo)p('M4 9L-6 13L8 11L15 6Z','#afffff',1.2);
          if(e.spines||power>=3)p('M2 2L2 11L7 7L12 13L13 5L19 9L18 2Z','#6eeeff',1.6);
          p('M2 -4L11 -6L16 -3L14 5L8 8L2 5L0 0Z','#1742a1',1.8);
          p('M2 -3L10 -5L13 -3L8 2L10 6L3 4Z',bloom(c,7,-5,14,'#effcfe','#5ec5f3','#27669d','#132b42'));
          p('M2 -3L10 -5L4 -2L3 1Z','#dbfaff');
          if(e.pack)p('M4 -2L10 -4L8 1L12 1L7 5L4 3L6 0Z','#b6faff',1);
          if(e.fury)p('M2 -4L4 4M6 -5L8 3M10 -5L12 2',null,1.3,'#c9ffff');
          c.translate(.7*(power-1),0);
          p('M9 -3L16 -6L23 -4L18 -2L22 3L15 2L13 5Z','#2773d2',1.7);
          p('M10 -3L16 -5L22 -4L15 -3L19 1L13 0L13 3Z','#8dfaff');
          if(e.talons||power>=2)p('M14 -4L22 -8L29 -6L21 -4L16 -1L28 5L20 5L13 1Z','#aef8ff',1.5);
          if(e.frostbite)d(17,0,3.2,'#dbffff',1.3);
        });
        const eyes=layer('eyes',-8,-6,25,23,(c,p,d)=>{
          p('M-4 -2L3 0L2 3L-2 2ZM7 0L10 -2L10 1L7 3Z',dye[main],1.2);
          d(0,.5,.85,bone);d(8.5,.4,.7,bone);
          if(e.fangs)p('M0 5L4 5L2 13ZM8 5L11 5L10 12Z','#8cf7ff',1.2);
          if(bonus){
            const tint=dye[schoolOf(bonus)];
            if(bonus==='rescue')p('M-6 0H-4V2H-2V4H-4V6H-6V4H-8V2H-6Z',tint,1);
            else if(bonus==='overcharge')p('M-6 -1L-2 1L-5 3L-2 4L-7 8L-5 5L-8 3Z',tint,1);
            else if(bonus==='winter')p('M-5 -1L-2 3L-5 8L-8 3Z',tint,1);
            else if(bonus==='rush')p('M-8 0L-2 3L-8 6L-5 3Z',tint,1);
            else if(bonus==='mist'){d(-5,1,2,tint,1);d(-3,4,2,tint,1);d(-6,6,1.6,tint,1)}
            else p('M-5 -1Q1 7 -5 7Q-11 7 -5 -1Z',tint,1);
            d(-5,2,.85,bone);
          }
        });
        look={main,spine,crown,claw,eyes,
          horn:accent(n.blood),spore:accent(n.unholy),blade:accent(n.frost)};
      }
      variants.set(key,look);
    }
    looks.set(u,{genes,bonus,through:u.evolvedThrough,look});
    return look;
  }
  const unitHalo=(type,color)=>paint(type,-24,-24,48,48,(g)=>{
    const glow=g.createRadialGradient(0,0,3,0,0,23);
    glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
    g.fillStyle=glow;g.fillRect(-24,-24,48,48)
  });
  const muzzle=kind=>paint('muzzle'+kind,-18,-18,44,36,(_,p)=>{
    if(kind==='scout'){
      p('M-7 0L2 -3L0 -10L7 -3L24 0L6 3L0 10L2 3Z','#36cbff');
      p('M-4 0L5 -2L21 0L5 2Z',bone);return;
    }
    p('M-6 0L-2 -2L3 -11L4 -3L20 -5L9 -1L24 3L7 2L0 12L1 3Z','#ff922b');
    p('M-4 0L4 -4L3 -1L13 1L4 1L1 5L1 2Z','#ffffc8')
  });
  // Screen-facing shoulder gear stays legible as the shooter pivots.
  const specialty=k=>paint('spec-'+k,-12,-15,24,30,(c,p,d)=>{
    if(k==='medic'){
      p('M-4 -6V-9H4V-6',null,2.4);
      p('M-8 -4L-6 -7H6L8 -4V6L5 8H-6L-8 6Z','#177760',2.2);
      p('M-7 -3L-5 -6H5L7 -3V3L5 5H-7Z','#69efbf');
      p('M-2 -5H2V-2H5V2H2V5H-2V2H-5V-2H-2Z','#073832');
      p('M-6 -4L-4 -6H0L-4 -4Z',bone);
    }else if(k==='shield'){
      p('M-9 -6L0 -10L9 -6L8 3L5 7L0 11L-5 7L-8 3Z','#72cfff',2.3);
      p('M-6 -4L0 -7L6 -4L5 2L0 7L-5 2Z','#154574');
      p('M0 -7L6 -4L5 2L0 7Z','#217ecc');
      p('M-4 -3L0 -5L4 -3L0 -1ZM-4 0L0 2L4 0L0 5Z','#d4faff');
    }else if(k==='ricochet'){
      p('M-6 -8H5L8 -5V4L4 8H-6L-8 5V-5Z','#70431b',2.2);
      p('M-7 5L-6 -6H4L6 -4V-2H-4L0 3L4 1L-1 7Z','#ffd061');
      p('M-5 2L-1 -4L7 0',null,2.1,bone);
      p('M0 -11L-1 -7L2 -10L2 -6L7 -7L3 -4L6 -1L0 -3L-4 -2L-3 -7Z','#ffd061',1.1);
      d(0,-5,1.55,bone);
    }else if(k==='dash'){
      p('M-8 -8L-3 -6L1 -8L9 0L1 8L-3 6L-8 8L-6 0Z','#663878',2);
      p('M-7 -7L0 0L-7 7L-6 2L-4 0L-6 -2ZM0 -7L8 0L0 7V3L3 0L0 -3Z','#efa0ff');
      p('M-1 -6L6 0L2 -2Z',bone);
    }else if(k==='command'){
      p('M-4 -5V-12M3 -4V-8',null,3.2);
      d(-4,-11,2.8,'#ffec78',1);
      p('M-7 -5H7V7L4 9H-5L-7 7Z','#f4a434',2.2);
      p('M-5 -3H5V1H-5ZM-4 3H4V5H-4Z',ink);
      p('M-4 -1L0 -4L4 -1',null,1.6,bone);
    }else if(k==='multishot'){
      d(0,0,10,'#75461f',2);
      p('M-6 3L5 -7M-5 5L8 -1M-7 0L-1 -8',null,2.6,'#ffdf84');
    }else if(k==='shrapnel'){
      p('M-9 -8L-2 -5L1 -11L4 -4L10 -5L6 0L10 5L3 4L1 10L-3 5L-9 7L-6 0Z','#ffac31',2.1);
      p('M-4 -4L0 -2L3 -5L3 0L5 3L1 2L-2 5L-2 1L-6 0Z',bone);
      d(0,0,2.1,'#ae2b10');
    }else if(k==='fuse'){
      d(0,1,8.5,'#ffe38a',2.1);d(0,1,6,'#722c15');
      p('M-3 -7V-10H3V-7Z','#ff9143',1.7);
      p('M0 -4V1L4 3',null,2.8,bone);
    }else if(k==='stimulant'){
      p('M-8 5L2 -5L5 -2L-5 8L-9 9Z','#176964',2);
      p('M-7 2L0 -5L5 0L-2 7Z','#adff47',1.6);
      p('M-5 3L1 -3',null,1.8,bone);
      p('M1 -1L6 -6M3 -9L9 -3',null,4);
      p('M1 -1L6 -6M3 -9L9 -3',null,2,'#6cffd0');
    }else if(k==='focus'){
      d(0,0,9,'#83def1',2);d(0,0,6.5,'#153c5b');
      p('M0 -9V-4M0 9V4M-9 0H-4M9 0H4',null,2.4,bone);
      d(0,0,2.6,'#ff754b');
    }else if(k==='pierce'||k==='penetration'){
      p('M-9 4L0 -5L9 -9L5 0L-4 9Z','#77baf6',2.2);
      p('M-7 4L1 -4L6 -6L-4 6Z',bone);
      p('M-5 0L0 5',null,2.2,ink);
    }else{
      const col=(typeof specialties!=='undefined'&&specialties[k]?.[1])||rust;
      d(0,0,9.7,ash,1);
      p(k==='parry'||k==='bladeguard'?'M-7 -4L0 -8L7 -4L5 4L0 8L-5 4Z':k==='mender'?'M-2 -7H2V-2H7V2H2V7H-2V2H-7V-2H-2Z':
        k==='pin'||k==='suppress'?'M-9 -6L8 -2L8 2L-9 6L-4 1L2 0L-4 -1Z':'M-6 7L-4 1L-8 -2L-3 -1L7 -8L4 0L1 2L1 7L-2 4Z',col,.6)
    }
  });
  const chevrons=double=>paint('chevron'+double,-9,4,18,12,(_,p)=>{
    const path=double?'M-6 9L0 7L6 9M-6 13L0 11L6 13':'M-6 11L0 9L6 11';
    p(path,null,5);p(path,null,2.4,'#ffdd56');
  });
  // A small set of flame frames lets a whole horde burn without generating
  // gradients or particle systems for every unit on every frame.
  const embers=frame=>paint('burn'+frame,-25,-32,50,49,(c,p,d)=>{
    for(const side of [-1,1]){
      const k=(frame+(side>0?3:0))%8;
      const tip=[-17,-21,-15,-12,-18,-19,-12,-14][k];
      c.save();c.scale(side,1);
      p('M5 10L9 4L8 -5L13 -1L14 '+tip+'L20 -5L19 0L23 -5L21 8L16 13L10 14Z','#ff5220',1.8,'#831e0e');
      p('M8 10L13 4L15 '+(tip+8)+'L18 5L20 3L17 11L12 13Z','#ffbb24');
      p('M11 11L15 4L16 10Z','#ffffbb');
      c.fillStyle='#ffc640';c.fillRect(13+(k%3)*2,tip-7,3,3);
      c.restore()
    }
  });
  // Cache glyphs, not every possible rank. Rank growth cannot exhaust the
  // texture cache on an endless run.
  function badge(ctx,level,offset){
    let label=String(level);
    if(level>=10000){
      const group=Math.min(5,Math.floor(Math.log10(level)/3));
      label=Math.floor(level/1000**group)+['','k','M','B','T','Q'][group];
    }
    const width=17+label.length*8;
    ctx.fillStyle=ink;ctx.fillRect(-width/2,offset-7.5,width,15);
    paint('rankIcon',-8,-8,16,16,(_,p)=>{
      p('M0 -7L2 -2L7 -2L3 1L4.5 6L0 3L-4.5 6L-3 1L-7 -2L-2 -2Z','#ffda47')
    })(ctx,-width/2+7.5,offset);
    for(let i=0;i<label.length;i++){
      const glyph=label[i];
      paint('rankDigit'+glyph,-5,-8,10,16,c=>{
        c.font='bold 14px sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.fillStyle='#fff8d6';c.fillText(glyph,0,.6,8)
      })(ctx,-width/2+19+8*i,offset)
    }
    return width;
  }
  // Use travelled distance for footfalls so a snare slows the animation and
  // a wall stops it. Keep the render phase separate from combat and portraits.
  const strides=new WeakMap();
  function footwork(u,time,runner,z){
    let gait=strides.get(u);
    if(!gait){
      gait={phase:(u.id||0)*9.1,time,x:u.x,y:u.y,walk:0,bearing:u.angle||0};
      strides.set(u,gait);
    }
    const dt=Math.max(0,Math.min(.1,time-gait.time)),x=u.x-gait.x,y=u.y-gait.y;
    gait.time=time;gait.x=u.x;gait.y=u.y;
    if(!time||!u.moving||u.airHeight){
      gait.walk=0;gait.bearing=u.angle||0;
      return gait
    }
    if(z)gait.bearing=u.angle||0;
    else if(x||y)gait.bearing=Math.atan2(y,x);
    // One shambling cycle spans 22 world units. Runners extend their
    // stride at speed, with a cadence limit for sprints and pounces.
    const travel=z?dt*Math.hypot(u.vx||0,u.vy||0):Math.min(3,Math.hypot(x,y));
    gait.phase=(gait.phase+Math.min(.94,travel*tau/(runner?29:22)))%tau;
    // Uneven weight transfer leaves the trailing foot behind a little longer.
    if(!z||runner)gait.walk=Math.sin(gait.phase);
    else if(travel)gait.walk=.8*Math.sin(gait.phase+.28*Math.sin(gait.phase));
    return gait;
  }
  // The mech has an independent gait, a stabilised cockpit, and a cannon on
  // each shoulder. Cache the steelwork and animate only its joints and lights.
  function mechArt(){
    if(art.has('mech'))return art.get('mech');
    const red='#f33e27',dark='#981d24',steel='#7394a5',edge='#d3faff';
    const foot=paint('mechFoot',-6,-7,13,14,(_,p,d)=>{
      p('M-2 -6H4V-2L5 1V5H-5V1L-2 -2Z','#3c5368',1.8);
      p('M-4 1H4V4H-4Z',steel);
      p('M-4 1H4V2.5H-4Z',edge);
      p('M-1 3H2V5H-1Z',ink);
      d(1,-2,2.2,'#ff8830',1.1);
    });
    const frame=paint('mechFrame',-21,-18,42,32,(c,p,d)=>{
      p('M-10 -8H10V4L5 10H-5L-10 4Z','#3b5066',2.3);
      p('M-6 6L0 8L6 6L4 9H-4Z','#93b3c0');
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        p('M7 -6V-15H12V-7Z',steel,1.7);
        p('M8 -14H11V-12H8Z',bone);
        p('M6 -10L10 -12H15L18 -8V3L14 6H8L6 -1Z',dark,2);
        p('M8 -9L11 -11H15L17 -8V-5H8Z',red);
        p('M10 -10L11 -11H15L16 -9H9Z','#ffca8d');
        p('M8 1H17L14 5H9Z','#ffae27');
        p('M10 1H12L10 5H8ZM14 1H16L14 5H12Z',ink);
        d(12,-3,5,'#536a81',1.6);
        d(12,-3,3.2,ink);
        c.restore();
      }
    });
    const gun=paint('mechGun',-6,-6,22,12,(_,p,d)=>{
      p('M-2 -3H8L9 -4H13V4H9L8 3H-2Z','#304a61',1.8);
      p('M0 -2H8V-1H0ZM9 -3H12V-1H9Z',edge);
      p('M4 -1H8V1H4Z',ink);
      p('M9 -1H12V3H9Z',steel);
      p('M12 -2H13V2H12Z','#ff8424');
      d(-.5,0,3.9,steel,1.6);d(-.5,0,2,ink);d(-.5,0,1,'#ffca5c');
    });
    const hull=paint('mechHull',-12,-17,24,29,(_,p,d)=>{
      p('M-9 -9L-5 -14H5L9 -9V2L4 8H-4L-9 2Z',dark,2.2);
      p('M-8 -8L-5 -13H5L8 -8V-2L4 6H-4L-8 -2Z',red);
      p('M-8 -8L-5 -13H5L7 -10H-4L-8 -5Z','#ffac76');
      p('M-2 -14H2L3 -10H-3Z',bone);
      p('M-8 -9L0 -7L8 -9L6 -3L0 -1L-6 -3Z',ink,1.2);
      p('M-6 -7L0 -6L6 -7L4 -5L0 -4L-4 -5Z','#ff5435');
      p('M-8 -2L-5 0L-3 5L-8 2ZM8 -2L5 0L3 5L8 2Z',steel);
      d(0,3,5.4,steel,1.6);d(0,3,4,ink);d(0,3,3,'#ff8a1f');
      d(0,3,1.7,'#ffffd9');
    });
    const result={foot,frame,gun,hull};art.set('mech',result);return result;
  }
  function drawMech(g,u,time){
    const {foot,frame,gun,hull}=mechArt(),a=u.angle||0,fire=u.firing||0;
    const gait=time&&u.moving?Math.sin(time*8):0,dx=Math.cos(a),dy=Math.sin(a);
    g.fillStyle='#010711a8';g.beginPath();g.ellipse(0,10,16,6,0,0,tau);g.fill();
    for(const s of [-1,1]){
      foot(g,s*(7+gait*dx*2),10+s*gait*dy*2-Math.max(0,s*gait*2));
    }
    g.save();g.translate(0,-Math.abs(gait));frame(g);
    for(const s of [-1,1]){
      const mount=mechMuzzle(s,a,0);
      g.save();g.translate(mount.x,mount.y);g.rotate(a);gun(g,-13-2*fire,0);g.restore();
    }
    // Leave the central optic visible even when the far gun crosses it.
    g.translate(dx*.88,dy*.8);hull(g);
    g.fillStyle='#fffcde';g.fillRect(-1.6+dx*2.8,-6.5,3.2,2.2);
    const charging=u.protection>0;
    g.save();g.translate(0,3);
    const brightness=.38+.07*Math.sin(time*(charging?7:4));
    g.scale(brightness,brightness);
    unitHalo(charging?'mechShield':'mechHeat',charging?'#32f8ffff':'#ff7522e0')(g);
    g.fillStyle='#fffde3';g.beginPath();g.arc(0,0,4,0,tau);g.fill();g.restore();
    if(u.flash>0){
      g.globalAlpha*=Math.min(.8,u.flash);
      unitHalo('hit','#ffffefff')(g);
    }
    g.restore();
  }
  // Materials are compiled once per part. Fine grain and chipped edges remain
  // attached to the equipment when a limb rotates. The simulation RNG is never
  // sampled by the atlas, including for enlarged sprites.
  const ramp=(g,...colors)=>{
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
  };
  const strip=(c,y,r,...stops)=>ramp(c.createLinearGradient(0,y-r,0,y+r),...stops);
  const bloom=(c,x,y,r,...stops)=>ramp(c.createRadialGradient(x,y,0,x,y,r),...stops);
  const steel=['#f3efdd','#acb9b7','#64716f','#3b4449','#20292c','#97acb1'];
  const armourPaint=['#e5ebde','#93a4a5','#5c696c','#334045','#17242b','#435761'];
  const ash='#182125',rust='#d49651';
  function wear(c,w=18,h=18,count=94){
    c.save();c.globalCompositeOperation='source-atop';
    let state=11322+w*8+h;
    const next=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<count;i++){
      const x=(2*next()-1)*w,y=(2*next()-1)*h;
      c.fillStyle=i%3?'#110b055c':'#fffde377';
      c.fillRect(x,y,next()*1.25+.15,next()*.58+.11)
    }
    c.restore()
  }
  function ellipse(c,x,y,a,b,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fill()
  }
  function scar(c,p,d,x,y,w,h,v=false){
    c.save();c.translate(x,y);c.rotate(v?.88:-.62);c.scale(w,h);
    p('M-1 0Q-.55 -1 1 0Q.3 .99 -1 0Z','#541e21',.15,'#e2b096');
    p('M-.67 -.05L.65 .04',null,.25,'#160e15');
    p('M-.4 -.32L-.1 .35M.06 -.29L.31 .31',null,.08,'#b48b63');c.restore()
  }
  const tactical={
    heavy:['#f7e6bf','#b5a48b','#776855','#4b473f','#2e3233','#717161'],
    scout:['#cadfda','#73948e','#4d6867','#344749','#273033','#4d5a59'],
    medic:['#fffdf3','#e4e3d8','#a3bcb9','#758481','#495756','#7c8e88'],
    cqc:['#c2d7dc','#657986','#3c515d','#2c383f','#182129','#59636c']
  };
  const shoulderTones={heavy:'#ffa738',scout:'#8ee2fe',medic:'#21b99a',cqc:'#f7b955'};
  const gear=(k)=>tactical[k]||armourPaint;
  function dome(c,x,y,w,h,tones){
    c.save();c.translate(x,y);c.scale(w,h);
    ellipse(c,0,.09,1.05,1.07,'#11181ed9');
    ellipse(c,0,0,1,1,bloom(c,-.26,-.49,1.51,...tones));c.restore();
  }
  function plate(c,p,shape,col,width=.73){
    p(shape,col,width,'#050b0f');
  }
  function medicMark(c,x,y,size){
    c.save();c.translate(x,y);c.scale(size,size);
    c.fillStyle='#047165';c.fillRect(-1.1,-1.1,2.2,2.2);c.fillStyle='#fafff0';
    c.fillRect(-.35,-.91,.7,1.82);c.fillRect(-.91,-.35,1.82,.7);c.restore()
  }
  function sack(c,p,d,x,y,scale,tone){
    c.save();c.translate(x,y);c.scale(scale,scale);
    plate(c,p,'M-2.6 -2.5L1.8 -2.6L2.6 -1.8V2L1.8 2.5H-1.9L-2.6 2Z',strip(c,0,2.7,...tone));
    p('M-2 -2L-.3 -1.8V2M-1.4 -1.9V1.9',null,.5,'#282721');
    d(.85,0,.62,'#b7b19c',.4);c.restore()
  }
  function mercBody(kind){
    const heavy=kind==='heavy',scout=kind==='scout',medic=kind==='medic',cq=kind==='cqc',col=gear(kind);
    return paint('vest'+kind,-24,-23,44,46,(c,p,d)=>{
      // Utility belt and back frame sit underneath the shoulder blades.
      if(cq){
        c.save();c.rotate(-.63);
        plate(c,p,'M-21 -5L0 -5V-2H-19L-22 -3Z',strip(c,-3.5,1.5,...armourPaint));
        p('M-19 -5V-2M-17 -5V-2M-13 -5V-2',null,.77,rust);c.restore()
      }
      plate(c,p,'M-13 -7L-7 -9L3 -10L8 -6L8 6L4 10L-7 9L-14 5Z',strip(c,0,9,'#abb2a4','#635f53','#3e4645','#262d2c','#191f20'));
      for(const s of [-1,1]){
        c.save();c.scale(1,s);
        sack(c,p,d,-10,6,.94,col);
        if(heavy){
          sack(c,p,d,-9,10,1.1,armourPaint);
          for(let i=0;i<3;i++){
            const y=5.3+i*2.2;
            c.fillStyle=strip(c,y,1.05,'#e0b475','#9c7142','#49361e');c.fillRect(-17,y-1,5,2);
            c.fillStyle='#222628';c.fillRect(-16,y-1,.7,2)
          }
        }
        if(cq)for(let x=-10;x<=-2;x+=3.2){
          plate(c,p,'M'+x+' 4l3 .9 -1 6 -3 -.5Z',strip(c,7,4,...col));
          d(x+1,9,.5,rust)
        }
        c.restore();
      }
      plate(c,p,'M-8 -7L1 -9L5 -8L9 -3V4L6 8L-1 9L-9 7Z',strip(c,0,9,...col));
      for(let s of [-1,1]){
        c.save();c.scale(1,s);
        p('M-9 5L1 7L6 5',null,2.1,'#191e20');
        p('M-9 4.4L1 6.4L6 4.4',null,.6,'#b5b9a0');
        p('M-4 4.7L-1 5.3L-1.7 7.4L-4.5 7Z',null,.62,'#a3a391');c.restore()
      }
      if(medic){
        plate(c,p,'M-16 -6L-11 -8L-7 -6L-6 6L-12 8L-16 6Z',strip(c,0,8,...col));
        p('M-14 -7V7M-8 -6V6',null,1,'#32625d');
        medicMark(c,-11,.1,2.7);
        p('M-9 -7L-20 -11',null,1.45,ink);p('M-10 -7L-19 -11',null,.54,'#cfe7dd');
      }else if(heavy){
        plate(c,p,'M-16 -5H-8V5H-16Z',strip(c,0,5,...armourPaint));
        p('M-14 -5V5M-10 -5V5',null,1.1,'#2c3333');
        for(let i=0;i<5;i++)p('M-13 '+(-3+i*1.5)+'h2',null,.65,ink);
      }
      if(scout){
        for(let n=0;n<8;n++){
          const y=n*2-7;
          p('M-5 '+y+'l-12 -1 3 1 -5 1 7 1 6 -.6Z',n%2?'#a7b5a0':'#384c48')
        }
      }
      wear(c);
    })
  }
  function mantlet(kind){
    return paint('mantlet'+kind,-12,-8,22,16,(c,p,d)=>{
      const heavy=kind==='heavy',cq=kind==='cqc',med=kind==='medic';
      if(!heavy)c.scale(cq?.97:.87,.91);
      ellipse(c,-1,0,7.9,6.4,'#0b101ba0');
      const coat=gear(kind);
      plate(c,p,'M-7 -4L-2 -6L4 -5L6 -1L5 3L2 5L-6 5L-8 1Z',bloom(c,-1,-3,10,...coat));
      p('M-7 -3L-2 -5L4 -4',null,.72,'#ede7c6');
      p('M-5 3.4L2 3.4L4 1',null,.7,'#151b1d');
      if(med)medicMark(c,-.8,-.4,3);
      else{
        p('M-4 -4V3.7M-2 -4.6V3.5',null,1.75,shoulderTones[kind]||rust);
        if(cq)p('M1 -3L3 0L1 2M.5 -2V2',null,.7,'#fbe2ae');
        if(heavy){
          d(1.55,-1.3,.68,'#ebe4c6',.31);d(1.55,1.2,.68,'#b8b19a',.31);
        }
      }
      wear(c,8,6,35);
    })
  }
  function mercHead(kind){
    return paint('helm'+kind,-13,-13,29,26,(c,p,d)=>{
      const heavy=kind==='heavy',med=kind==='medic',scout=kind==='scout',cq=kind==='cqc';
      const coat=gear(kind),mount=heavy?'#fcb63a':scout?'#81e1f4':med?'#4bf0d1':'#e1bd84';
      // A recessed ballistic visor and respirator below the helmet rim.
      ellipse(c,0,1,9.1,7.7,'#071214aa');
      plate(c,p,'M0 -5.4L5 -5.5L7.8 -3L9 0L7 4L4 5.8L0 5Z',strip(c,0,6,...armourPaint));
      if(cq){
        for(let y=-2;y<=2;y+=1)p('M6 '+y+'h2',null,.56,'#121719')
      }
      p('M1 -5L6 -5L7.1 0L6 4.9L2 5Z','#15222b');
      p('M4.5 -4L5.5 -4.3L6.1 -.9L5.1 -1.3ZM5 1L5.9 .8L5.1 4.3L4.5 4Z',mount);
      dome(c,-1.7,0,6.9,6.1,coat);
      if(scout){
        p('M3 -6Q-4 -10 -9 -4L-11 -3L-9 -.5L-11 4L-8 3L-10 6L-5 5Q0 8 4 5L2 1Z',bloom(c,-3,-3,11,...coat),.54);
        p('M3 -5Q-8 -6 -9 2Q-4 -1 3 4M-3 -3L-9 -2L-6 -5',null,.56,'#4e6560');
        p('M3 -4L-6 1L-9 5M0 -4L-8 0',null,.47,'#ced9bd')
      }else{
        p('M-6 -4Q-8 0 -6 4L-4 5Q-6 0 -4 -5Z',ash);
        p('M-5 -4Q-7 0 -5 4',null,.75,'#9c9e89');
        for(const sign of [-1,1]){
          c.save();c.scale(1,sign);
          plate(c,p,'M-4 4L1 4L2 6L0 7L-4 6Z',strip(c,5.6,1.5,...armourPaint),.5);
          d(-1.6,5.7,.59,mount);
          c.restore()
        }
      }
      if(heavy||cq){
        p('M-4 -1L-2 -1.5L3 -1L3.2 1H-2Z',heavy?'#ec932d':'#c8854b');
        p('M-3 -.52H3',null,.5,'#f7de90')
      }
      if(med)medicMark(c,-1.1,0,2.7);
      p('M3.3 -5.3Q5 .2 3.4 5.2',null,1.7,'#121b22');
      p('M2.6 -5.4Q4.4 0 2.6 5.4',null,.56,'#dadccb');
      if(scout||heavy){
        p('M3 -1.35H6.2V1.35H3Z',strip(c,0,1.3,...armourPaint),.5);
        d(6.3,-.16,.84,mount,.29);
      }
      wear(c,8,6,44);
    })
  }
  function firearm(kind){
    const heavy=kind==='heavy',scout=kind==='scout',end=guns[kind]||23;
    return paint('gun'+kind,-9,-10,50,21,(c,p,d)=>{
      const gunmetal=['#e5eef0','#739094','#424d55','#161b21','#394248'];
      const section=(x,y,w,h,col=gunmetal)=>{
        c.fillStyle='#070f12';c.fillRect(x-.38,y-h/2-.36,w+.76,h+.85);
        c.fillStyle=strip(c,y,h/2,...col);c.fillRect(x,y-h/2,w,h);
      };
      // Collapsible stock, ejection port, receiver and barrel jacket.
      plate(c,p,'M-7 -3L-1 -1H4V1H-2L-6 3H-7Z',strip(c,0,3,...gunmetal));
      section(-7,0,1,6);section(1,0,13,5.2);
      section(11.5,0,end-12,2.25);
      section(11.7,0,heavy?12:scout?10:6,heavy?4.6:3.6,heavy?gear(kind):gunmetal);
      for(let i=13;i<(heavy?23:scout?21:17);i+=1.55){
        c.fillStyle=ink;c.fillRect(i,-1,.6,2)
      }
      c.fillStyle='#aeae99';c.fillRect(3.8,-2.4,8.5,.41);
      c.fillStyle='#0c1115';c.fillRect(6.4,-1.24,3.7,1.5);
      c.fillStyle='#e1a551';c.fillRect(7,-.8,3,.65);
      section(end-(scout?7:3),0,scout?7:3,3.3);
      section(end-2.45,0,1,3.45);
      if(scout){
        section(2,-.9,11,2.9);section(1,-.9,2,4);section(11.1,-.9,3,5);section(6.5,-.9,2.4,3.8);
        p('M14 -2.8V1',null,.86,'#71e3fa');
        for(const sign of [-1,1])p('M18 '+sign+'l6 '+3*sign,null,1.1,'#273035')
      }else if(heavy){
        section(4,4.85,7.4,5.1,gear(kind));
        for(let i=0;i<8;i++){
          c.save();c.translate(6.4-i*1.4,3.4+.33*i);c.rotate(-.26);section(-.6,0,1.06,4.1,['#f9d483','#956024','#d19a4e']);c.restore()
        }
        section(1.5,-1.1,4.9,2.2);
        p('M7 -1.8V-.1',null,.66,'#ffbf69')
      }else{
        section(4,-.6,6,2.6);d(10,-.6,.86,'#30f5bd');
        section(8,2.6,3.4,1.6)
      }
      wear(c,25,3,20)
    })
  }
  const blade=()=>paint('sword',-11,-7,45,14,(c,p,d)=>{
    plate(c,p,'M-9 -1H0V1H-9Z',strip(c,0,1,...armourPaint));
    for(let i=-8;i<0;i++)p('M'+i+' -1l.5 2',null,.43,'#c49e66');
    plate(c,p,'M0 -1.85Q14 -1 31 -3.8L26 -.45Q14 2.4 0 1.8Z',strip(c,-.6,2.6,...steel),.87);
    p('M1 .65Q17 .8 30 -3.45L26 -.45Q12 2.25 1 1.74Z','#efffff');p('M3 -.66L25 -2.4',null,.67,'#afe6fa');
    p('M2 -1Q12 -.53 22 -2L9 -.34H2Z','#374850');
    p('M13 -1.56L16 -1.88L14 .5L11 .8Z','#ffffffb0');
    plate(c,p,'M-1.5 -5L1.2 -5L.3 -1L1 5L-1.5 5Z',strip(c,0,5,'#ffbf69','#926936','#f1cd7a','#654520'));
    d(-8.8,0,1.25,rust,.59);
  });
  const flesh={
    heavy:['#f3deb2','#b1ae75','#747c54','#3b5341','#243830','#47623a'],
    scout:['#f3e0b8','#adb491','#85937d','#566653','#343b37','#394638'],
    cqc:['#f4c7ac','#d09481','#a05a50','#6d3935','#311d22','#76504a'],
    medic:['#e2edf0','#a1b7b1','#778589','#413e55','#28213b','#676576'],
    golem:['#ffd3a1','#cf5343','#963339','#642430','#3b1620','#802025'],
    rifle:['#c8ccb5','#a5a886','#889579','#54644a','#384139','#343c34']
  };
  const skin=k=>flesh[k]||flesh.rifle;
  const robe=['#cabcd2','#87678b','#56395f','#34213d','#1f1429','#513263'];
  const scorched=['#dcc8ba','#827375','#472d35','#21181f','#371820'];
  function infection(c,p,d,x,y,r,color='#b4cd43'){
    d(x,y,r,bloom(c,x-r*.24,y-r*.48,r*1.5,'#f1f7a9',color,'#616b23','#222c22'),.54);
    d(x-r*.32,y-r*.45,r*.2,'#fbffbb');
    p('M'+x+' '+(y+r*.82)+'l'+(-.4*r)+' '+(-.26*r)+'l'+(-.24*r)+' '+(-r*.45),null,.42,'#693b2a')
  }
  function infectedTorso(kind){
    const witch=kind==='medic',brute=kind==='heavy',leap=kind==='scout',beast=kind==='cqc',rock=kind==='golem',tones=skin(kind);
    return paint('corpse'+kind,-24,-22,45,44,(c,p,d)=>{
      if(witch){
        plate(c,p,'M-6 -9Q-10 -11 -15 -8L-13 -5L-19 -5L-15 -2L-20 1L-15 2L-18 7L-13 5L-15 10L-6 9L4 6L5 -7Z',strip(c,0,11,...robe));
        for(let i=-3;i<=3;i++)p('M-4 0L-16 '+(i*2.2)+'L-9 '+(i*2.8)+'Z',i%2?'#c9a4c15a':'#130d246f')
      }
      if(leap)c.scale(1.11,.76);
      if(rock||beast)c.scale(1.17,1.16);
      // Opposing latissimus ridges wrap the ribs. Dark central groove
      // around a narrow segmented spine gives the torso a hunched profile.
      dome(c,-4,0,9,8.6,witch?robe:tones);
      for(const side of [-1,1]){
        c.save();c.scale(1,side);
        plate(c,p,'M-11 2Q-8 3 -7 7Q-4 11 3 11L9 6L7 0L-3 -.8Z',bloom(c,2,3,10,...(witch?robe:tones)),.42);
        for(let j=0;j<5;j++){
          const x=1-j*1.95,y=9-j*.82;
          const curve='M'+x+' .7q-2.7 2.5 .3 '+y;
          p(curve,null,2.1,'#261d22a0');
          p(curve,null,1.12,beast?'#f3c8a4':witch?'#8e839b':'#ccc998ad');
          p('M'+(x+.15)+' 1q-.4 .4 -.55 2',null,.5,'#fff6d1')
        }
        if(brute){
          // Corroded vest hardware, ruptured chemical canisters.
          c.save();c.translate(-9,6);c.rotate(-.45);
          plate(c,p,'M-8 -3H3L5 -2V2L3 3H-8Z',strip(c,0,3,'#e1df96','#98b02b','#414c1c','#2b3523'));
          p('M-5.5 -3V3M1.3 -3V3',null,1.9,ash);p('M-6 -3V3M1 -3V3',null,.54,'#c8cfba');
          d(-8.5,0,2.2,'#4e593f',.69);d(-8.7,0,1.2,'#bfef35');
          c.restore();infection(c,p,d,-3,5.1,2.3);
        }
        if(witch){
          p('M-4 5L.6 10L5 9L8 4L-2 -.5Z',bloom(c,2,4,8,...robe),.6);
          p('M-3 6L.5 9.1L5 8.3L7 6',null,.67,'#dbb47f');d(2,8,1.25,'#e6b6e8',.37)
        }
        if(beast){
          infection(c,p,d,-7,6,2.15);scar(c,p,d,-1,6,4,2,true);
          p('M1 7Q-6 8 -6 13L-3 11L-3 14L3 11L6 4Z',bloom(c,2,8,7,...tones),.66);
          p('M-6 12L1 9L-2 12',null,.74,'#ce9d80')
        }
        if(rock){
          plate(c,p,'M-7 0L-10 6L-12 13L-5 10L0 13L8 8L4 1Z',bloom(c,-5,6,11,...scorched));
          p('M-10 7L-5 6L-4 2L0 3L-1 6L2 9L-4 7L-7 10L-4 6Z','#e44b38');
          p('M-5 4L-3 4L-2 6',null,.67,'#ffd187')
        }
        c.restore()
      }
      if(!witch)for(let j=0;j<8;j++){
        const x=5-j*2.4;
        plate(c,p,'M'+x+' -1l1.9 -.5 .3 1.5 -.6 1.2 -1.6 -.4 -.65 -.95Z',strip(c,0,1.6,'#fff1bf','#b0a482','#57422f'),.37)
      }
      if(brute||beast)infection(c,p,d,-9,-1,brute?3.5:2.85);
      if(leap){infection(c,p,d,-9,0,2.42);infection(c,p,d,-6.5,-2,1.26)}
      if(rock){
        d(-5,0,5.9,bloom(c,-5,-1,7,'#ffffb2','#ff7b34','#da1827','#5e1f28'));
        p('M-8 -4L-7 -1L-9 1L-9 3M-4 5L-5 2L-2 1L-3 -2L0 -4',null,1.6,'#451c23')
      }
      wear(c,14,10,115)
    })
  }
  function infectedHead(kind){
    const witch=kind==='medic',brute=kind==='heavy',leap=kind==='scout',beast=kind==='cqc',rock=kind==='golem',tone=skin(kind);
    return paint('skull'+kind,-18,-16,34,32,(c,p,d)=>{
      ellipse(c,-1,.6,8,7,'#0810149a');
      if(witch){
        plate(c,p,'M7 -4L2 -8L-8 -7L-16 -3L-11 0L-15 5L-3 6L2 8L8 3Z',bloom(c,1,-5,13,...robe));
        for(let i=-3;i<=3;i++){
          p('M1 '+i+'Q-4 '+(i*3)+' -13 '+(i*2),null,.6,i%2?'#bea4c9':'#503257')
        }
      }
      if(leap)c.scale(1.08,.88);
      // Irregular jaw, sunken sockets and cheekbones replace the old
      // continuous eye band. The brow remains readable at tactical scale.
      plate(c,p,'M2 -5L6 -4L7 -2L9 -1L8 3L5 4L2 5Z',strip(c,0,5,...tone));
      p('M4 -3L7.6 -2L9.6 0L8 2L5 3L6 0Z','#361921');
      for(let i=-2;i<=2;i++)p('M6 '+i+'l1.8 .3 -1 .35Z',bone);
      dome(c,-.85,0,6.7,5.7,rock?scorched:witch?robe:tone);
      for(const sign of [-1,1]){
        c.save();c.scale(1,sign);
        p('M2 1L3 4.5L6 4L4.8 1.1Z',ash);
        p('M.5 1L-2 4L3 5L6 4L3 3Z',bloom(c,1,2,5,...tone),.44);
        p('M3.8 .9L5.4 2.5L4.4 3.8L3.6 2.4Z',rock?'#ff8545':witch?'#d88df5':'#bafe2d');
        d(4.3,2,.54,'#fffede');
        if(beast||brute||rock){
          p('M0 3L-6 8L-4.6 4L-7.8 4.2L-3 .4Z',bloom(c,-2,3,6,...(rock?scorched:tone)),.53);
          p('M1.8 4L-4 5.2L-1 3.2Z',rock?'#ff6527':'#ded5a8')
        }
        if(witch){
          p('M-9 4Q-1 12 6 5L2 1Q-2 6 -9 4Z',strip(c,5,4,...robe),.52);
          p('M1 2Q-2 5 -6 5',null,.68,'#c1a894')
        }
        c.restore()
      }
      if(rock){
        p('M-6 3L-3 0L-4 -4L-2 -1L1 -4L-.2 1L-3 1Z','#eb492d');
        p('M-5 2L-2 .6L-1 -2',null,.45,'#ffe692')
      }else if(!witch){
        scar(c,p,d,-1,-1,3.6,2.1);
        infection(c,p,d,-3.9,1.5,1.17)
      }
      wear(c,8,6,33)
    })
  }
  function mantle(kind,tail){
    const wizard=kind==='medic',palette=wizard?robe:gear('scout');
    return paint('cloak'+kind+tail,-19,-12,23,25,(c,p)=>{
      const path=tail?'M1 -8L-8 -6L-15 -8L-11 -2L-17 -.3L-8 1L-14 3L-11 5L-14 8L-4 7L1 9Z':
        'M1 -7Q-6 -11 -16 -8L-12 -1L-15 8Q-7 6 1 10Z';
      plate(c,p,path,strip(c,0,10,...palette),.57);
      for(let k=-2;k<=2;k++){
        p('M1 '+(k*2.9)+'q-8 -2 -12 .3l8 .76Z',k%2?'#060f1c63':'#e2e6d43f')
      }
      if(!wizard)for(let i=0;i<11;i++){
        const y=(i*11)%14-7;
        p('M'+(-i%5)+' '+y+'l-9 1 4 -2Z',['#253834a0','#bdb997ae','#586948c9'][i%3]);
      }
      wear(c,14,8,60)
    })
  }
  function limb(kind,z,part){
    const shoe=part==='foot',claw=part==='hand',rock=kind==='golem',beast=kind==='cqc',leap=kind==='scout',witch=z&&kind==='medic';
    const col=z?skin(kind):gear(kind);
    return paint((z?'raw':'kit')+kind+part,-9,-9,28,18,(c,p,d)=>{
      if(claw){
        if(!z){
          dome(c,0,0,3.5,2.7,armourPaint);
          for(let i=-2;i<=1;i++)p('M'+i+' -1.2v2.6',null,.46,ink);
          return;
        }
        if(rock){
          dome(c,.4,0,5,4,scorched);
          for(let i=-2;i<2;i++){
            const x=i===-2?2:i===1?2.6:3.3,y=i*1.98+.84;
            dome(c,x,y,2.8,1.39,scorched);
            p('M'+(x+.2)+' '+(y-1)+'l2 .93 -2.8 .43',null,.46,'#f77347')
          }
          p('M-3 -3L-2 -.6L-3 .1L-.4 1L-1.5 3',null,.65,'#ff8152');
          return
        }
        if(beast)c.scale(1.14,1.14);
        dome(c,.6,0,4.4,3.7,rock?scorched:col);
        for(let i=-2;i<=2;i++){
          const y=i*1.15,x=(leap?12:witch?10:rock?6:8)-i*i*.8;
          const segment='M2 '+y+'Q'+(x-1)+' '+(y*2)+' '+x+' '+(y*1.8-1);
          p(segment,null,rock?2.6:1.98,ash);p(segment,null,rock?1.9:1.26,rock?'#ad3734':col[2]);
          if(!rock)p('M'+(x-1.2)+' '+(y*1.8-.75)+'l2.9 -1.8 -2 2.6Z',witch?'#eed5ff':'#faebb2',.33)
        }
        return
      }
      if(shoe){
        plate(c,p,'M-5 -2L0 -3L5 -2L6 0L5 2L-4 2.7Z',strip(c,0,3,...(z?col:armourPaint)));
        p('M-2 -2V2M0 -2V2M2 -2V2',null,.75,'#1c221f');
        return
      }
      const leg=part==='leg',upper=part==='upper';
      if(leg)c.scale(1,.8);
      const shape=upper?'M-2 -3Q3 -6 10 -3L12 -2V2Q5 5 -2 3Z':'M-2 -2L2 -3.8L11 -2V2L2 3.5L-2 2Z';
      plate(c,p,shape,strip(c,0,4,...(witch&&upper?robe:col)),.66);
      if(z){
        p('M-1 -2Q5 -3 10 -.8Q5 -2 2 -.4Z',col[1]);
        p('M0 1Q4 -.8 10 1.15Q5 .4 1 2Z',rock?'#fa633d':'#592928');
        if(!leg)scar(c,p,d,3,.8,3,1.66,true);
        if(upper&&(kind==='heavy'||rock||beast)){
          dome(c,-.3,0,6.4,5.7,rock?scorched:col);
          p('M-4 2L-8 5L-7 2L-3 -.5L-4 -2L-6 -6L-1 -4L0 0Z',rock?'#ac312a':'#c2b291',.5);
          if(!rock)infection(c,p,d,1,-1,1.6)
        }
      }else{
        p('M1 -3L.2 2L3 1L4 -3M5 -2L4 2L6 2L7 -2Z','#25302e99');
        p('M2 -1L3 2M6 -.5L8 2',null,.5,'#b9c0ae');
        if(!upper){
          plate(c,p,'M-1 -2L3 -3L8 -2L7 2L0 3L-2 1Z',strip(c,0,3,...armourPaint),.44);
          p('M1 -2L.6 2M6 -2L5.6 2',null,.66,'#171e24');
        }
      }
      wear(c,11,4,22)
    })
  }
  const bioMark=k=>paint('id'+k,-10,-10,20,20,(c,p,d)=>{
    const water=k==='icefall',harvest=k==='harvest',fang=k==='strangle';
    const col=water?'#91e7ff':harvest?'#c2ea58':'#ff8660';
    if(fang)p('M-3 6C-9 3 -9 -8 -1 -7C9 -7 6 6 1 2Q-1 1 2 -2Q-2 -3 -3 0Z',col,1);
    else if(water)p('M0 -9L4 -2L8 -3L4 5H-4L-8 -3L-4 -2Z',col,1);
    else if(harvest){d(0,0,6,col,1);d(-2,0,4,'#314a26');d(3,-4,2,bone)}
    else p('M-4 -6L0 -3L2 -8L6 -3L1 1L5 6L-4 3L-7 0Z',col,1)
  });
  // A multi-segment arm follows each grip. Forearm length in the image
  // shortens with foreshortening. The elbow always bends to the outside.
  function boneSegment(g,layer,x,y,tx,ty,w=1){
    const dx=tx-x,dy=ty-y;
    g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));g.scale(Math.sqrt(dx*dx+dy*dy)*.1,w);layer(g);g.restore()
  }
  function joint(g,rig,sign,tx,ty,w,leg=false){
    const hx=leg?-4:0,hy=(leg?4.1:rig.span)*sign;
    const dx=tx-hx,dy=ty-hy,q=dx*dx+dy*dy+.001;
    const curl=(leg?.49:1)*sign*Math.sqrt(Math.max(.025,((leg?43:108)-q*.25)/q));
    const ex=hx+.47*dx-dy*curl,ey=hy+.47*dy+dx*curl;
    boneSegment(g,leg?rig.leg:rig.upper,hx,hy,ex,ey,w);
    boneSegment(g,leg?rig.leg:rig.lower,ex,ey,tx,ty,w*.96)
  }
  function buildSuit(k,z){
    const key='suit'+k+z;
    if(art.has(key))return art.get(key);
    const rig={chest:z?infectedTorso(k):mercBody(k),face:z?infectedHead(k):mercHead(k),
      plate:!z&&mantlet(k),gun:!z&&(k==='cqc'?blade():firearm(k)),
      span:k==='heavy'?10:k==='golem'||(z&&k==='cqc')?10.8:k==='scout'?7.6:8.8};
    for(const part of ['upper','lower','leg','foot','hand'])rig[part]=limb(k,z,part);
    art.set(key,rig);return rig
  }
  // Two tendrils on each shoulder with different phases and tapered ends.
  const tentacle=i=>paint('coil'+i,-6,-14,33,28,(c,p,d)=>{
    const sine=i===0?'M-2 .8Q6 -14 12 -4T24 -1':'M-2 0Q6 11 12 3T23 5';
    p(sine,null,4.4,'#381f28');p(sine,null,3.35,'#95444d');
    c.save();c.translate(0,-.91);p(sine,null,.91,'#e49a80');c.restore();
    if(!i)p('M21 1Q28 -5 19 -8Q23 -6 21 -2Z','#dbb69f',.42);
    else p('M21 4Q28 8 21 12L25 2Z','#dfb894',.42);
    for(let n=0;n<5;n++)d(n*1.6,1+(i?1:-1)*Math.sin(n*.42)*5,.73,'#e2a394',.37);
    wear(c,19,8,37)
  });
  function drape(g,phase,witch,walk){
    g.save();g.translate(-6,0);
    g.scale(witch?1:.78,witch?1.36:.98);
    g.rotate(.12*Math.sin(phase*.43)+walk*.07);mantle(witch?'medic':'scout',false)(g);
    g.translate(-11,0);g.rotate(.23*Math.sin(phase*.43-1.1)+walk*.11);mantle(witch?'medic':'scout',true)(g);g.restore()
  }
  const infectionCracks=()=>paint('cracks',-10,-10,20,20,(c,p,d)=>{
    p('M-8 -3L-2 -.6L-3 -4L1 -9L-.5 -3L4 -.2L1 4L4 6L-1 5L-2 1L-7 5L-4 0Z','#9abd47',.46);
    d(-3,.1,2.2,'#7fa426');d(0,1.5,1.83,'#d9e577');d(4,1.6,1.32,lime)
  });
  function silhouette(infected,golem){
    const id=golem?'sentinel':infected?'host':'operator';
    return paint('contact'+id,-27,-29,54,55,(c)=>{
      const tone=golem?'#ff5745':infected?'#b0e542':'#ffad49';
      ellipse(c,1,0,26,25,bloom(c,0,-2,27,'#090b12fe','#090f16e8','#00040cb0','#04070a00'));
      ellipse(c,0,1,24,21,bloom(c,0,-1,22,tone+'30',tone+'73',tone+'00'));
      c.beginPath();c.arc(0,0,16.5,.025,Math.PI-.025);
      c.lineWidth=4.1;c.strokeStyle='#080e18ed';c.stroke();
      c.lineWidth=2.45;c.strokeStyle=tone;c.stroke();
      c.beginPath();c.arc(0,0,16.5,1.04,2.1);c.lineWidth=.87;c.strokeStyle='#fff8db';c.stroke()
    })
  }
  function operator(g,u,r,k,t,breath,walk,fire,turn){
    const scout=k==='scout',gunner=k==='heavy',cq=k==='cqc',s=!cq&&Math.cos(u.angle||0)<0?-1:1;
    const kick=t?6.75*fire*fire*(1-fire):0;
    const recoil=kick*(scout?3.65:gunner?1.6:2.5);
    const swing=cq?(fire?(1-fire)**2*(.52+.13*breath)-.95*Math.sin((1-fire)*Math.PI*1.56)*Math.min(1,fire*4):.52+.13*breath):0;
    const gx=cq?15.8+fire*4:0-recoil,gy=cq?2+5*swing:8+.56*breath+.64*walk;
    const aim=cq?swing:(-.04*kick+turn*.65+.019*walk);
    g.save();g.scale(1,s);
    if(scout)drape(g,t*10,false,walk);
    // Hands track rear and fore grips, even when recoil separates the
    // weapon's action from the barrel's support.
    for(let sign=-1;sign<=1;sign+=2){
      const grip=cq?(sign>0?-3:-7):(sign>0?4.5:gunner?16:13.4);
      const tx=gx+Math.cos(aim)*grip,ty=gy+Math.sin(aim)*grip;
      joint(g,r,sign,tx,ty,gunner?1.08:.92)
    }
    r.chest(g);
    for(let i=-1;i<=1;i+=2){
      g.save();g.translate(-.5,i*r.span);g.scale(1,i);g.rotate(.18+i*walk*.04);r.plate(g);g.restore()
    }
    g.save();g.translate(gx,gy);g.rotate(aim);r.gun(g);
    r.hand(g,cq?-3:4.5,1.5);
    if(cq)r.hand(g,-7,-1.1);
    else {
      r.hand(g,gunner?16:13.4,-1.45);
      if(t&&fire>0){
        const d=1-fire;
        g.save();g.translate(7-15*d,4+16*d-21*d*fire);
        g.rotate(.9+d*5);g.globalAlpha*=Math.min(1,fire*3);
        g.fillStyle='#795027';g.fillRect(-2,-.88,4,1.7);
        g.fillStyle='#fbd27e';g.fillRect(-2,-.66,4,.8);g.restore()
      }
      if(fire>.17){
        g.save();g.translate(guns[k]||23,0);g.scale(fire,fire);
        unitHalo(scout?'gunJet':'flare',scout?'#afe2ffc9':'#ffad53cc')(g);
        g.scale(.81,.54);muzzle(scout?'scout':'gun')(g);g.restore()
      }
    }
    g.restore();g.restore();
  }
  function infectedArms(g,u,r,k,t,look,breath,walk,fire,flight,phase){
    const brute=k==='heavy',leap=k==='scout',witch=k==='medic',rock=k==='golem',beast=k==='cqc';
    if(witch)drape(g,t*11,true,walk);
    if(beast)for(const side of [-1,1])for(let i=0;i<2;i++){
      g.save();g.translate(-6,side*(7+3*i));
      g.scale(1,side);g.rotate((i?1.97:3.25)+.28*Math.sin(phase*.28+side+i*1.8)-fire*.56);
      tentacle(i)(g);g.restore()
    }
    r.chest(g);
    if(rock){
      g.save();g.translate(-5,0);const pulse=.45+.17*Math.sin(t*5)**6;
      g.scale(pulse,pulse);unitHalo('bloodcore','#ff5921ee')(g);g.restore()
    }
    if(look?.spine){
      g.save();g.translate(-1,0);const size=.62*look.spore+.025*breath;
      g.scale(size,size);look.spine(g);g.restore()
    }
    for(let s=-1;s<=1;s+=2){
      const push=s===1?fire:fire*fire;
      const leapReach=flight?(flight-.42)*12:0;
      const w=brute||rock?1.39:beast?1.16:leap?.73:.92;
      const tx=(leap?14:witch?11:11.4)+push*7-2.8*s*walk+leapReach;
      const ty=s*((witch?14:rock||beast?12:10)+(witch?2.5:1.1)*Math.cos(phase*.21+s)-push*6+leapReach*.36);
      joint(g,r,s,tx,ty,w);
      g.save();g.translate(tx,ty);g.scale(w,s*w);
      g.rotate(-.33+.14*walk-.28*fire);
      r.hand(g);
      if(look?.claw){
        g.save();g.translate(-3.7,0);g.scale(.68*look.blade,.68*look.blade);look.claw(g);g.restore()
      }
      if(witch){
        g.translate(8+.66*breath,2+Math.sin(phase*.39+s));
        const glow=.55+.18*fire+.08*breath;g.scale(glow,glow);
        unitHalo('wisp','#c370fbda')(g);
        g.fillStyle='#f7d7ff';g.beginPath();g.arc(0,0,2.55,0,tau);g.fill()
      }
      g.restore()
    }
    if(u.traits?.thorns||u.traits?.spring||u.traits?.regen||u.traits?.gorge){
      const tip=u.traits.thorns?'ruptureSlam':u.traits.spring?'icefall':u.traits.regen?'harvest':'strangle';
      g.save();g.translate(-7,7);g.scale(.65,.65);bioMark(tip)(g);g.restore()
    }
    if(u.evolutions)for(const id of ['ruptureSlam','icefall','strangle','harvest'])if(u.evolutions[id]){
      g.save();g.translate(-9,-7);g.scale(.79,.79);bioMark(id)(g);g.restore()
    }
  }
  function person(g,u,t,z,k,r,look,fire,a,turn){
    const phase=t*(k==='scout'?17:11)+(u.id||0)*9.1;
    const steps=footwork(u,t,k==='scout',z),walk=steps.walk;
    const witch=z&&k==='medic',air=u.airHeight||0;
    const flight=air&&u.leap?.duration?1-u.leap.life/u.leap.duration:0;
    const breath=Math.sin(phase*.27),bob=witch?1.5*breath:Math.abs(walk)*1.2+breath*.52;
    if(!air){
      silhouette(z||u.incubate>0,u.golem)(g,0,4);
    }
    if(u.burn>0)unitHalo('burnGlow','#ff4614cf')(g);
    if(!witch){
      g.save();g.translate(0,8);g.rotate(steps.bearing);
      const span=k==='heavy'||u.golem?7:k==='scout'?4:5;
      for(let s=-1;s<=1;s+=2){
        const tx=-7+s*walk*(z?10:8)-(air?6.4+5*Math.sin(flight*Math.PI):0),ty=s*(span+1.23*breath);
        joint(g,r,s,tx,ty,1,true);
        g.save();g.translate(tx,ty);g.rotate(.18*s+.14*walk);r.foot(g);g.restore()
      }
      g.restore()
    }
    const push=z?fire*4:k==='cqc'?fire*3.6:-1.3*fire;
    g.translate(push*Math.cos(a),-3+push*Math.sin(a)-bob+turn*5);
    g.rotate(a+.048*walk+(z?.1*fire:0));
    if(z)infectedArms(g,u,r,k,t,look,breath,walk,fire,flight,phase);
    else operator(g,u,r,k,t,breath,walk,fire,turn);
    g.save();g.translate((z?6:1)-Math.sin(a)*4+(z?2*fire:0),-Math.cos(a)*4);
    g.rotate((z?.17:.04)*walk+.08*Math.sin(.23*phase)+turn*(.55+.26*breath));
    r.face(g);
    if(look){
      if(look.crown){g.save();g.scale(.69*look.horn,.69*look.horn);look.crown(g);g.restore()}
      g.save();g.scale(.61,.61);look.eyes(g);g.restore()
    }
    if(u.incubate>0){
      g.save();g.globalAlpha*=Math.min(1,.13+turn*1.3);
      infectionCracks()(g);const radius=.3+.5*turn;
      g.scale(radius,radius);unitHalo('greenTurns','#b0e63895')(g);g.restore()
    }
    g.restore();
    if(!z&&!u.incubate&&u.specs?.length){
      let slot=0;
      for(const id of u.specs){
        if(slot===3)break;
        const n=u.skills?.[id]||1,w=accent(n)*.41;
        g.save();g.translate(slot===2?-11:-1,slot===2?0:slot?11:-11);
        slot++;g.rotate(-a);g.scale(w,w);specialty(id)(g);
        if(n>1)chevrons(n>3)(g);g.restore()
      }
    }
    if(u.flash>0){
      g.save();g.globalAlpha*=Math.min(.84,u.flash);unitHalo('hit','#ffe8c9da')(g);g.restore()
    }
    if(u.burn>0)embers((Math.floor(t*11)+(u.id||0))%8)(g);
  }

  function drawActor(g,u,time,deferOverlay=false,trueSize=false){
    const z=u.team==='zombie',infected=!z&&u.incubate>0,k=u.golem?'golem':u.kind||'rifle';
    const size=fieldBodyScale(u,trueSize);
    // Composite oversized actors once at a fixed resolution. Opacity can
    // then be applied to the whole body without making its layers show
    // through each other or allocating textures proportional to star count.
    const field=g,giant=trueSize&&u.scale>4;
    if(giant){
      if(!giantCtx){
        const buffer=document.createElement('canvas');
        buffer.width=buffer.height=giantSide;
        giantCtx=buffer.getContext('2d');
        giantCtx.lineCap=giantCtx.lineJoin='round';
      }
      g=giantCtx;g.clearRect(0,0,giantSide,giantSide);
    }
    g.save();
    if(giant){g.translate(giantSide/2,giantSide/2);g.scale(giantDensity,giantDensity)}
    else{g.translate(u.x,u.y);g.scale(size,size)}
    if(u.boss){
      drawMech(g,u,time);
    }else{
      person(g,u,time,z,k,buildSuit(k,z),z&&!u.golem&&graft(u),u.firing||0,u.angle||0,infected?1-u.incubate/5:0);
    }
    g.restore();
    if(giant){
      const radius=64*size;
      g=field;g.save();
      g.globalAlpha*=Math.min(1,Math.sqrt(6/u.scale));
      g.drawImage(giantCtx.canvas,u.x-radius,u.y-radius,2*radius,2*radius);
      g.restore();
    }
    if(!deferOverlay){
      if(infected)drawActor.countdown(g,u);
      else if(u.star>0)drawActor.rank(g,u);
    }
  };
  // At very large sizes the face itself can be outside the viewport. Mark
  // the real combat position with a small, consistently sized portrait.
  drawActor.marker=(g,u)=>{
    const z=u.team==='zombie';
    g.save();g.translate(u.x,u.y);
    g.fillStyle=ink;g.beginPath();g.arc(0,0,17,0,tau);g.fill();
    g.strokeStyle=z?lime:amber;g.lineWidth=2;g.stroke();
    if(Math.cos(u.angle||0)<0)g.scale(-1,1);
    if(u.boss)mechArt().hull(g);
    else{g.scale(1.63,1.63);buildSuit(u.golem?'golem':u.kind,z).face(g)}
    g.restore();
  };
  // Anchor timers and indicators near the unit centre even in true size.
  drawActor.countdown=(g,u)=>{
    const r=20*fieldBodyScale(u);
    g.save();g.translate(u.x,u.y);
    g.lineWidth=4.8;g.strokeStyle=ink;g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
    g.lineWidth=3;g.strokeStyle=lime;g.beginPath();g.arc(0,0,r,-tau/4,tau*(.75-Math.min(1,u.incubate/5)));g.stroke();
    g.fillStyle=ink;g.beginPath();g.arc(0,-r,9,0,tau);g.fill();
    g.fillStyle=lime;g.font='bold 14px sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(Math.ceil(u.incubate),0,.6-r);g.restore();
  };
  // The coloured strip under each weapon is the paired ability. Keep
  // the gold handle and reinforced corners even on compact rank badges.
  const weaponMarks={
    rail:'M-10 2L3 -5L1 -7H10L6 1L5 -2L-7 5ZM-5 7L6 1L5 5L-2 8Z',
    scatter:'M-10 -2L8 -8L9 -4L-7 -1ZM-9 -1H11V2H-9ZM-9 2L9 5L8 9Z',
    tesla:'M-1 -8H7L2 -2H8L-6 9L-2 2H-8Z',
    mortar:'M-7 3L-3 -5L3 -7L7 -3L5 4L-2 7ZM-5 5L-8 8H-11L-9 3ZM4 -6L7 -9L10 -7L9 -4Z',
    laser:'M-10 -1H1L3 -8L5 -2L11 0L5 2L3 8L1 2H-10Z',
    fallback:'M-8 -2H-2V-6H3V-2H8V3H3V7H-2V3H-8Z'
  };
  drawActor.pack=(g,p,x,y,small=false)=>{
    if(!p.mechPack&&!small){
      paint('starbox',-18,-17,36,34,(_,path)=>{
        path('M-15 -8L-10 -13H10L15 -8V8L10 13H-10L-15 8Z','#261e16',2.8);
        path('M-14 8V-7L-9 -12H9L14 -7V8L10 12H-10Z',null,2.4,'#ffb23d');
        path('M0 -10L3 -3H10L5 2L6 9L0 5L-6 9L-5 2L-10 -3H-3Z','#ffe77d');
      })(g,x,y);return;
    }
    const gun=p.weapon||p.lastWeapon,ability=p.ability||p.lastAbility;
    const shot=packWeapons[gun]?.color||'#fff3cb',cast=packAbilities[ability]?.color||'#fdb750';
    const mark=gun==='cryo'?'cryo':weaponMarks[gun]?gun:'fallback';
    const key='supply'+mark+shot+cast;
    const sprite=paint(key,-22,-22,44,40,(c,path)=>{
      path('M-7 -11V-17H7V-11',null,6);
      path('M-7 -11V-17H7V-11',null,2.5,'#ffca52');
      path('M-18 -8L-14 -12H14L18 -8V10L14 14H-14L-18 10Z','#e88d20',3);
      path('M-17 -8L-14 -11H14L17 -8V0H-17Z','#ffda66');
      path('M-19 -2H19V2H-19ZM-13 -10H13V13H-13Z',ink);
      c.translate(0,-1);c.scale(.98,.88);
      if(mark==='cryo')path('M-9 -5L9 5M-9 5L9 -5M0 -9V9',null,3.5,shot);
      else path(weaponMarks[mark],shot);
      path('M-10 12H10V16H-10Z',cast);
    });
    if(small){
      g.save();g.translate(x,y);g.scale(.56,.56);sprite(g);g.restore();
    }else sprite(g,x,y);
  };
  // Keep digits independent of the pose, recoil and rank multiplier.
  drawActor.rank=(g,u,y=u.y+fieldRankY(u))=>{
    g.save();g.translate(u.x,y);
    const gear=u.team==='merc'&&u.gear>0;
    if(gear)g.translate(-10,0);
    if(u.boss){
      const left=Math.min(6,String(u.star).length)*4;
      g.fillStyle=ink;g.fillRect(-54-left,-10,108+2*left,20);
      g.fillStyle='#ff543d';g.fillRect(-54-left,-10,5,20);g.fillRect(49+left,-10,5,20);
      g.font='bold 15px sans-serif';g.fillStyle=bone;g.textAlign='center';g.textBaseline='middle';
      g.fillText('MECH',-21-left,1);g.translate(23,0);
    }
    const width=badge(g,u.star,0);
    if(gear)drawActor.pack(g,u,u.boss?43+Math.min(6,String(u.star).length)*4:width/2+11,1,true);
    g.restore();
  };
  return drawActor;
})();

// Health bars stay level and pixel-aligned as the sprite moves, fires or recoils.
// Draw them above combat effects. At zero HP the countdown takes their place.
function drawMercHealth(g,u,scale,ox,oy){
  const z=u.team==='zombie';
  const w=Math.max(12,Math.round((u.boss?88:30*Math.min(1.35,fieldBodyScale(u)))*scale)),h=Math.max(2,Math.round((u.boss?8:4.5)*scale));
  const border=Math.max(1,Math.round(1.5*scale));
  const x=Math.round(ox+u.x*scale-w/2),y=Math.round(oy+(u.y+fieldBarY(u))*scale);
  const ratio=u.hp/u.max,remaining=Math.max(1,Math.round(w*ratio));
  g.fillStyle='#050f13';g.fillRect(x-border,y-border,w+border*2,h+border*2);
  g.fillStyle='#47252a';g.fillRect(x,y,w,h);
  g.fillStyle=u.flash>.59?'#fff3ce':z?'#c1ff24':u.boss?'#ff5940':ratio<=.35?'#ff503d':'#ffb34b';
  g.fillRect(x,y,remaining,h);
  if(u.boss){
    g.fillStyle='#ffdf96';g.fillRect(x,y,remaining,Math.max(1,Math.round(h*.24)));
    g.fillStyle='#151923';for(let n=1;n<5;n++)g.fillRect(x+Math.round(w*n/5),y,border,h);
  }
  if(u.exposed){
    // The lime edge travels with the remaining HP while gas is actively draining it.
    const tip=Math.min(remaining,Math.max(1,Math.round(3*scale)));
    g.fillStyle='#d1ff36';g.fillRect(x+remaining-tip,y,tip,h);
  }
}
