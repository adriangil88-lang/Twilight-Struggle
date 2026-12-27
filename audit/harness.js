'use strict';
/* Arnés común (estado base, tiradas forzadas, conductor de pendientes) para los oráculos 3 y 4. */
const path=require('path'),root=path.join(__dirname,'..');global.TS=global.TS||{};
if(!TS.newGame)for(const f of ['data_countries','data_cards','engine','events'])require(path.join(root,'js',f+'.js'));
const si=s=>s==='US'?0:1;
/* ---------- arnés ---------- */
function base(o){o=o||{};
  const g=TS.newGame(Object.assign({seed:11,optional:true},o.game||{}));let n=0;
  while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<900)TS.act(g,TS.legal(g)[0]);
  for(const id of TS.IDS)g.inf[id]=[0,0];
  g.hands.US=[];g.hands.USSR=[];g.defcon=o.defcon||5;g.vp=0;g.mil={US:0,USSR:0};g.fl={};g.effects=[];
  Object.assign(g.tf,{containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false,noChina:[false,false]});
  g.discard=[];g.removed=[];g.china={holder:'USSR',up:true};g.pend=null;g.tasks=[];g.space={US:0,USSR:0};
  if(o.turn)g.turn=o.turn;return g;}
const set=(g,id,u,r)=>{g.inf[id]=[u,r];};const I=(g,id,s)=>g.inf[id][si(s)];
function roll(g,vals){ // fuerza las tiradas siguientes buscando una semilla (usa solo la definición del PRNG mulberry32)
  for(let r=1;r<8e6;r++){let s=(r*2654435761)>>>0,ok=true;const s0=s;
    for(const v of vals){s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);if(1+Math.floor(((t^(t>>>14))>>>0)/4294967296*6)!==v){ok=false;break;}}
    if(ok){g.rng=s0;return;}}throw new Error('sin semilla para '+vals);}
function drive(g,pk){ // resuelve pendientes: pk.c = ids de país por orden, pk.i = índices de opción, pk.card = cartas; resto → 1ª legal
  const P={c:(pk&&pk.c||[]).slice(),i:(pk&&pk.i||[]).slice(),card:(pk&&pk.card||[]).slice()};let n=0;
  while(g.pend&&n++<80){if(g.pend.k==='play'||g.pend.k==='headline')break;const L=TS.legal(g);let a=null;
    if(g.pend.k==='opsmode'&&pk&&pk.m){a=L.find(y=>y.m===pk.m)||null;}
    else if(['place','country','ops'].includes(g.pend.k)){for(let j=0;j<P.c.length;j++){const x=L.find(y=>y.c===P.c[j]);if(x){a=x;P.c.splice(j,1);break;}}
      if(!a&&pk&&pk.exact&&g.pend.k==='place'){a=L.find(y=>y.done)||null;}}
    else if(g.pend.k==='choice'){if(P.i.length){const k=P.i.shift();a=L.find(y=>y.i===k);}}
    else if(g.pend.k==='card'||g.pend.k==='cards'){if(P.card.length){const k=P.card.shift();a=L.find(y=>y.c===k);}else if(g.pend.k==='cards')a=L.find(y=>y.done);}
    a=a||L[0];if(!TS.act(g,a))throw new Error('respuesta ilegal '+JSON.stringify(a)+' en '+g.pend.k);}
  return g;}
function play(g,s,id,m,pk,filler){const pool=[53,60,66,74,75,78];if(!filler)for(const x of ['US','USSR']){let k=0;while(g.hands[x].length<4)g.hands[x].push(pool[k++]);}
  if(!g.hands[s].includes(id))g.hands[s].push(id);g.phasing=s;TS.doPlay(g,s,id,m||'e');TS.run(g);return drive(g,pk);}

const logs=g=>g.log.map(x=>x.t).join('\n');
module.exports={base,set,I,roll,drive,play,logs};
