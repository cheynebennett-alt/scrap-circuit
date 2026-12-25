// Cache the deck once. Small turbines, beacons and steam animate behind the units.
class Terrain {
  constructor(map, theme = 0, seed = 1) {
    const deck = this.deck = document.createElement('canvas');
    const cols = map[0].length, rows = map.length;
    const W = deck.width = cols * 48, H = deck.height = rows * 48;
    const lights = this.lights = [], vents = this.vents = [], fans=this.fans=[];
    let state = 0x249a22;
    for (const c of String(seed)) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
    const rand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const pick = a => a[Math.floor(rand()*a.length)];
    theme = ((theme | 0) % 3 + 3) % 3;
    this.theme=theme;this.racks=[];
    const p = [
      {deck:['#51686a','#384e55'], wall:['#263942','#18242c'], lip:'#6e8590', face:'#29414a', pipe:'#627980', lamp:'#88f8ff', shade:'#000e1d', wash:'#75e5e0', paint:'#f8b33a'},
      {deck:['#81624c','#503e3c'], wall:['#48342c','#272020'], lip:'#9b7962', face:'#553927', pipe:'#9a6f51', lamp:'#ffba60', shade:'#150a10', wash:'#ff9a3e', paint:'#ffc349'},
      {deck:['#535872','#383852'], wall:['#302f48','#1e1b34'], lip:'#7c83ab', face:'#343057', pipe:'#64628e', lamp:'#7cedff', shade:'#090523', wash:'#9583ff', paint:'#cf98ff'}
    ][theme];
    const ink = '#080f16', white = '#d3ece6', amber = '#ffb534';
    const ctx = deck.getContext('2d', {alpha:false});
    const tile = (x,y) => map[y] && map[y][x];
    const wall = (x,y) => tile(x,y)==='#';
    const open = (x,y) => !!tile(x,y) && !wall(x,y) && tile(x,y)!=='X';
    const rect = (x,y,w,h,c) => {
      ctx.fillStyle=c; ctx.fillRect(x,y,w,h);
    };
    const path = pts => {
      ctx.beginPath();
      for(let n=0;n<pts.length;n+=2) ctx.lineTo(pts[n],pts[n+1]);
    };
    const line = (pts,c,w=1) => {
      path(pts); ctx.lineWidth=w; ctx.strokeStyle=c; ctx.stroke();
    };
    const poly = (pts,c) => {
      path(pts); ctx.closePath(); ctx.fillStyle=c; ctx.fill();
    };
    const disk = (x,y,r,c) => {
      ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI);
      ctx.fillStyle=c; ctx.fill();
    };
    const gr = (x,y,w,h,stops) => {
      const g = ctx.createLinearGradient(x,y,x+w,y+h);
      for(let i=0;i<stops.length;i++) g.addColorStop(i/(stops.length-1),stops[i]);
      return g;
    };
    const glow = (x,y,r,color,opacity) => {
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,color);
      g.addColorStop(1,color+'00');
      ctx.globalAlpha=opacity; rect(x-r,y-r,2*r,2*r,g); ctx.globalAlpha=1;
    };
    const rotate = (x,y,turn=0) => {
      ctx.save(); ctx.translate(x,y); ctx.rotate(turn*Math.PI/2);
    };
    const each = fn => {
      for(let y=0;y<rows;y++) for(let x=0;x<cols;x++){
        ctx.save(); ctx.translate(x*48,y*48); fn(x,y,tile(x,y)); ctx.restore();
      }
    };
    const bolt = (x,y) => {
      rect(x-1,y,3,3,'#03090eac'); rect(x,y,2,1,'#ecfff769');
    };
    const striped = (x,y,w,h,c,base) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
      rect(x,y,w,h,base);
      for(let a=x-h;a<x+w;a+=9) poly([a,y+h,a+h,y,a+h+4,y,a+4,y+h],c);
      ctx.restore();
    };
    const blades = (x,y,w,h) => {
      rect(x-2,y-2,w+4,h+5,'#bce2eb2f');
      rect(x-2,y-2,w+4,h+4,ink);
      for(let a=0;a<h;a+=4){
        rect(x,y+a,w,2,p.face); rect(x,y+a,w,1,p.lip);
      }
    };

    // Deck plates, drains, guide rails and worn floor stencils.
    rect(0,0,W,H,ink);
    each((x,y,t)=>{
      if(t==='#') return;
      rect(0,0,48,48,gr(0,0,32,62,p.deck));
      rect(1,1,47,47,pick(['#d5ffe907','#0000000b','#81cec409','#00112110']));
      rect(0,0,48,1,'#031a258c'); rect(0,0,1,48,'#031a258c');
      rect(1,1,47,1,'#d3ebd629'); rect(1,1,1,47,'#d3ebd622');
      const plate = rand();
      if(plate<.32){
        line([1,14,14,1],'#14212c5e',1.5);
        line([34,47,47,34],'#14212c5e',1.5);
        rect(6,6,2,2,'#0a17284f'); rect(41,41,2,2,'#0a17284f');
      }
      if(plate>.79){
        rect(1,23,47,1,'#0b1c2d66'); rect(1,24,47,1,'#ccecd923');
      }
      if(plate<.09 && t==='.'){
        ctx.globalAlpha=.58;
        blades(rand()<.5?5:32,8,11,32);
        ctx.globalAlpha=1;
      }
      if (rand()<.4) for(let a of [4,42])for(let b of [4,42]) rect(a,b,2,2,'#02101a5c');
      if (rand()<.18){
        const a=47*rand(), b=47*rand();
        for(let i=0;i<18;i++)disk(a+rand()*22-11,b+rand()*16-8,rand()*4,'#010c161a');
      }
      for(let i=0;i<8;i++){
        const a=48*rand(), b=48*rand();
        line([a,b,a+rand()*13,b-rand()*7],i%2?'#c6efe025':'#0e282430',.5+rand());
      }
      if(t==='.' && rand()<.048 && open(x+1,y) && open(x-1,y)){
        rotate(24,24,Math.floor(rand()*4));
        for(let i of [-7,4]) line([-10,i+4,0,i-1,10,i+4],'#d3dec977',5);
        ctx.restore();
      }
      for (const [dx,dy,r] of [[0,-1,0],[1,0,1],[0,1,2],[-1,0,3]]){
        if(!wall(x+dx,y+dy)) continue;
        rotate(24,24,r);
        rect(-24,-24,48,23,gr(0,-24,0,23,[p.shade+'a6',p.shade+'00']));
        if(wall(x+dx+dy,y+dy+dx) || wall(x+dx-dy,y+dy-dx)){
          const pos = r===0?-9:-16;
          rect(-24,pos,48,2,p.paint+'78');
          rect(-18,pos+3,12,1,'#e7e3b885');
          if(rand()<.21) for(let a=-19;a<19;a+=6)line([a,pos+6,a+3,pos+2],p.paint+'9b',3);
        }
        ctx.restore();
      }
      if(t==='A'||t==='B'||t==='C'){
        ctx.font='900 39px sans-serif'; ctx.textAlign='center';
        ctx.fillStyle='#e4f3df9c'; ctx.fillText(t,24,38);
        rect(5,5,2,14,'#ecf4de75'); rect(41,29,2,14,'#ecf4de75');
        rect(5,5,10,2,'#ecf4de75'); rect(33,41,10,2,'#ecf4de75');
        rect(7,24,34,2,p.deck[0]);
      }
      if(t==='E'){
        const inward=[y,cols-1-x,rows-1-y,x];
        const turn=inward.indexOf(Math.min(...inward));
        rotate(24,24,turn);
        rect(-23,-23,46,46,'#171a1d');
        rect(-20,-20,40,40,gr(0,-20,0,40,['#a9632e','#35291e']));
        for (let a=-16;a<=16;a+=5)rect(-20,a,40,1,'#120f0c66');
        for(const a of [-22,17])striped(-22,a,44,5,amber,'#080c11');
        for (const a of [-8,2]) line([-10,a-1,0,a+5,10,a-1],'#ffe091',4);
        for(const a of [-20,20]){
          rect(a-2,-13,4,26,'#1a130c'); rect(a-1,-11,2,22,amber);
          lights.push({x:x*48+24+(turn%2?0:a),y:y*48+24+(turn%2?a:0),c:amber,f:0,pad:true});
        }
        glow(0,0,44,amber,.2);
        ctx.restore();
      }
    });
    // The spine is a single maintenance deck. Clip to bare tiles so the
    // guides pass UNDER cover and line up on both map orientations.
    const accent=['#6ae6de','#ff8c32','#bb99ff'][theme];
    ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);
    for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++)
      if('EABCD'.includes(tile(x,y)))ctx.rect(x*48,y*48,48,48);
    ctx.clip('evenodd');
    ctx.translate(W/2,H/2);
    const wide=W>H, span=Math.max(W,H)/2;
    if(wide)ctx.rotate(Math.PI/2);
    rect(-61,-span,122,span*2,gr(-61,0,122,0,[p.shade+'55',p.wash+'1e',p.shade+'55']));
    for(const s of [-1,1]){
      const a=65*s;
      rect(a-5,-span,10,2*span,gr(a-5,0,10,0,[p.lip,p.shade+'ab',p.shade+'c9',p.lip]));
      for(let y=24-span;y<span;y+=48){
        rect(a-1,y-18,2,36,accent+'93');
        rect(a-5,y-2,10,4,ink);
        rect(a-4,y-2,8,1,p.lip);
        rect(a+s*10-1,y-10,2,20,p.paint+'75');
      }
    }
    // Recessed octagonal lift with a different painted insignia at each site.
    if(wide)ctx.rotate(-Math.PI/2);
    function lift(r,c){
      const b=r*.42;
      poly([-b,-r,b,-r,r,-b,r,b,b,r,-b,r,-r,b,-r,-b],c);
    }
    lift(84,p.lip);lift(82,ink);lift(79,p.face);lift(72,ink);
    lift(69,gr(-48,-80,100,160,[p.deck[0],p.deck[1],p.face]));
    for(let i=0;i<8;i++){
      if(i%2)striped(-19,-79,38,6,p.paint+'96',p.shade);
      else{
        rect(-20,-79,40,6,ink);rect(-16,-77,32,2,accent+'c9');
        rect(-10,-66,20,2,white+'6a');
      }
      for(const x of [-25,25])bolt(x,-77);
      line([27,-68,22,-53,13,-44],ink+'99',1.5);
      ctx.rotate(Math.PI/4);
    }
    const stencil=accent+'77';
    if(theme===0){
      for(let i=0;i<6;i++){
        poly([-3,-15,-20,-32,-4,-39,13,-38,9,-18],stencil);
        ctx.rotate(Math.PI/3);
      }
      disk(0,0,10,stencil);
    }else if(theme===1){
      poly([-30,-19,-7,-6,5,-40,31,4,25,23,9,34,-17,31,-31,15],stencil);
      poly([-18,22,0,-8,18,22],p.face);
    }else{
      for(let i=0;i<3;i++){
        poly([-22,-26,0,-39,22,-26,22,-16,0,-29,-22,-16],stencil);
        ctx.rotate(Math.PI*2/3);
      }
      poly([0,-22,18,10,-18,10],stencil);
    }
    ctx.restore();
    // Directional cast shadows extend away from the light, down and to the right.
    ctx.save(); ctx.beginPath();
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) {
      if(wall(x,y) || tile(x,y)==='X') ctx.rect(x*48+7,y*48+9,48,48);
    }
    ctx.fillStyle=p.shade+'76'; ctx.fill();ctx.restore();
    // A near-black contact edge under the wall and the cargo stacks.
    ctx.beginPath();
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)
      if(wall(x,y)||tile(x,y)==='X')ctx.rect(x*48+2,y*48+4,48,48);
    ctx.fillStyle=p.shade+'8a';ctx.fill();
    for(let i=0;i<cols*rows/8;i++)glow(rand()*W,rand()*H,95+rand()*120,rand()<.42?p.wash:p.shade,rand()*.16);
    // Occasional trailing unpowered cables tucked in corners.
    each((x,y,t)=>{
      if(t!=='.'||rand()>.58) return;
      for (const [dx,dy,r] of [[0,-1,0],[1,0,1],[0,1,2],[-1,0,3]]){
        if(!wall(x+dx,y+dy)||!wall(x+dy,y-dx)) continue;
        rotate(24,24,r);
        for(let i=0;i<2;i++){
          const r1=rand()*16, r2=rand()*8;
          ctx.beginPath();ctx.moveTo(-10+i*7,-25);
          ctx.bezierCurveTo(-10-i*5,7+r1,-2+r2,-13+i*9,27,-10+i*6);
          ctx.strokeStyle='#060a11b8';ctx.lineWidth=4;ctx.stroke();
          ctx.strokeStyle=i?p.pipe:'#876144';ctx.lineWidth=1;ctx.stroke();
        }
        ctx.restore();break;
      }
    });

    // Solid walls have raised tops and a recessed façade. Corners share a silhouette.
    each((x,y,t)=>{
      if(t!=='#')return;
      rect(0,0,48,48,ink);
      if(wall(x,y+1))return;
      rect(1,33,46,13,gr(0,33,0,13,[ink,p.face,p.face,ink]));
      rect(3,44,42,1,p.lip+'6f');
      for(let a of [2,38]){
        rect(a,32,7,15,ink); rect(a+1,33,5,12,p.face); rect(a+1,34,1,10,p.lip+'9a');
      }
      if(rand()<.4)striped(10,39,27,4,p.paint+'a4','#131617');
      else for(let i=0;i<6;i++)rect(12+i*4,38,2,5,ink);
    });

    function pipe(x,y,w,h,color) {
      rect(x-2,y-2,w+4,h+4,ink);
      rect(x,y,w,h,gr(x,y,0,h,['#17202c',color,color,'#0d151c']));
      rect(x,y+1,w,1,'#dcfff882');
      for(const a of [x+4,x+w-9]){
        rect(a-1,y-1,6,h+2,ink); rect(a,y-1,4,h+1,p.lip);
        rect(a,y-1,4,1,'#e8fffa99');rect(a,y+3,4,h-3,'#01091480');
      }
    }
    // One strip of frames serves every fan. Seven blades repeat after
    // 1/7 rotation, so twelve phases are enough even at high refresh rates.
    const c=this.rotor=document.createElement('canvas');
    c.width=26*12;c.height=26;
    const rotor=c.getContext('2d');
    for(let j=0;j<12;j++){
      rotor.save();rotor.translate(j*26+13,13);
      rotor.save();rotor.rotate(j*Math.PI/42);
      for(let i=0;i<7;i++){
        rotor.rotate(Math.PI*2/7);
        rotor.beginPath();rotor.moveTo(1,-1);rotor.lineTo(6,-9);rotor.lineTo(10,-5);
        rotor.strokeStyle=p.lip;rotor.stroke();
        rotor.lineTo(8,0);rotor.lineTo(4,3);rotor.fillStyle=p.face;rotor.fill();
      }
      rotor.restore();
      for(const r of [5,3]){
        rotor.fillStyle=r===5?ink:p.pipe;rotor.beginPath();rotor.arc(0,0,r,0,Math.PI*2);rotor.fill();
      }
      rotor.fillStyle='#080c1699';
      rotor.fillRect(-7,-11,2,22);rotor.fillRect(5,-11,2,22);
      rotor.restore();
    }
    const fan = () => {
      disk(0,0,16,ink);disk(0,0,14,p.pipe);disk(0,0,13,'#050c14');
      for(let i of [-12,12])for(let j of [-12,12])bolt(i,j);
    };
    const lamp = (col,row,x,y,color,rotation) => {
      rotate(x,y,rotation);
      rect(-15,-4,30,9,ink);
      rect(-13,-3,26,6,p.pipe);
      rect(-11,-2,22,5,color);
      rect(-9,-1,18,2,'#eaffec');
      rect(-2,-3,4,7,ink);
      lights.push({x:col*48+x,y:row*48+y,c:color,f:rand()*12,side:rotation});
      ctx.restore();
    };
    each((x,y,t)=>{
      if(t!=='#') return;
      const u=wall(x,y-1),d=wall(x,y+1),l=wall(x-1,y),r=wall(x+1,y);
      const top = u?0:2, bottom=d?48:35, left=l?0:2, right=r?48:46;
      const detail=rand();
      rect(left,top,right-left,bottom-top,gr(0,top,0,bottom-top,p.wall));
      rect(left,top,right-left,2,u?'#000b14ac':p.lip);
      rect(left,top,2,bottom-top,l?'#000b14ac':p.lip);
      rect(right-2,top,2,bottom-top,ink);
      rect(left,bottom-2,right-left,2,d?ink:p.lip+'99');
      const midY=d?24:18;
      rotate(24,midY);
      if(detail<.29 && ((l&&r)||(u&&d))){
        if(u&&d&&(!(l&&r)||rand()>.5))ctx.rotate(Math.PI/2);
        pipe(-24,-10,48,10,rand()<.32?'#a56038':p.pipe);
        pipe(-24,3,48,7,p.pipe);
      } else if(detail<.38){
        fan();
        fans.push({x:x*48+11,y:y*48+midY-13,w:(7+detail*90)*(x%2?1:-1)});
        if(rand()<.33&&y>0)vents.push({x:x*48+24,y:y*48+midY,f:rand()*4});
      } else if(detail<.47){
        // The wall hardware identifies each facility even without the lighting.
        this.racks.push({x:x*48+24,y:y*48+midY,f:detail*173});
        rect(-17,-12,34,25,ink);
        if(theme===0){
          for(const a of [-14,-3,8]){
            rect(a,-10,7,21,gr(a,0,7,0,[p.face,p.lamp+'bf','#144a52']));
            for(const b of [-10,5]){
              rect(a,b,7,5,p.face); rect(a,b,7,1,p.lip);
            }
            rect(a+2,-4,1,8,white);
          }
          glow(0,0,25,p.lamp,.16);
        }else if(theme===1){
          rect(-14,-9,28,18,gr(-14,0,28,0,['#b1340c','#ffab29','#aa3a16']));
          for(let i=-12;i<=12;i+=5) rect(i,-9,3,18,ink);
          rect(-14,-1,28,3,ink);
          glow(0,0,33,'#ff5b15',.35);
        }else{
          for(let i=-10;i<11;i+=5){
            rect(-15,i,30,3,p.face);
            rect(-13,i,7,2,'#8bd1f4');
            rect(9,i,2,2,i===5?'#f45dd8':'#a473ff');
            rect(12,i,2,2,white);
          }
          glow(0,0,32,'#6a68fc',.20);
        }
      } else if(detail<.58){
        blades(-15,-9,30,20);
        for(let a of [-13,-8,9])rect(a,-10,2,21,ink);
      } else {
        const h=d?16:12;
        poly([-18,-h+3,-14,-h,14,-h,18,-h+3,18,h-3,14,h,-14,h,-18,h-3],ink);
        rect(-16,-h+2,32,2*h-4,gr(0,-h,0,h*2,[p.face,p.wall[1]]));
        rect(-14,-h+2,28,1,p.lip+'9b');
        for(const a of [-14,12])for(const b of [-h+4,h-6])bolt(a,b);
        if(detail<.77){
          for(let i=-4;i<5;i+=4)rect(-10,i,20,2,ink);
          rect(5,-7,2,15,p.pipe);
        } else if(detail<.87){
          rect(-8,-6,15,13,ink);rect(-6,-4,11,9,p.face);
          rect(-4,-3,7,3,'#fb452d');rect(-4,2,3,1,'#b2efdf');
          glow(-2,-3,16,'#ff4427',.48);
        } else {
          line([-10,0,-5,0,0,-5,9,-5],p.lip+'91',2);
          rect(-10,4,7,2,p.lip+'9b');
        }
      }
      ctx.restore();
      // Lamp locations follow the deck's long straight runs.
      const light = rand()<.21?'#ff5133':p.lamp;
      if(!d&&open(x,y+1)&&(x+2*y)%4===1) lamp(x,y,24,39,light,0);
      else if(!u&&open(x,y-1)&&(x+2*y)%4===3) lamp(x,y,24,5,light,2);
      else if(!l&&open(x-1,y)&&(y+2*x)%4===1) lamp(x,y,4,midY,light,1);
      else if(!r&&open(x+1,y)&&(y+2*x)%4===3) lamp(x,y,43,midY,light,-1);
    });

    // Materials handling crates have a bright, reinforced X brace.
    each((x,y,t)=>{
      if (t!=='X')return;
      const color=theme===1?'#3d7780':'#936337';
      const rim=theme===1?'#7cc3c0':'#e3ad60';
      rect(1,2,46,46,ink);
      rect(3,4,42,41,color);rect(3,35,42,10,'#090f18af');
      rect(5,6,38,31,ink);rect(7,8,34,27,color);
      rect(7,8,34,27,gr(7,8,25,27,['#081116d0','#08111661',rim+'33']));
      for(let i=11;i<35;i+=6)rect(9,i,30,1,ink+'59');
      for(let a of [7,41]){
        const bar=[a,8,48-a,34];
        line(bar,ink,8);line(bar,color,5);line([a,6,48-a,32],rim,1.5);
      }
      rect(4,3,40,2,rim); rect(4,37,40,1,rim);
      for(let a of [7,34]){
        rect(a,2,6,45,ink);rect(a+1,3,4,41,p.pipe);rect(a+1,4,4,3,white);
        rect(a+1,35,4,4,p.lip);rect(a+1,41,4,4,p.face);
      }
      rect(17,29,14,6,'#16191c');striped(19,30,10,4,amber,'#15181f');
      rect(15,39,18,4,ink);rect(16,40,9,1,white+'a8');rect(28,40,4,2,rim);
    });
    // Pools of light and contact reflections. Feather each beam across
    // its width, with short broken glints on the nearest steel edges.
    for(const l of lights){
      if(l.pad)continue;
      rotate(l.x,l.y,l.side);
      ctx.globalCompositeOperation='screen';
      glow(0,0,32,l.c,.60);glow(0,24,84,l.c,.23);
      const beam=gr(0,0,0,94,[l.c+'15',l.c+'00']);
      for(let a=28;a<=64;a+=9)poly([-10,0,10,0,a,94,-a,94],beam);
      for(const i of [-1,1]){
        rect(i*12-4,12,8,1.5,l.c+'71');
        rect(i*17-8,16,16,1,l.c+'48');
        rect(i*20-3,33,6,1,l.c+'53');
      }
      ctx.restore();
    }
    // Ink speckle, chipped paint and a soft falloff towards the perimeter.
    for(let i=0;i<W*H/85;i++){
      const x=rand()*W,y=rand()*H;
      rect(x,y,.5+rand()*2,.6+rand()*2,rand()<.72?'#02081547':'#fefbe325');
    }
    for(let a of [-1,1]){
      const x=a===1?0:W, y=a===1?0:H;
      rect(x,0,72*a,H,gr(x,0,72*a,0,[p.shade+'af',p.shade+'00']));
      rect(0,y,W,72*a,gr(0,y,0,72*a,[p.shade+'af',p.shade+'00']));
    }
    const haze=this.haze=document.createElement('canvas');haze.width=haze.height=40;
    const h=haze.getContext('2d'),mist=h.createRadialGradient(20,20,0,20,20,20);
    mist.addColorStop(0,white);mist.addColorStop(.55,white+'9c');mist.addColorStop(1,white+'00');
    h.fillStyle=mist;h.fillRect(0,0,40,40);
  }

  draw(ctx, time = 0) {
    ctx.drawImage(this.deck,0,0);
    ctx.save();
    // Sparks and vapour from edge hardware must stay inside the map.
    ctx.beginPath();ctx.rect(0,0,this.deck.width,this.deck.height);ctx.clip();
    ctx.globalAlpha=.77;
    for(const f of this.fans)
      ctx.drawImage(this.rotor,(Math.floor(f.w*time)%12+12)%12*26,0,26,26,f.x,f.y,26,26);
    for(const l of this.lights) {
      const alpha=.5+.5*Math.sin(l.f+time*(l.pad?5:2));
      ctx.globalAlpha=l.pad ? .22+.75*alpha : .07+.24*alpha;
      ctx.fillStyle=l.c;
      if (l.pad) {
        ctx.beginPath(); ctx.arc(l.x,l.y,3,0,2*Math.PI); ctx.fill();
      } else if(Math.abs(l.side)===1) ctx.fillRect(l.x-3,l.y-12,6,24);
      else ctx.fillRect(l.x-12,l.y-3,24,6);
    }
    // Coolant bubbles, sparks above the foundry and relay status LEDs.
    // Everything uses the supplied scene clock, frozen in reduced motion.
    ctx.fillStyle=['#c9ffff','#ffc261','#f1d1ff'][this.theme];
    for(const r of this.racks){
      const phase=(r.f+time*.66)%1;
      if(this.theme===2){
        ctx.globalAlpha=.78;
        ctx.fillRect(r.x-11,r.y-10+5*Math.floor(phase*5),6,2);
      }else for(let j=-1;j<=1;j++){
        const d=(phase+1+j*.31)%1;
        ctx.globalAlpha=.87*Math.sin(d*Math.PI);
        if(!this.theme)ctx.fillRect(r.x+j*11,r.y+5-d*11,2,2);
        else ctx.fillRect(r.x+j*9+4*Math.sin(6*d),r.y-6-d*29,1.7,3);
      }
    }
    for(const v of this.vents) {
      for(let i=0;i<3;i++) {
        const d=(v.f+time*.32+i/3)%1;
        const r=6+19*d;
        ctx.globalAlpha=.25*(1-d)*Math.min(1,d*6);
        ctx.drawImage(this.haze,v.x+8*Math.sin(7*d+v.f)-r,v.y-32*d-r,2*r,2*r);
      }
    }
    ctx.restore();
  }
}
