// Tactical mode fits a body to two tiles. True size follows the full growth
// multiplier even when a single sprite would cover the map.
function fieldBodyScale(u,trueSize=false){
  const shape=u.boss?1.8:u.golem?1.32:u.summoned?.8:u.kind==='heavy'?1.13:(u.kind==='scout'||u.kind==='sniper') ? .94 : 1;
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

// Hand-inked field units. Cache the painted layers once per silhouette. Limbs,
// heads, recoil, attack, conversion and rank move independently in world space.
const drawActor = (() => {
  const art = new Map(), ink='#050f13', bone='#fff4d8', lime='#c1ff24', amber='#ff6727', tau=Math.PI*2;
  const guns={rifle:25,heavy:28,sniper:33,flame:24,scout:34,grenadier:26,medic:21};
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
        const layer=(id,x,y,w,h,fn)=>paint('graft'+id+key,x,y,w,h,fn,grafts);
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
          d(-16,0,8,'#37892c',2);d(-17,-1,6,'#aeff27');d(-17,-2,3.8,'#edff73');
          d(-19,-4,1.8,'#fffce6');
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
            p('M3 -7Q9 -8 11 -15Q11 -7 6 -6L4 -4Z','#ff6175');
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
          p('M2 -3L10 -5L13 -3L8 2L10 6L3 4Z','#349be8');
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
  // Bake a rim light and a cool undercut into the paint, so no per-frame
  // lighting passes or extra full-size surfaces are needed.
  function enamel(c,tone,top,bottom,shade,highlight=bone){
    const grad=c.createLinearGradient(-3,top,2,bottom);
    grad.addColorStop(0,highlight);grad.addColorStop(.25,tone);
    grad.addColorStop(.59,tone);grad.addColorStop(1,shade);
    return grad;
  }
  function make(kind,z,school){
    const key=(z?'z':'m')+kind+(school||'');
    if(art.has(key))return art.get(key);
    const brute=kind==='heavy', sniper=kind==='sniper', fire=kind==='flame';
    const scout=kind==='scout', medic=kind==='medic', bomber=kind==='grenadier';
    const steel=fire?'#ff692d':sniper?'#77b4bf':brute?'#f89b36':medic?'#ddfff6':bomber?'#ffc02c':scout?'#46dafa':'#c1d2ce';
    const rim=fire?'#ffd483':sniper||scout?'#d4fbff':'#fff9df';
    const skin=dye[school]||(scout?'#edff34':fire?'#81fe66':brute?'#98da3e':sniper?'#83ffe5':medic?'#c5a2fb':bomber?'#e1e849':'#bded5c');
    const boot=paint('boot'+z,-8,-5,16,10,(_,p)=>{
      p('M-6 -3L3 -3L6 -1V2L3 3H-6Z',z?'#477044':'#53626a',2.2);
      p('M1 -2H4L5 0H1ZM-4 -2H-2V2H-4Z',z?'#b4e568':'#bbc8bf')
    });
    const torso=paint(key+'T',-28,-23,48,46,(c,p,d)=>{
      if(z && scout){
        p('M-3 -10L-22 -14L-16 -8L-21 -9L-10 0L-22 9L-15 8L-20 13L2 8Z','#568936',1.6);
        p('M-5 -5L-20 -13L-12 -6M-4 4L-18 12L-12 5',skin)
      }else if(sniper){
        p('M-4 -10L-17 -15L-14 -8L-25 -6L-17 0L-23 6L-15 7L-17 15L-3 11Z',z?'#1e3d49':'#3f6873',2);
        p('M-5 -6L-16 -13L-11 -6L-22 -6L-12 -2L-6 7L-15 9L-16 13L-12 11Z',z?'#45b5ba':'#82adb4');
      }
      p('M-12 -8L-6 -12L5 -11L11 -5V5L5 11L-6 12L-12 8Z',z?'#385446':'#586772',2.5);
      p('M-8 -10H-4V10H-8Z',z?'#a1d645':'#f85226');
      p('M-10 -6V6M5 -9L8 -6V6L5 9',null,1.7);
      for(const s of [-1,1]){
        c.save(); c.scale(1,s);
        if(medic&&!z){
          p('M-7 1H-20V8L-16 12H-7Z','#177760',2);
          p('M-17 2H-12V9H-16L-17 7Z',rim);
          p('M-18 4H-11V7H-18Z','#21f698');
          if(s===-1){
            p('M-14 10L-19 20',null,2.7);d(-19,20,2.3,'#74ffcd',1);
          }
        }
        if(bomber&&!z){
          p('M-8 1H-16L-17 5L-14 11H-9Z','#7a471d',2);
          p('M-11 1H-15L-14 9H-11Z',steel);
          p('M-16 4H-9V6H-16Z',ink);
        }
        if(fire){
          if(z){
            d(-10,6,6,'#447a3a',2);d(-11,5,4,skin);d(-13,4,1.5,'#efffa2');
            d(-8,11,3.3,'#e6ff2b',1.4);d(-15,10,2.1,'#91ff54',1)
          }else{
            p('M-11 1L-15 3V9L-12 11H-8L-7 2Z','#da4526',2.2);
            p('M-14 5H-8V8H-14Z','#ffcc58');
          }
        }
        if(z){
          if(brute){
            p('M-6 8L-15 16L-8 15L-7 20L1 15L1 19L7 11Z',skin,2);
            p('M-9 7L-8 14L-3 16L4 14L7 10L2 6Z','#42793e',1.7);
            d(-14,8,6.6,'#42642d',2);d(-15,8,4.9,lime);d(-17,7,2,bone);
            d(-19,3,3.5,'#72cc33',1.5);
          }else if(medic){
            p('M-7 4L-17 17L-9 14L-10 19L2 14L6 7Z','#532984',2);
            p('M-14 15L-9 12L-7 14L-1 10L-2 7Z',skin);
          }else if(!bomber){
            p('M-8 6L-10 13L-4 12L-6 16L3 14L7 10L5 7Z','#54853e',2);
            p('M-9 12L-7 7L-3 7L-5 10Z',skin)
          }
          p('M-4 9L-3 13L1 12L3 9Z',skin)
        }else{
          const plate=enamel(c,medic?'#89ffe2':steel,6,16,brute?'#ba4018':medic?'#138e78':'#1967a3');
          p(brute?'M-12 7L-11 15L-6 18H5L8 14V8L3 5Z':'M-8 7L-7 12L-4 15H3L6 12V8L2 6Z',plate,2.3);
          p(brute?'M-8 8L-7 13L-4 15H2L-4 13V7Z':'M-7 8L-5 12L0 14L-3 11V8Z',rim);
          p('M-2 9L0 13H4L2 9Z',ink); p('M-.5 9L1 12H3L1 9Z',medic?'#42f7c6':amber)
        }
        c.restore()
      }
    });
    const face=paint(key+'H',-22,-19,39,37,(c,p,d)=>{
      if(z){
        if(medic){
          // Pinched cowl with a sunken face and three glowing eyes.
          p('M-7 11L-14 13L-11 2L-15 -1L-12 -8L-18 -13L-9 -12L-2 -16L7 -12L13 -3L11 4L14 12L6 9Z',enamel(c,'#9454e2',-16,11,'#351354'),2.5);
          p('M-15 -12L-9 -11L-2 -15L6 -11L10 -5L3 -9L-4 -10L-11 -3L-10 -9Z',skin);
          p('M-9 4L-7 -4L-1 -9L7 -7L11 -1L8 7L3 11L-4 8L-5 11L-12 10Z',ink,1.5);
          p('M-3 -2L3 0L1 4L-2 2ZM6 0L10 -2L8 2L6 4ZM1 -5L3 -8L5 -5L3 -2Z','#ff83ff');
          p('M-2 0L2 1L1 2ZM7 1L9 0L7 3ZM-2 5L0 8L1 6L3 9L5 6L6 8L7 4Z',bone);
          p('M-6 -4L-4 -1L-4 4L-11 10L-7 4ZM8 -5L12 1L10 4L9 7L8 4L10 0Z','#ad68f5');
          p('M-8 -9L-3 -14L2 -13L-3 -11L-1 -9L-6 -7L-9 -3ZM7 -10L11 -6L12 -1L9 -6Z','#f8baff');
          p('M3 -7L4 -5L3 -4L2 -5Z',bone);
          return;
        }
        if(scout){
          p('M-6 2L-16 -4L-10 -4L-15 -11L-6 -9L-9 -14L1 -11L3 -15L7 -6',skin,2);
          p('M-9 -9L-2 -5L-5 -9L3 -5L1 -9', '#64972b')
        }
        p('M-9 -3L-6 -8L-1 -10L6 -8L10 -4L9 2L11 4L8 6L7 10L2 11L-2 8L-7 7L-10 3Z','#51833f',2.6);
        p('M-9 -2L-6 -7L0 -9L5 -8L9 -4L8 2L10 4L8 5L7 8L1 9L-4 5L-5 1Z',enamel(c,skin,-8,10,'#315e42'));
        p('M-8 -3L-5 -7L0 -8L5 -7L1 -7L-2 -5L-4 -6Z','#efff93');
        p('M-10 -2L-5 0L-5 6L-8 5L-9 3L-11 2Z','#3f7234',1.2);
        p('M-5 -8L-2 -6L-3 -5L1 -3L-1 -5V-7ZM7 -6L4 -3L6 -4',ink);
        if(sniper){
          p('M-6 7L-14 10L-12 3L-17 4L-12 -6L-14 -9L-4 -13L3 -11L11 -7L8 -3L2 -6L-5 -2Z','#193846',2);
          p('M-14 1L-10 -6L-12 -8L-4 -12L4 -9L-3 -9L-8 -6Z',skin);
          p('M-4 -2L1 -7L6 -5L10 -3L3 -3L2 -4Z','#428497');
        }else if(bomber){
          p('M-9 4L-15 -2L-12 -8L-5 -11L1 -9L-3 -6L-2 -1L-9 -2Z','#b64b1b',1.8);
          d(-8,-6,5.1,'#ff9321',1.6);d(-9,-7,2.4,bone);
        }else if(brute){
          p('M-13 1L-11 -9L-5 -14L3 -12L1 -8L4 -5L-7 -4L-8 3Z','#546977',2);
          p('M-10 -5L-9 -9L-5 -12L1 -11L-5 -10L-8 -6Z',bone);
          p('M-9 -4L-6 -9L0 -9L-6 -7L-7 -4Z',amber);
          d(-10,0,2.2,'#92bace',1.2);
        }
        p('M-5 -3L5 -1L10 -3L10 2L8 3L6 2L5 4L3 3L0 4L-4 2Z',ink,1.2);
        p('M-3 -1L3 0L2 2H-1ZM7 0L10 -1L9 1L7 2Z','#eaff25');
        d(.5,.7,1,'#fffecf'); d(8,.5,.75,'#fffecf');
        if(bomber){
          p('M-3 4Q3 2 9 4L12 10L6 13L-1 12L-4 9Z','#872b10',1.9);
          p('M-2 6L1 9L3 5L5 9L7 5L10 6L10 10L4 11L-1 10Z','#ff9b11');
          p('M0 11L2 8L4 10L5 15L3 15L2 12Z','#caff36',1);
        }else if(fire){
          p('M-4 4L3 3L9 4L10 8L6 11L0 10Z','#51614b',1.5);
          d(-2,7,4,'#172d2a',1.4);d(-2,7,2.5,'#b5ff00');d(-2,7,1.1,ink);
          d(6,7,2,ink);d(6,7,1,'#80ff00')
        }else{
          p('M-1 5L5 4L9 5L8 9L3 10L0 8Z',ink,1);
          p('M0 5L2 7L3 5L5 6L6 5L7 7L8 5ZM2 9L3 7L4 9L6 7L7 8Z',bone);
          p('M-5 3L-2 4L-1 8L-3 7L-4 8Z','#e85f49')
        }
      }else{
        if(sniper){
          p('M-13 7L-7 -8L0 -12L8 -7L12 1L9 10L-1 12L-7 9Z','#335a65',2);
          p('M-11 4L-6 -8L-2 -10L-6 0L-7 6Z','#aad5d8')
        }
        p('M-9 -4L-4 -9H4L9 -6L11 -1L10 4L7 9L1 10L-5 6L-9 4Z','#24333f',2.6);
        p('M-7 -4L-1 -8L6 -7L10 -3L11 1L9 4L2 5L-5 2Z',ink,1);
        if(sniper){
          p('M-2 -2L9 -3L9 2L0 3Z','#153037'); d(6,0,4.8,ink);d(6,0,3.6,'#ff4822');d(5,-1,1.7,'#ffe39b');
          p('M0 4L9 3L6 8L1 9L-3 6Z','#588390')
        }else{
          p('M-3 -2L10 -2L9 2L2 3L-2 2Z',enamel(c,'#ff4218',-2,3,'#a52b13','#ffe89f'));
          p('M-2 -2L11 -2L8 0L1 0Z','#ffbd50');
          p('M0 -2L4 -2L2 0H0Z',bone);
          p('M0 5L5 4L9 5L7 9L2 9Z',steel,1);
          p('M3 6L3 8M5 6V8M7 6V7',null,1.15);
          if(fire || brute){
            d(-2,6,4,'#1f3540',1.7);d(-2,6,2.3,steel);d(-2,6,1.2,ink);
            d(9,6,2.7,'#26333c',1.1)
          }
        }
        p('M-9 0L-10 -5L-6 -10L1 -12L7 -10L11 -6L12 -3L-1 -3L-6 1Z',steel,2.2);
        p('M-9 -4L-6 -9L1 -11L6 -9L0 -9L-3 -7L-6 -7Z',rim);
        p('M-3 -4L8 -5L5 -8L9 -6L11 -4Z','#48616c');
        if(medic){
          // The helmet cross identifies a medic even without a promotion.
          p('M-7 -4L-5 -10L0 -13L7 -11L10 -5Z','#00856e',1.5);
          p('M0 -12H3V-9H6V-6H3V-4H0V-6H-3V-9H0Z','#effff4');
          p('M-2 4L5 3L10 4L8 9L3 10L-2 8Z','#64edc5',1.5);
          p('M1 5L7 5L2 7Z',rim);
          p('M-6 -5L-4 -10L-1 -11L-4 -5ZM6 -10L9 -6L7 -6Z','#63ffca');
        }else if(scout){
          p('M-9 -7L1 -8L6 -7L14 -6L14 -3L1 -3L-8 -1Z','#176384',1.6);
          p('M-6 -7L7 -6L12 -4H-2Z',steel);
          p('M-4 3L4 5L9 4L9 8L3 11L-5 7Z','#206079',1.5);
          p('M-3 5L3 8L8 6L4 9Z',steel);
          d(6,0,4.8,ink);d(6,0,3.5,'#3ccafa');d(6.7,.7,2.3,'#1a6aac');d(5,-1,1.65,'#ebffff');
        }else if(bomber){
          p('M-6 -7L-2 -12L7 -11L12 -5H-6Z','#ffc641',1.4);
          p('M-5 -6L-3 -10L1 -11L-1 -6ZM2 -6L4 -11L7 -10L6 -6Z',ink);
        }else if(brute){
          p('M-10 -4L-7 -11L-1 -14L8 -11L12 -4H2L-3 -6L-4 -4Z',enamel(c,'#627888',-13,-4,'#293e53'),1.7);
          p('M-7 -8L-1 -13L7 -10L7 -8L0 -10Z','#d5edf5');
          p('M-5 -11L-2 -13L2 -6H-2ZM2 -12L5 -11L8 -6H5Z',amber);
        }else if(!sniper) p('M-3 -10L1 -11L5 -6L2 -6Z',fire?'#ffe757':'#fe531e');
        p('M-10 -4L-5 -3L-4 3L-6 5L-10 3Z','#384a55',1.8);
        p('M-9 -2L-7 -2L-7 2L-9 1Z',rim);
        d(-8,-.4,1.5,medic?'#26ffb9':scout?steel:amber,.8)
      }
    });
    const arm=z?paint(key+'C',-7,-12,39,24,(c,p,d)=>{
      if(medic){
        p('M-4 -4L6 -7L13 -3L10 1L14 7L7 5L3 8L-3 4Z','#572885',2.2);
        p('M-2 -3L3 -5L9 -4L1 1L3 5L-4 2Z',skin);
        p('M9 -2L15 -6L20 -5L14 -3L21 0L15 0L18 5L12 2L9 3Z','#f3bdff',1.5);
        return;
      }
      p('M-4 -3L2 -5L8 -3L14 -5L17 1L13 5L7 4L1 5L-4 2Z','#467c42',2.2);
      p('M3 -4L13 -4L15 -2L11 -1L6 0L8 2L3 2Z',skin);
      p('M-3 -3L3 -4L5 -1L3 0L4 4L-2 4Z','#233632',1.4);
      if(brute){
        p('M8 -7L16 -9L22 -4L22 4L16 8L8 6L5 0Z',enamel(c,skin,-8,8,'#3e742d'),2.2);
        p('M12 -7L14 -2M17 -6L19 -2M10 2L16 5',null,1.5);
        p('M4 -7L10 -8L9 -2L11 7L4 6L2 -1Z','#506977',1.7);
        p('M4 -6L8 -7L7 -3H4Z',bone);
        d(6,1,2.2,amber,1.1)
      }else if(scout){
        p('M5 -3L10 -6L13 -4L14 4L6 6Z','#263e4b',1.6);
        p('M5 -2L8 -4L10 -2L9 3H6Z',skin);
        p('M9 -4L15 -8L26 -4L18 -3Q26 2 25 9L16 3L18 9L10 3Z',enamel(c,skin,-7,9,'#5fa32e'),2);
        p('M14 -5L23 -4L17 -3L24 7L15 1L17 7L11 2Z',bone);
        p('M12 -2L16 -4L21 3L16 -1L14 3Z','#ffbd56');
      }else if(sniper){
        p('M10 -4Q20 -11 29 -3L18 -4L24 0L29 6L17 2L21 8L11 3Z','#298e98',2);
        p('M12 -4Q19 -9 27 -4L17 -4L26 4L14 0L17 6L11 2Z',skin);
        p('M14 -5Q18 -8 24 -5Z',bone);
      }else if(bomber){
        p('M8 -4L15 -6L18 0L16 5L11 4Z',skin,2);
        d(11,1,3.8,'#ff9e16',1.4);d(10,0,1.6,bone);
      }else{
        p('M10 -3L15 -6L21 -5L16 -3L22 -1L16 0L20 5L14 3L10 3Z',skin,1.6);
        p('M13 -4L17 -5L15 -3L18 -1H15L17 3L12 1Z','#e1ff79')
      }
    }):paint(key+'G',-10,-10,47,23,(c,p,d)=>{
      const n=guns[kind];
      p('M-8 0L-6 -4L5 -4L9 0L14 -2L16 2L7 6L-2 7L-7 4Z',steel,2.2);
      p('M-5 1L1 4L4 3L1 6L-5 4Z',rim);
      p('M7 -3H'+n+'V1H7Z','#839096',1.7);
      p('M1 -4H16L18 -2V2H9L8 4H3L4 1H0Z','#35434b',1.6);
      p('M3 -3H15L17 -1H3Z','#becfc9');
      p('M8 -2H13V1H8Z',amber);
      p('M12 0L16 -1L16 3L13 4L11 2Z','#2b3941',1.2);
      if(fire){
        p('M17 -4L24 -6V4L17 2Z','#bd5031',1.8);p('M21 -4L23 -5V3H21Z','#ffce56');
        d(26,-1,1.9,'#ffff6e')
      }else if(bomber){
        p('M8 -5H21L23 -3H27V3H21L18 5H9Z','#656570',2);
        p('M18 -4H22V3H18ZM24 -3H26V2H24Z',steel);
        d(11,1,6,'#293741',1.8);d(11,1,4.2,steel);d(11,1,2.2,ink);
      }else if(brute){
        p('M7 -5H22V-3H28V2H22V4H7Z','#607982',1.7);
        p('M9 -3H22M9 1H22M19 -5V3M25 -4V3',null,1.5);
        p('M-2 5L9 1H14V7L4 11H-3Z','#29333a',1.6);
        p('M1 5V8M5 4V7M9 3V6M13 2V5',null,2.3,'#ffb743');
        p('M8 -4H18V-3H8ZM20 -2H24V0H20Z',rim);
      }else if(scout){
        p('M1 -8H6V-7H13V-8H18V-3H1Z','#3c798c',1.5);
        p('M6 -6H13M18 -7V-4M9 -2H16M18 -2H27',null,1.7,'#abfcff');
        p('M27 -4H34V2H27ZM20 1L16 8H14L17 1Z',ink);
        p('M29 -2H33',null,1.7,steel)
      }else{
        p('M'+(n-4)+' -4H'+n+'V2H'+(n-4)+'Z',ink);
        if(sniper){p('M3 -7H14V-3H3Z','#4f6671',1.6);d(14,-5,1.65,'#fc492e')}
        if(medic){
          p('M2 -6H12L17 -3V3H3Z','#197c6d',1.5);
          p('M5 -6H8V-4H10V-1H8V1H5V-1H3V-4H5ZM12 -3H16V0H12Z','#dfffea');
        }
      }
    });
    const result={boot,torso,face,arm};
    art.set(key,result);return result
  }
  const unitHalo=(type,color)=>paint(type,-24,-24,48,48,(g)=>{
    const glow=g.createRadialGradient(0,0,3,0,0,23);
    glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00');
    g.fillStyle=glow;g.fillRect(-24,-24,48,48)
  });
  // Animate cached role landmarks independently of the mutation layers.
  const sacs=()=>paint('plagueSacs',-26,-18,24,36,(c,p,d)=>{
    d(-15,0,9,'#be4b10',2);d(-16,-1,6.5,'#ff9627');d(-18,-3,3,'#ffdf57');
    for(const s of [-1,1]){
      c.save();c.scale(1,s);
      d(-11,9,7.4,'#982f0c',2);d(-12,9,5.6,'#ff8e16');
      d(-13,10,4.2,'#ffda37');d(-14,11,1.7,'#fffdd9');
      d(-19,7,3.7,'#fe892a',1.6);d(-19,8,1.5,bone);
      c.restore();
    }
  });
  const tendril=()=>paint('tendril',-30,0,34,21,(_,p,d)=>{
    p('M0 12Q-5 13 -10 17Q-20 22 -21 13Q-20 8 -27 9Q-19 4 -16 12Q-14 16 -10 10L-4 4Z','#7d3eb4',1.9);
    p('M-5 6Q-14 22 -17 12Q-20 6 -25 9Q-21 5 -16 11Q-14 15 -9 8Z','#d396ff');
    d(-25,14,2.1,'#ffa2ff',1.1);
  });
  const slipstream=()=>paint('slipstream',-36,-16,33,31,(_,p)=>{
    p('M-5 -7L-32 -12L-18 -7L-34 -6L-10 -3ZM-5 9L-29 13L-7 6Z','#ddff65ac');
    p('M-9 -4L-34 -6L-12 -6ZM-11 9L-25 12L-12 8Z',bone);
  });
  const muzzle=kind=>paint('muzzle'+kind,-18,-18,44,36,(_,p)=>{
    if(kind==='scout'){
      p('M-7 0L2 -3L0 -10L7 -3L24 0L6 3L0 10L2 3Z','#36cbff');
      p('M-4 0L5 -2L21 0L5 2Z',bone);return;
    }
    p('M-6 0L-2 -2L3 -11L4 -3L20 -5L9 -1L24 3L7 2L0 12L1 3Z','#ff922b');
    p('M-4 0L4 -4L3 -1L13 1L4 1L1 5L1 2Z','#ffffc8')
  });
  // A Scout's scarf trails the running pose, with a separately hinged tip.
  const scarf=tip=>paint('scarf'+tip,-19,-11,23,23,(_,p)=>{
    p(tip?'M2 -4L-13 -7L-9 -1L-17 5L-5 6L2 4Z':'M3 -8L-7 -7L-15 -2L-13 5L-3 4L1 10Z',tip?'#1984b6':'#14618c',2);
    p(tip?'M1 -3L-10 -5L-6 -1L-12 3L1 1Z':'M1 -6L-6 -5L-14 -1L-13 2L-2 -1Z','#57e7ff');
    p(tip?'M-12 3L-6 -1L-7 1Z':'M-14 -1L-6 -5L-3 -5L-12 0Z',bone)
  });
  const bolts=()=>paint('bolts',-8,-5,16,10,(_,p)=>{
    p('M-5 -2H4L6 -1V1L4 2H-5Z','#ffaf32',1.7);
    p('M-3 -1H4V0H-3Z',bone);
    p('M-5 -2V2M-2 -2V2',null,1.3)
  });
  // Merc upper bodies track targets while their feet follow the route.
  // A shot snaps the barrel back and sends a single brass casing tumbling.
  function weapon(g,arm,a,side,fire,kind,kick,turn,animate){
    const scout=kind==='scout',heavy=kind==='heavy';
    g.save();g.rotate(a);g.scale(1,side);g.translate(0,9);
    g.rotate(-kick*(scout?.14:.08)+turn*.52);
    const recoil=kick*(scout?4:heavy?1.6:2.4);
    arm(g,-recoil,0);
    if(fire>.15){
      g.save();g.translate(guns[kind]+2-recoil,-1);
      g.scale(fire,fire);
      unitHalo(scout?'blueJet':'flame',scout?'#5deffff0':'#ff9a08ec')(g);
      muzzle(scout?'scout':'gun')(g);g.restore();
    }
    if(animate&&fire>0){
      const d=1-fire;
      g.translate(6-19*d,3+17*d-30*d*fire);
      g.rotate(.9+d*5);g.globalAlpha*=Math.min(1,fire*3);bolts()(g);
    }
    g.restore();
  }
  const soul=()=>paint('soul',-8,-10,16,21,(_,p,d)=>{
    p('M0 -8L5 -3L4 3L0 8L-5 0Z','#c173ff',1.5);
    p('M0 -8V0L-4 1L-3 -4Z','#ffc0ff');
    d(0,0,2.6,bone)
  });
  const gnash=()=>paint('gnash',-5,1,19,15,(c,p)=>{
    p('M-3 4L4 3L11 4L10 11L6 14L-1 11Z',ink,1.4);
    p('M0 9Q4 7 8 10L6 12L1 11Z','#f63759');
    p('M-2 4L1 8L2 5L5 6L7 5L9 8L10 4ZM0 11L1 8L3 11L7 9L8 12L5 13Z',bone)
  });
  const vent=()=>paint('vent',-9,-8,18,16,(c,p,d)=>{
    d(0,0,6.5,'#355c32',1.5);
    d(0,0,5,enamel(c,lime,-5,5,'#65aa06'));d(-2,-2,2,bone);
  });
  const glint=()=>paint('glint',-10,-8,20,16,(_,p)=>{
    p('M-9 0L-2 -1L0 -6L1 -1L9 0L1 1L0 6L-2 1Z','#f5ffff');
  });
  // The visor goes green first, then the split propagates into the shell.
  const split=late=>paint('crack'+late,-15,-18,31,29,(_,p,d)=>{
    p('M-4 -2L3 -1L11 -3L9 2L6 3L4 1L2 3L-2 2Z',lime,1.5);
    d(0,0,1,bone);d(8,-.5,1,bone);
    if(late){
      const cracks='M-1 1L-4 -5L0 -5L-5 -11L-3 -15M-3 -9L-10 -10M6 2L5 6L9 6L8 9';
      p(cracks,null,3.5);p(cracks,null,1.6,lime)
    }
  });
  const spur=()=>paint('spur',-22,0,24,21,(_,p,d)=>{
    p('M-2 5L-12 3L-21 14L-16 13L-18 19L-11 16L-7 8L-2 13Z','#456435',1.8);
    p('M-3 6L-12 4L-19 13L-13 10L-17 18L-12 14L-8 7Z','#dfff42');
    d(-10,7,3,'#294746',1);d(-11,6,1.4,bone);
  });
  const biteMarks=()=>paint('biteMarks',-20,-20,40,40,(_,p)=>{
    p('M-15 9L-6 -6L8 -15L-1 0ZM-7 15L3 1L16 -9L9 4Z','#ff472b',1.6);
    p('M-12 6L-4 -5L4 -11ZM-4 12L5 2L13 -6Z',bone);
  });
  const bandolier=()=>paint('bandolier',-24,-16,18,32,(c,p,d)=>{
    for(const s of [-1,1]){
      c.save();c.scale(1,s);
      p('M-17 2V0H-11V8H-18V4','#ffb345',1.7);
      d(-15,8,6,enamel(c,'#e24126',2,14,'#802323'),1.9);
      p('M-20 7H-10',null,2.1,'#ffe66d');
      p('M-19 4L-16 3L-14 4L-18 5Z',bone);
      c.restore();
    }
  });
  const sigil=()=>paint('sigil',-13,-13,26,26,(_,p,d)=>{
    d(0,0,10,'#381453',2);
    p('M-8 -5L0 -2L8 -5L0 9Z',null,2.3,'#e098ff');
    d(0,-3,3,lime,1.4);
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
  // Each mutation is drawn on its own body part. Higher stacks get a second
  // ridge or highlight. Only three art variants are needed per trait.
  const colors={shell:'#63eaff',swift:'#ffe94b',reach:'#ff923f',siphon:'#ff65aa',regen:'#60ffbb',rupture:'#c68cff',
    arc:'#78afff',spring:'#b5ff5d',cinder:'#ff733e',scrap:'#ff77dc',howl:'#ba92ff',frost:'#81fff7',
    thorns:'#ffbd7c',blast:'#f2ed66'};
  // Both class mutations can be visible together. Reject old cross-class rolls.
  function visibleTrait(tr,keys,k){
    return tr && tr[k] && (!keys || keys.includes(k));
  }
  function trait(k,level){
    const n=level>3?3:level>1?2:1;
    return paint('trait'+k+n,-32,-24,66,48,(c,p,d)=>{
      const color=colors[k];
      if(k==='arc'){
        // Branching electric crest with two contrasting current paths.
        p('M-9 -4L-15 -16L-7 -13L-10 -22L1 -10L-5 -11L-2 -5Z','#3651c4',1.9);
        p('M-9 -5L-13 -14L-6 -11L-9 -19L-1 -11L-6 -13L-4 -6Z',color);
        p('M-6 -4L-11 -12L-5 -10L-7 -16L-3 -10L-6 -11Z',bone);
        p('M0 -6L5 -17L7 -13L14 -19L9 -7L6 -10L4 -5Z',color,1.7);
        p('M3 -7L5 -14L7 -11L12 -16L8 -10L6 -12Z','#d0faff');
        p('M-3 -2L4 0L10 -3L8 1L3 3L-2 1Z',color,1);
        if(n>=2)p('M-4 -16L2 -22L1 -18L5 -19L0 -13L-1 -16Z',n===3?bone:color,1);
      }else if(k==='frost'){
        // Faceted jaw and long asymmetric icicle teeth.
        p('M-5 4L0 6L6 3L12 4L11 14L8 11L6 18L3 12L-1 15L-2 10L-6 9Z','#309bbc',1.9);
        p('M-5 4L2 7L6 4L11 4L9 8L4 7L0 9Z',color);
        p('M-2 8L2 9L-1 14ZM3 8L8 7L6 16ZM9 7L11 5L11 12Z','#e0ffff');
        if(n>=2)p('M10 6L15 2L14 10L11 14Z',color,1.2);
        if(n===3)p('M-6 5L-11 2L-10 10L-5 13Z',bone,1.2);
      }else if(k==='scrap'){
        // Magnetic clamps replace the zombie's outer claws.
        p('M5 -5L12 -8L17 -6L18 6L10 8L4 5Z','#77235d',2);
        p('M7 -6L11 -7L13 6L9 6Z',color);
        p('M14 -6L23 -9L29 -4L21 -4L20 3L28 4L23 8L15 6Z','#e345a6',2.2);
        p('M16 -5L23 -8L27 -5L19 -5L18 4L24 5L22 6L16 4Z',color);
        d(14,0,3.3,ink);d(14,0,2,n===3?bone:color);
        if(n>=2)p('M19 -5L24 -6M18 4L24 5',null,1.7,bone);
      }else if(k==='blast'){
        // Fault lines on the volatile core pulse with the gas sacs.
        p('M-30 1L-22 -3L-25 -11L-17 -7L-13 -13L-12 -5L-6 -4L-10 1L-7 8L-15 6L-21 13L-20 5Z','#902223',1.8);
        p('M-28 1L-19 -2L-23 -9L-16 -5L-14 -9L-14 -3L-8 -3L-13 1L-9 6L-16 4L-20 10L-18 3Z','#ff6344');
        p('M-23 0L-19 -1L-20 -5L-16 -2L-13 -2L-15 1L-13 4L-16 2L-18 5L-18 2Z',color);
        d(-17,0,n===3?3.8:2.2,bone);
        if(n>=2)p('M-29 -8L-27 -6L-30 -5ZM-27 6L-24 7L-28 10Z',n===3?bone:color,1);
      }else if(k==='howl'){
        // Paired resonating cheek fins and an open throat.
        p('M-7 -5L-13 -11L-13 -6L-20 -8L-15 0L-19 5L-10 4L-8 9L-4 3Z','#6235a4',1.9);
        p('M-7 -1L-12 -9L-12 -4L-18 -6L-13 0L-16 4L-10 2L-8 7Z',color);
        p('M7 -6L14 -10L13 -5L18 -6L13 1L15 6L10 4Z',color,1.6);
        p('M0 4L6 3L9 6L6 11L1 10L-2 7Z','#57226e',1.2);
        d(4,7,3,n>=2?bone:color);
        if(n===3)d(-12,0,2.4,bone,1);
      }else if(k==='siphon'){
        p('M1 8L5 6L7 10L14 12L17 8L16 14L11 16L4 13Z',color,1.5);
        p('M3 9L5 12L13 14L7 11Z','#fff3de');
        if(n>=2)d(14,17,2.7,color,1.1);
        if(n>=3)d(8,16,1.8,color,.9);
      }else if(k==='regen'){
        d(-7,-6,6.8,'#137451',1.7);
        p('M-9 -11H-5V-8H-2V-4H-5V-1H-9V-4H-12V-8H-9Z',n>=2?'#ecfff6':color);
        if(n>=3)d(-12,-12,2.4,color,1);
      }else if(k==='reach'){
        p('M15 -5Q23 -9 31 -1L24 -3L19 0L26 3L30 9L20 5L14 3L17 0Z',color,1.65);
        p('M17 -5L23 -5L27 -3L21 -4L17 -2Z',bone);
        if(n>=2)p('M19 0L26 -1L31 3L23 2Z',n===3?bone:color,1.2);
      }else for(const side of [-1,1]){
        c.save();c.scale(1,side);
        if(k==='spring'){
          // Folded hind limbs flex with the running stride.
          p('M-3 9L-15 3L-25 12L-19 13L-23 21L-14 17L-10 9L-4 14Z','#548b30',2.1);
          p('M-3 9L-15 4L-23 11L-17 10L-21 19L-15 15L-12 7Z',color);
          d(-15,7,3.5,'#568f38',1.5);d(-16,6,1.8,bone);
          if(n>=2)p('M-21 14L-28 17L-23 12Z',n===3?bone:color,1.4);
        }else if(k==='cinder'){
          p('M-12 1L-17 12L-10 18L-6 14L-2 18L6 15L2 7L-4 4Z','#742922',2.1);
          p('M-12 4L-15 11L-10 16L-6 11L-1 15L4 14L-2 8L-6 9Z',color);
          p('M-10 7L-13 11L-10 14L-7 11ZM-4 10L1 14L-2 10Z','#ffdf68');
          if(n>=2)p('M-10 15L-16 21L-15 13Z',n===3?bone:color,1.5);
        }else if(k==='shell'){
          p('M-16 0L-14 10L-6 16L3 14L-2 8L-9 6L-10 0Z','#14658a',1.8);
          p('M-16 0L-14 10L-6 16L1 14L-6 12L-11 9L-13 0Z',color);
          if(n>=2)p('M-12 7L-12 16L-5 14L-9 12Z',color,1.2);
          if(n===3)p('M-12 9L-11 14L-9 12Z',bone);
        }else if(k==='thorns'){
          // Backward-facing quills extend beyond the Brute's shell on impact.
          p('M-6 10L-11 19L-15 13L-24 16L-18 7L-11 5Z','#aa4a25',2);
          p('M-8 10L-11 16L-14 11L-22 15L-17 8L-11 6Z',color);
          p('M-22 15L-17 8L-14 9Z',bone);
          if(n>=2)p('M-15 8L-26 5L-17 2L-11 5Z',color,1.4);
          if(n===3)p('M-7 12L-5 21L-13 15Z',bone,1.4);
        }else if(k==='swift'){
          p('M-6 11L-14 13L-11 15L-29 17L-19 13L-22 11L-9 8Z',color,1.5);
          if(n>=2)p('M-12 17L-26 21L-16 21L-9 18Z',n===3?bone:color,1);
        }else if(k==='rupture'){
          d(-14,5,5.8,'#6539ac',1.8);d(-15,4,4,color);d(-16,3,1.8,bone);
          if(n>=2)d(-20,8,3.4,color,1.2);
          if(n===3)d(-21,2,2.6,color,1.2);
        }
        c.restore()
      }
    })
  }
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
  // The exposed core and obsidian gauntlets move independently.
  function bloodGolem(g,u,t,walk,fire){
    unitHalo('blood','#f5104799')(g);
    g.fillStyle='#030910b2';g.beginPath();g.ellipse(0,10,21,7,0,0,tau);g.fill();
    g.scale(Math.cos(u.angle||0)<0?-1:1,1);
    const pulse=Math.max(u.flash||0,Math.sin(t*7)**6);
    const fist=paint('gauntlet',-10,-12,21,25,(_,p)=>{
      p('M-8 5L-8 -5L-1 -10L6 -8L9 -1L7 8L1 11L-5 9Z','#5d1231',2.3);
      p('M-7 -4L-1 -9L5 -7L8 -2L1 3Z','#d43147');
      p('M-7 -4L-1 -9L3 -8L-3 -5L1 2L4 -2L8 -3L2 5Z','#ff8260');
      p('M-3 5L-1 9M2 7L3 10',null,1.6);
    });
    for(const k of [-1,1]){
      g.fillStyle=ink;g.fillRect(7*k-5,5+3*walk*k,10,9);
      fist(g,k*15+fire*(k>0?7:1),k*walk*4-1);
    }
    g.translate(fire*3,-Math.abs(walk)*2);
    paint('basalt',-20,-23,40,39,(_,p)=>{
      p('M-15 -8L-10 -19L-4 -14L4 -14L12 -19L15 -6L11 7L2 13L-11 8Z','#651732',2.5);
      p('M-13 -8L-9 -17L-5 -10L-9 -5L0 6L12 -8L13 -2L1 10L-11 3Z','#e53846');
      p('M-8 -9L-4 -17L4 -18L10 -13L10 -7L5 -3H-4Z','#320e23',1.7);
      p('M-5 -15L3 -18L9 -13L3 -14L0 -11Z','#b2364e');
      p('M-6 -11L1 -8V-6H-3ZM4 -8L10 -11L7 -6H4Z','#fff07b');
    })(g);
    g.translate(1,4);g.scale(1+.2*pulse,1+.2*pulse);
    paint('heart',-10,-9,20,18,(_,p,d)=>{
      d(0,0,8,'#ff2c427b');
      p('M0 6L-6 0Q-8 -7 0 -4Q8 -7 6 0Z','#fff493',1.8,'#fa183d');
      d(-3,-2,1.6,'white');
    })(g);
  }
  function drawActor(g,u,time,deferOverlay=false,trueSize=false){
    const z=u.team==='zombie', infected=!z && u.incubate>0, kind=u.kind||'rifle', a=u.angle||0;
    const witch=z&&kind==='medic', bomber=z&&kind==='grenadier', scout=kind==='scout';
    const phase=time*(scout?21:kind==='sniper'?17:z?15:12)+(u.id||0)*9.1;
    const steps=footwork(u,time,scout,z),walk=witch?0:steps.walk;
    const heavy=kind==='heavy',breath=Math.sin(phase*.23),air=u.airHeight||0;
    const bob=witch?1.9*Math.sin(phase*.22)+1:u.moving?1.7*Math.abs(walk):Math.sin(phase*.27)*.52;
    // Strike pose contacts at t=0. Gun recoil peaks after the tracer has left.
    const fire=u.firing||0,punch=fire*fire,kick=time?6.75*punch*(1-fire):0;
    const thrust=z?(heavy?6:5)*fire:-1.7*kick,dx=Math.cos(a),dy=Math.sin(a);
    const turn=infected?1-u.incubate/5:0;
    const flight=air&&u.leap?.duration?1-u.leap.life/u.leap.duration:0;
    const size=fieldBodyScale(u,trueSize);
    const look=z&&!u.golem&&graft(u), layers=u.boss||u.golem?null:make(kind,z,look?.main),tr=z&&u.traits;
    const role=typeof roles==='undefined'?null:roles[kind], mutations=role?.mutations;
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
    }else if(u.golem){bloodGolem(g,u,time,walk,fire)}else{
    if(!u.airHeight){
      g.fillStyle='#020b10ab';g.beginPath();g.ellipse(1,9,17,10,0,0,tau);g.fill();
    }
    if(!infected&&u.burn>0){
      unitHalo('burnGlow','#ff4614fa')(g);
    }else if(witch){
      unitHalo('witchGlow','#cd79fff4')(g);
    }else if(bomber){
      unitHalo('plagueGlow','#ffae29e2')(g);
    }else if(infected||z){
      unitHalo('acid','#a2ff00a0')(g,0,3);
    }
    g.beginPath();g.ellipse(0,5,16,12,0,-.55,Math.PI+.55);
    g.strokeStyle=z||infected?lime:'#ff633d';g.lineWidth=2.75;g.stroke();
    if(!witch&&!air){
      g.save();g.translate(0,8);g.rotate(steps.bearing);
      g.lineWidth=6;g.strokeStyle=ink;g.beginPath();g.moveTo(-1+walk*9,-6);g.lineTo(-1-walk*9,6);g.stroke();
      layers.boot(g,-1+walk*9,-6);layers.boot(g,-1-walk*9,6);
      g.restore();
    }
    g.translate(dx*thrust,dy*thrust-bob);
    g.save();g.rotate(a+walk*.065+(z?.07*fire:0));
    if(!z&&scout){
      g.save();g.translate(-6,0);g.rotate(.15+.22*Math.sin(phase*.42));
      scarf(false)(g);g.translate(-13,1);g.rotate(.34*Math.sin(phase*.42-1));scarf(true)(g);g.restore();
    }
    if(z&&scout&&(u.airHeight||u.moving&&(u.vx||u.vy)))slipstream()(g,-3*Math.abs(walk),0);
    if(z&&scout&&!visibleTrait(tr,mutations,'spring')){
      for(const s of [-1,1]){
        g.save();g.scale(1,s);g.rotate(air ? .74-flight*.83 : .18+walk*s*.42);spur()(g);g.restore()
      }
    }
    if(witch)for(const s of [-1,1]){
      g.save();g.scale(1,s);g.rotate(.19*Math.sin(phase*.36+s));
      tendril()(g);g.restore();
    }
    if(visibleTrait(tr,mutations,'swift'))trait('swift',tr.swift)(g,-3-Math.abs(walk)*2,0);
    if(visibleTrait(tr,mutations,'spring'))trait('spring',tr.spring)(g,3*Math.abs(walk)-fire*3-6*flight,0);
    layers.torso(g);
    if(!z&&!infected&&kind==='heavy')bandolier()(g);
    if(!z&&kind==='medic'&&time){
      g.save();g.translate(-19,-20);const size=.3+.16*Math.sin(phase*.5);
      g.scale(size,size);unitHalo('medLight','#45ffbcff')(g);glint()(g);g.restore()
    }
    if(z){
      if(heavy&&!look?.spine){
        g.save();g.translate(-19,0);const puff=1+.1*breath+.13*fire;
        g.scale(puff,puff);vent()(g);g.restore()
      }
      if(bomber){
        const pulse=1+.08*Math.sin(phase*(u.hp<u.max*.35?1:.47));
        g.save();g.scale(pulse,pulse);sacs()(g);
        if(visibleTrait(tr,mutations,'blast'))trait('blast',tr.blast)(g);
        g.restore();
      }
      if(visibleTrait(tr,mutations,'shell'))trait('shell',tr.shell)(g);
      if(visibleTrait(tr,mutations,'thorns'))trait('thorns',tr.thorns)(g,-3*(u.flash||0),0);
      if(visibleTrait(tr,mutations,'cinder'))trait('cinder',tr.cinder)(g);
      if(visibleTrait(tr,mutations,'rupture'))trait('rupture',tr.rupture)(g,-Math.abs(walk),0);
      if(look?.spine){
        g.save();const swell=look.spore+.045*breath;
        g.scale(swell,swell);look.spine(g);g.restore();
      }
      for(const s of [-1,1]){
        g.save();g.translate(1,s*(10+(heavy?1.4:0)+.58*breath));g.scale(1,s);
        const reach=s===1?fire:punch;
        g.rotate((air ? .4-.81*flight : witch ? .48+.15*Math.sin(phase*.24+s) : .22+walk*s*.4+.06*breath)-.58*reach);
        const swing=reach*(heavy?6:4)+walk*s*2+6*flight;
        layers.arm(g,swing,0);
        if(visibleTrait(tr,mutations,'reach'))trait('reach',tr.reach)(g,swing,0);
        if(visibleTrait(tr,mutations,'scrap'))trait('scrap',tr.scrap)(g,swing,0);
        if(look?.claw){g.scale(look.blade,look.blade);look.claw(g,swing,0)}
        if(witch&&!look?.claw){
          g.translate(20+swing+Math.sin(phase*.38+s)*2,s*breath);
          g.rotate(-.66+s*.24*breath);const orb=.7+.36*fire+.08*breath;
          g.scale(orb,orb);unitHalo('wisp','#ce5bffbf')(g);soul()(g)
        }
        g.restore()
      }
    }
    g.restore();
    const behind=dy<-.52, side=dx<0?-1:1;
    if(!z&&behind)weapon(g,layers.arm,a,side,fire,kind,kick,turn,time);
    g.save();g.translate(dx*(z?4:1.7),dy*3-5);g.scale(dx<0?-1:1,1);
    g.rotate(dy*.34+walk*(z ? .18 : .055)+(z?-.14*fire:.055*kick)+turn*(.3+.18*breath));
    layers.face(g);
    if(infected){
      g.save();g.globalAlpha*=Math.min(1,turn*3);
      split(turn>.55)(g);g.scale(.56+.15*breath,.56+.15*breath);
      unitHalo('infection','#b2ff226e')(g,5,0);g.restore()
    }
    if(z&&fire>.2&&!witch)gnash()(g,0,1.6*fire);
    if(time&&!infected&&(!z||witch)){
      const shine=Math.max(0,Math.cos(phase*.16))**6;
      if(shine>.13){
        g.save();g.translate(witch?3:scout?5:1+4*shine,witch?-5:-1);
        g.scale(.8*shine,.8*shine);glint()(g);g.restore()
      }
    }
    if(tr){
      if(visibleTrait(tr,mutations,'howl'))trait('howl',tr.howl)(g);
      if(visibleTrait(tr,mutations,'siphon'))trait('siphon',tr.siphon)(g,fire*2,0);
      if(visibleTrait(tr,mutations,'frost'))trait('frost',tr.frost)(g,fire*2,0);
      if(visibleTrait(tr,mutations,'regen'))trait('regen',tr.regen)(g);
      if(visibleTrait(tr,mutations,'arc'))trait('arc',tr.arc)(g);
    }
    if(look){
      if(look.crown){g.save();g.scale(look.horn,look.horn);look.crown(g);g.restore()}
      look.eyes(g)
    }
    g.restore();
    if(witch||u.summoned){
      g.save();g.translate(-14,-12+Math.sin(phase*.2));g.scale(.8,.8);sigil()(g);g.restore();
    }
    if(!z&&!behind)weapon(g,layers.arm,a,side,fire,kind,kick,turn,time);
    if(!z&&!infected&&u.specs?.length){
      let slot=0;
      for(const k of u.specs){
        if(slot>=3)break;
        const n=u.skills?.[k]||1;
        const mark=accent(n)*.66;
        g.save();g.translate(slot===2?0:slot?side*15:-side*15,slot===2?13:4);slot++;g.scale(mark,mark);
        specialty(k)(g);
        if(n>1)chevrons(n>3)(g);
        g.restore();
      }
    }
    if(u.flash>0){
      g.save();g.globalAlpha*=Math.min(1,u.flash*1.3);unitHalo('hit','#ffffefff')(g);
      if(!z&&!infected)biteMarks()(g);
      g.restore()
    }
    if(!infected&&u.burn>0)embers((Math.floor(time*11)+(u.id||0))%8)(g);
    if(z && u.mutated && visibleTrait(tr,mutations,u.lastTrait)){
      g.save();g.translate(-16,-11);g.rotate(.7854);g.fillStyle=ink;g.fillRect(-4.5,-4.5,9,9);
      g.fillStyle=colors[u.lastTrait]||'#e8a2ff';g.fillRect(-3,-3,6,6);g.restore()
    }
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
    else{const look=z&&graft(u);g.scale(1.28,1.28);make(u.kind,z,look?.main).face(g);if(look)look.eyes(g)}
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
