const TAU=Math.PI*2;
class View{
  constructor(canvas,b){
    this.cv=canvas;this.ctx=canvas.getContext('2d');this.b=b;
    this.terrain=new Terrain(b.f.map,b.info[3],b.seed);this.zoom=1;this.dx=this.dy=0;
    this.fx=[];this.hit=0;this.clock=0;this.resize();
  }
  resize(){
    const c=this.cv,f=this.b.f;
    this.dpr=Math.min(devicePixelRatio||1,2.5);
    this.w=c.clientWidth;this.h=c.clientHeight;
    c.width=Math.round(this.w*this.dpr);c.height=Math.round(this.h*this.dpr);
    this.fit=Math.max(.01,Math.min(this.w/f.W,(this.h-25)/f.H));this.place();
  }
  place(){
    this.s=this.fit*this.zoom;
    const l=this.b.f.W*this.s,h=this.b.f.H*this.s,clip=(v,r)=>clamp(v,-Math.max(0,r),Math.max(0,r));
    this.dx=clip(this.dx,(l-this.w)/2);this.dy=clip(this.dy,(h-this.h+25)/2);
    this.ox=(this.w-l)/2+this.dx;this.oy=(this.h+25-h)/2+this.dy;
  }
  scaleAt(z,x,y){
    const k=clamp(z,1,3)/this.zoom;
    this.dx=(x-this.w*.5)*(1-k)+this.dx*k;
    this.dy=(y-(this.h+25)*.5)*(1-k)+this.dy*k;
    this.zoom=clamp(z,1,3);this.place();
  }
  world(x,y){return {x:(x-this.ox)/this.s,y:(y-this.oy)/this.s}}
  push(e){
    const shot=e.tx!==undefined;
    if(e.key==='breach'||e.key==='surge'||e.key==='wave')this.hit=.23;
    e.life=e.max=e.msg?1:shot?.14:e.key==='gas'?.72:.45;
    if(!shot&&!e.msg){
      e.color=['death','breach','hit','wave','radio'].includes(e.key)?GOLD:GREEN;
      e.dots=Array.from({length:e.key==='gas'?36:10},()=>[Math.random()*TAU,20+Math.random()*(e.r||50),2+Math.random()*4]);
    }
    this.fx.push(e);
    if(this.fx.length>140)this.fx.shift();
  }
  draw(dt,aim,target,reduce){
    const g=this.ctx,b=this.b,scale=this.dpr*this.s,f=b.f;
    this.clock+=dt;this.hit=Math.max(0,this.hit-dt);const t=reduce?0:this.clock;
    const shake=reduce?0:this.hit*9;
    g.resetTransform();g.clearRect(0,0,this.cv.width,this.cv.height);
    const ox=this.dpr*(this.ox+shake*Math.sin(t*71)),oy=this.dpr*(this.oy+shake*Math.cos(t*87));
    g.setTransform(scale,0,0,scale,ox,oy);
    g.lineCap='round';g.lineJoin='round';
    const disk=(p,r,fill,stroke,w=2)=>{
      g.beginPath();g.arc(p.x,p.y,r,0,TAU);
      if(fill){g.fillStyle=fill;g.fill()}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke()}
    };
    const line=(x,y,x1,y1,c,w)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=c;g.lineWidth=w;g.stroke()};
    const glow=(p,r,c)=>{
      const gr=g.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      gr.addColorStop(0,c+'a0');gr.addColorStop(1,c+'00');disk(p,r,gr);
    };
    const label=(p,s,c,size=20)=>{
      g.font=size+'px Bar, sans-serif';g.textAlign='center';g.textBaseline='middle';
      g.lineWidth=6;g.strokeStyle='#071213';g.strokeText(s,p.x,p.y);g.fillStyle=c;g.fillText(s,p.x,p.y);
    };
    const ring=(p,r,c)=>{
      disk(p,r,c+'24',c,2);g.save();g.setLineDash([6,9]);g.lineDashOffset=-t*16;disk(p,r-6,null,c,2);g.restore();
      for(let i=0;i<4;i++){
        let a=i*TAU/4, x=Math.cos(a),y=Math.sin(a);
        line(p.x+x*(r-12),p.y+y*(r-12),p.x+x*(r+5),p.y+y*(r+5),c,4);
      }
    };
    this.terrain.draw(g,t);
    for(let p of f.doors.values()){
      g.save();g.translate(p.x,p.y);if(p.vertical)g.rotate(TAU/4);
      g.fillStyle='#091318';g.fillRect(-25,-10,50,23);
      g.fillStyle='#865434';g.fillRect(-23,-8,46,13);
      for(let x=-22;x<22;x+=11)line(x,-7,x+6,4,'#e5a950',4);
      for(let x=-1;x<=1;x++)line(x*12-3,9,x*12+3,9,x+1<p.hp?'#ff6939':'#293339',3);
      g.restore();
    }
    for(let p of b.pools){
      glow(p,27,GREEN);
      for(let k=0;k<6;k++){
        const a=k*TAU/6;
        disk({x:p.x+Math.sin(a)*9,y:p.y+Math.cos(a)*8},7+Math.cos(k+t*2)*2,'#93e12787');
      }
      disk(p,6,'#d6f65f','#48642e');disk(p,2,'#ffffff');
    }
    for(let p of b.packs)if(!p.used){
      g.save();g.translate(p.x,p.y+Math.sin(t*3)*2);g.fillStyle='#081213';g.fillRect(-14,-11,28,22);g.fillRect(-7,-15,14,5);
      g.fillStyle=GOLD;g.fillRect(-11,-8,22,16);g.fillStyle='#54381c';g.fillRect(-9,-1,18,3);g.fillRect(-3,-4,6,9);g.restore();
    }
    for(let p of b.traps){disk(p,12,'#122428',ICE,2);line(p.x-5,p.y-5,p.x+5,p.y+5,ICE,3);line(p.x+5,p.y-5,p.x-5,p.y+5,ICE,3)}
    for(let p of b.gas){
      g.save();g.globalAlpha=Math.min(1,p.life*1.3);
      const radius=p.radius;glow(p,radius*1.3,GREEN);disk(p,radius,'#b0ff2321','#c7ff3988');
      for(let j=0;j<32;j++){
        const a=j*2.39996+t*.25,d=radius*(.1+.69*(j/32)**.5),r=radius*(.16+.10*Math.sin(j+t*1.5));
        const dot={x:p.x+Math.cos(a)*d,y:p.y+Math.sin(a)*d};
        disk(dot,r,j%3?'#beff332c':'#54d81252');
        if(j%3)disk(dot,1.5+2*(j%3),'#eaff8c');
      }
      g.restore();
    }
    if(b.call)ring(b.call.pad,36+4*Math.cos(t*7),'#ff8752');
    if(b.mark)ring(b.mark,33,ICE);
    let targets;
    if(aim){
      const radius=b.started?b.bloomRadius:b.startRadius;
      targets=b.valid(aim)?b.covers(aim,radius):[];
      const col=targets.some(u=>b.started||u.hp<=b.openingDamage)?GREEN:GOLD;
      ring(aim,radius,col);
      for(let p of targets)disk(p,23,b.started||p.hp<=b.openingDamage?'#d5ff423b':'#ffab342e');
      for(let d of [-1,1]){line(aim.x+4*d,aim.y,aim.x+13*d,aim.y,col,3);line(aim.x,aim.y+4*d,aim.x,aim.y+13*d,col,3)}
    }
    for(let u of b.units){
      if(u.team==='zombie'&&b.surge)glow(u,36,'#f1ff4d');
      if(u.order==='salvage'&&u.loot&&!u.loot.used){g.save();g.setLineDash([4,8]);g.lineDashOffset=-20*t;line(u.x,u.y,u.loot.x,u.loot.y,'#ffdd8299',2);g.restore()}
      drawActor(g,u,t);
      if(u.slow>0)disk(u,20,'#81edff55',ICE,3);
    }
    if(b.call){
      const u=b.call.caller,p=b.call.pad;
      if(u){ring(u,33,'#ff9054');label({x:u.x,y:u.y-45},'CALLER','#ffbd53',20)}
      label({x:p.x,y:p.y},Math.ceil(b.call.arrival-b.time)+'s','#ffbf6d',26);
    }
    for(let e of this.fx){
      const age=1-e.life/e.max;
      g.globalAlpha=Math.min(1,e.life/e.max*1.75);
      if(e.tx!==undefined){
        const flame=e.key==='flame',c=flame?'#ff7826':e.key==='sniper'?ICE:'#ffce67';
        line(e.x,e.y,e.tx,e.ty,c+'56',flame?24:7);line(e.x,e.y,e.tx,e.ty,c,flame?9:2.7);
        disk({x:e.tx,y:e.ty},3+age*6,'#fff5a7');if(flame)glow({x:e.tx,y:e.ty},31,c);
      }else if(e.msg)label({x:e.x,y:e.y-25-age*34},e.msg,e.color);
      else if(!reduce){
        disk(e,8+age*(e.r||37),null,e.color,2.5);
        for(let [a,v,r] of e.dots){
          g.fillStyle=e.color;g.fillRect(e.x+Math.cos(a)*v*age,e.y+Math.sin(a)*v*age,r*(1-age),r*(1-age));
        }
      }
      g.globalAlpha=1;e.life-=dt;
    }
    this.fx=this.fx.filter(e=>e.life>0);
    if(targets){
      // A broken amber ring marks a merc who would survive the opening cloud.
      g.save();
      for(const p of targets){
        const survives=!b.started&&p.hp>b.openingDamage;
        g.setLineDash(survives?[8,10]:[]);
        const gap=p.star ? .87 : 0;
        g.beginPath();g.arc(p.x,p.y,23,-TAU/4+gap,TAU*.75-gap);
        g.strokeStyle='#051416df';g.lineWidth=5;g.stroke();
        g.strokeStyle=survives?GOLD:GREEN;g.lineWidth=3;g.stroke();
      }
      g.restore();
    }
    g.resetTransform();
    for(const u of b.mercs)if(u.hp>0&&u.hp<u.max)drawMercHealth(g,u,scale,ox,oy);
  }
}
