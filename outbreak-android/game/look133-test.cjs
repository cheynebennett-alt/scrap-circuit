// Compare rendered sprites using the offline CPU canvas in the art workstation.
// Run with @napi-rs/canvas installed. No image resources or network are needed.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {Path2D,createCanvas}=require('@napi-rs/canvas');
const document={createElement(name){assert.equal(name,'canvas');return createCanvas(1,1)}};
const src=['sim','actors'].map(n=>fs.readFileSync(path.resolve(__dirname,n+'.js'),'utf8')).join('\n');
const {drawActor,mercOptions,playableKinds,evolutionCards,classCards,bonuses}=new Function('Path2D','document','module',src+'\nreturn {drawActor,mercOptions,playableKinds,evolutionCards,classCards,bonuses};')(Path2D,document,undefined);
const kinds=['commander','heavy','scout','medic','cqc'];
assert.ok(kinds.every(k=>playableKinds.includes(k)));
function body(kind,z,mods={}){
 return {team:z?'zombie':'merc',kind,id:1,x:0,y:0,angle:0,firing:0,hp:100,max:100,star:0,scale:1,skills:{},evolutions:{},traits:{},...mods};
}
const image=createCanvas(220,220),g=image.getContext('2d');
function shot(u){
 g.clearRect(0,0,220,220);g.save();g.translate(106,110);g.scale(2.3,2.3);
 drawActor(g,u,0,true);g.restore();
 return createHash('sha256').update(g.getImageData(0,0,220,220).data).digest('hex');
}
let checks=0;
const selected=ids=>Object.fromEntries(ids.map(id=>[id,1]));
const rewards=['undying','titan','hunger','hysteria','blackDeath','colossus','winterWrath'];
for(const k of kinds)for(const z of [false,true]){
 const base=shot(body(k,z)),seen=new Map([[base,'plain']]);
 function distinct(id,cfg){
   const hash=shot(body(k,z,cfg));
   assert.ok(!seen.has(hash),k+' '+id+' visually identical to '+seen.get(hash));seen.set(hash,id);checks++;
 }
 if(z){
    for(const id in evolutionCards){
      const config={evolutions:{[id]:1},evolvedThrough:1};
      if(classCards[id]&&classCards[id]!==k)assert.equal(shot(body(k,z,config)),base);
      else distinct(id,config);
    }
    for(const id of bonuses)distinct(id,{hordeBonus:id});
    for(const id of ['blood','frost','unholy','death'])for(const ascended of [false,true])distinct(id+' '+ascended,{lord:id,ascended});
    for(const id of rewards)distinct(id,{legends:{[id]:true}});
    for(const id of ['vigor','vengeance','haste'])distinct(id,{boons:{[id]:1}});
    assert.equal(shot(body(k,z,{portraitBase:true,lord:'frost',hordeBonus:'leech',evolutions:{bleed:1},legends:{hunger:true}})),base);
 }else{
   const ids=mercOptions(k);
   for(const id of ids)distinct(id,{skills:{[id]:1}});
   const all=shot(body(k,z,{skills:selected(ids),specs:ids}));
   assert.equal(shot(body(k,z,{skills:selected(ids),specs:ids,portraitBase:true})),base);
   for(const id of ids){
      const subset=ids.filter(q=>q!==id);
      assert.notEqual(shot(body(k,z,{skills:selected(subset),specs:subset})),all,k+' '+id+' lost among other upgrades');checks++
   }
 }
}
assert.notEqual(shot(body('commander',true)),shot(body('commander',true,{feasting:.49})));
assert.notEqual(shot(body('commander',true)),shot(body('commander',true,{fragment:true})));
console.log('PASS',checks,'distinct class-specific visual checks, all five Merc and zombie forms, before/after, split and consumption.');
module.exports={body,drawActor,kinds,mercOptions,selected};
