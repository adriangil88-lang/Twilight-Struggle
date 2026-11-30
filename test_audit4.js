/* Auditoría de reglas/cartas contra el texto de las cartas, el reglamento 2015 y la FAQ v5. node test_audit.js */
global.TS={};for(const f of ['data_countries','data_cards','engine','events'])require('./js/'+f+'.js');
const assert=require('assert');const C=TS.C,CARDS=TS.CARDS;
let pass=0,fail=0;const fails=[];
function T(name,fn){try{fn();pass++;}catch(e){fail++;fails.push(name+': '+e.message.split('\n')[0]);}}
function base(opt){ // partida en la ronda 1 del turno 1 (USSR), mapa vacío, manos vacías
  const g=TS.newGame(Object.assign({seed:7},opt||{}));let n=0;
  while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<800){const L=TS.legal(g);TS.act(g,L[0]);}
  for(const id of TS.IDS)g.inf[id]=[0,0];
  g.hands.US=[];g.hands.USSR=[];g.defcon=5;g.vp=0;g.mil={US:0,USSR:0};g.fl={};g.effects=[];
  g.tf=Object.assign(g.tf,{containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false,noChina:[false,false]});
  g.discard=[];g.removed=[];g.china={holder:'USSR',up:true};g.pend=null;g.tasks=[];
  return g;
}
function forceRoll(g,vals){ // busca un estado del RNG que produzca esas tiradas
  for(let r=0;r<4e6;r++){let s=(r*2654435761)>>>0,ok=true;
    for(const v of vals){s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);const x=((t^(t>>>14))>>>0)/4294967296;if(1+Math.floor(x*6)!==v){ok=false;break;}}
    if(ok){g.rng=(r*2654435761)>>>0;return;}}
  throw new Error('no roll');
}
function play(g,s,id,m,pick,nf){ // juega y resuelve pendientes con pick(g)=>respuesta (por defecto la primera legal)
  const pool=[53,60,66,74,75,78];if(!nf)for(const x of ['US','USSR']){let k=0;while(g.hands[x].length<4)g.hands[x].push(pool[k++]);}
  g.hands[s].includes(id)||g.hands[s].push(id);
  g.phasing=s;TS.doPlay(g,s,id,m);TS.run(g);let n=0;
  while(g.pend&&n++<60){if(g.pend.k==='play')break;const a=pick?pick(g):null;const L=TS.legal(g);const r=a||L[0];if(!TS.act(g,r)){throw new Error('resp ilegal '+JSON.stringify(r)+' pend '+g.pend.k);}
    if(g.pend&&g.pend.k==='play')break;}
}
const set=(g,id,u,r)=>{g.inf[id]=[u,r];};
const logs=g=>g.log.map(x=>x.t).join('\n');

/* ---- reglas generales ---- */
/* ===== Auditoría 3: eventos por carta (texto de las imágenes + FAQ) ===== */
const seq=(...ids)=>{let i=0;return g=>{const L=TS.legal(g);while(i<ids.length){const w=ids[i++];const f=typeof w==='object'?L.find(x=>Object.keys(w).every(k=>x[k]===w[k])):L.find(x=>x.c===w);if(f)return f;}return L.find(x=>x.done)||L[0];};};
/* ===== Auditoría 4: contraste con el texto OCR de las imágenes de las cartas del módulo ===== */
const asks=(g)=>TS.legal(g);
const I=(g,id)=>g.inf[id];
function turnOf(g,s){g.pend=null;g.tasks=[];g.turnSide=s;g.arDone={US:0,USSR:0};g.hands[s]=[53,60];TS.TASK.next(g);TS.run(g);return TS.legal(g);}
T('40 CMC: la URSS la jugó; EEUU (amenazado) puede cancelarla quitando 2 de W.Germany/Turquía',()=>{
  const g=base();set(g,'turkey',3,0);g.tf.cmc='US';g.tf.cmcBy='USSR';
  const L=turnOf(g,'US');assert(L.some(x=>x.k==='cmc'));
  TS.act(g,L.find(x=>x.k==='cmc'));assert.strictEqual(I(g,'turkey')[0],1);assert.strictEqual(g.tf.cmc,null);});
T('40 CMC: la URSS puede cancelarla quitando 2 de Cuba',()=>{
  const g=base();set(g,'cuba',0,3);g.tf.cmc='US';g.tf.cmcBy='USSR';
  const L=turnOf(g,'USSR');assert(L.some(x=>x.k==='cmc'));
  TS.act(g,L.find(x=>x.k==='cmc'));assert.strictEqual(I(g,'cuba')[1],1);assert.strictEqual(g.tf.cmc,null);});
T('40 CMC: sin 2 de influencia en esos países no hay opción de cancelar',()=>{
  const g=base();set(g,'cuba',0,1);set(g,'turkey',1,0);g.tf.cmc='US';g.tf.cmcBy='USSR';
  assert(!turnOf(g,'US').some(x=>x.k==='cmc'));});
T('87 Reformer: bloquea golpes de la URSS en Europa, no realineamientos (texto de la carta)',()=>{
  const g=base();set(g,'italy',2,0);set(g,'france',2,0);g.fl.reformer=true;
  const src=require('fs').readFileSync('./js/engine.js','utf8');
  assert(/function coupOK[\s\S]{0,700}reformer/.test(src));
  assert(!/function realOK[\s\S]{0,400}reformer/.test(src));});
T('11 Korean War (2ª ed.): no cambia el DEFCON',()=>{const g=base();set(g,'skorea',1,0);g.defcon=5;forceRoll(g,[6]);play(g,'USSR',11,'e');assert.strictEqual(g.defcon,5);});
T('13 Arab-Israeli War: −1 si EEUU controla Israel (2ª ed.)',()=>{const g=base();set(g,'israel',4,0);forceRoll(g,[4]);play(g,'USSR',13,'e');assert.strictEqual(g.mil.USSR,2);assert.strictEqual(I(g,'israel')[1]>0&&I(g,'israel')[0]===0,false);});
T('21 NATO: Brush War no puede atacar países europeos controlados por EEUU',()=>{const g=base();g.fl.nato=true;set(g,'italy',3,0);const lst=[];play(g,'USSR',36,'e',gg=>{const L=TS.legal(gg);lst.push(...L.map(x=>x.c));return L[0];});assert(!lst.includes('italy'));});
T('59 Flower Power: 2 PV a la URSS por guerra de EEUU jugada por Ops o evento, no en Carrera Espacial (FAQ)',()=>{
  const g=base();g.fl.flowerPower=true;set(g,'skorea',0,0);play(g,'US',11,'inf');assert.strictEqual(g.vp<=-2,true);});
T('92 Terrorism: 2 descartes aleatorios si Iranian Hostage Crisis ya se jugó (FAQ)',()=>{const g=base();g.fl.hostage=true;g.hands.US=[53,60,66,74];g.hands.USSR=[];play(g,'USSR',92,'e',null,true);assert.strictEqual(g.hands.US.length,2);});
console.log('auditoría 4:',pass,'correctas,',fail,'fallos');for(const f of fails)console.log(' ✗',f);
