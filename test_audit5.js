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
/* ===== Auditoría 5: partida completa / huecos ===== */
const endT=g=>{g.pend=null;g.tasks=[];TS.TASK.endTurn(g);TS.run(g);};
const sc=(g)=>[...Object.keys(CARDS)].map(Number).find(i=>CARDS[i].scoring&&i!==6);
T('4.1 fin de turno: la Carta China boca abajo vuelve boca arriba',()=>{const g=base();g.china={holder:'US',up:false};endT(g);assert.strictEqual(g.china.up,true);assert.strictEqual(g.china.holder,'US');});
T('4.1 ops militares: quien no llega a DEFCON pierde PV por diferencia',()=>{const g=base();g.defcon=4;g.mil={US:4,USSR:1};endT(g);assert.strictEqual(g.vp,3);});
T('4.1 ops militares: ambos cumplen → 0 PV; se reinician a 0',()=>{const g=base();g.defcon=3;g.mil={US:3,USSR:5};endT(g);assert.strictEqual(g.vp,0);assert.deepStrictEqual(g.mil,{US:0,USSR:0});});
T('4.1 DEFCON mejora +1 al inicio del siguiente turno y no pasa de 5',()=>{const g=base();g.defcon=3;endT(g);let n=0;while(g.pend&&g.pend.k!=='play'&&n++<50)TS.act(g,TS.legal(g)[0]);assert.strictEqual(g.defcon,4);});
T('10.3.1 20 PV logrados por ops militares + carta de puntuación retenida por el ganador → pierde',()=>{const g=base();g.vp=18;g.defcon=5;g.mil={US:5,USSR:0};g.hands.US=[sc(g)];endT(g);assert(g.over);assert.strictEqual(g.winner,'USSR');});
T('10.3.1 20 PV sin carta retenida → gana',()=>{const g=base();g.vp=18;g.defcon=5;g.mil={US:5,USSR:0};endT(g);assert(g.over);assert.strictEqual(g.winner,'US');});
T('4.2 carta de puntuación retenida por EEUU (sin 20 PV) → gana la URSS',()=>{const g=base();g.hands.US=[sc(g)];endT(g);assert(g.over&&g.winner==='USSR');});
T('4.2 ambos retienen puntuación → gana EEUU',()=>{const g=base();g.hands.US=[sc(g)];g.hands.USSR=[+Object.keys(CARDS).find(i=>CARDS[i].scoring&&i!=6&&i!=sc(g))];endT(g);assert(g.over&&g.winner==='US');});
T('4.3.1 se baraja el descarte cuando el mazo se agota al repartir (mano 9 desde turno 4)',()=>{const g=base();g.deck=[53,60];g.discard=[66,74,75,78,1,2,3,4,5,8,11,13,14,15,16,17,18,19,20,21,22,23,24,25];g.turn=4;endT(g);assert.strictEqual(g.turn,5);assert(logs(g).includes('baraja'),'sin barajado');assert.strictEqual(g.hands.US.length,9);assert.strictEqual(g.hands.USSR.length,9);});
T('10 puntuación final: China da 1 PV, Europa decide al instante',()=>{const g=base();g.china={holder:'US',up:true};TS.finalScoring(g);assert(g.over&&g.winner==='US');});
T('10 final: empate de PV → empate',()=>{const g=base();g.china={holder:null,up:true};TS.finalScoring(g);assert(g.over&&g.winner==null);});
T('10 final: control de Europa gana aunque vaya perdiendo en PV',()=>{const g=base();g.vp=-15;for(const id of TS.IDS){if(C[id].region==='EU'||C[id].reg==='EU')set(g,id,0,C[id].stab+1);}const eu=TS.IDS.filter(i=>(C[i].region||C[i].reg)==='EU');assert(eu.length>5);TS.finalScoring(g);assert(g.over&&g.winner==='USSR');});
T('5.? DEFCON 1 por cualquier medio → pierde quien lo provoca',()=>{const g=base();g.phasing='US';TS.setDefcon(g,1);assert(g.over&&g.winner==='USSR');});
T('5.? DEFCON no supera 5',()=>{const g=base();TS.setDefcon(g,9);assert.strictEqual(g.defcon,5);});
T('Tamaño de mano: 8 cartas turnos 1–3 (7 tras el titular)',()=>{const g=base();assert.strictEqual(g.turn,1);const g2=TS.newGame({seed:5});let n=0;while(!(g2.pend&&g2.pend.k==='play')&&n++<800)TS.act(g2,TS.legal(g2)[0]);assert.strictEqual(g2.hands.US.length+1,8);});
console.log('audit5: pass',pass,'fail',fail);fails.forEach(f=>console.log(' -',f));process.exit(fail?1:0);
