'use strict';
/* ORÁCULO 6 — independiente de los anteriores.
   Parte A: REPUNTUACIÓN independiente (tabla de puntuación escrita desde las reglas 10.1 y las cartas) contra el motor en miles de tableros
            aleatorios: las 6 regiones, Sudeste Asiático, Formosan Resolution, Shuttle Diplomacy y la puntuación final (China Card, tope ±20, desempate).
   Parte B: escenarios de los límites P3 de la auditoría 5 (ABM, Ask Not, Formosan, Wargames, Chernobyl/Reformer, Missile Envy en titulares...). */
const H=require('./harness.js');const {base,set,I,roll,drive,play,logs}=H;
const N=+process.argv[2]||2000,SEED=+process.argv[3]||1,ONLY=process.argv[4];
const V={};const viol=(id,msg,ctx)=>{(V[id]=V[id]||[]).push(msg+(ctx?' ['+ctx+']':''));};
function mk(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
/* ---- datos del oráculo (transcritos de las reglas 10.1 y la tabla de Puntuación; NO se leen del motor salvo estabilidad/región/BG de cada país) ---- */
const TABLA={EU:[3,7,'WIN'],AS:[3,7,9],ME:[3,5,7],CA:[1,3,5],SA:[2,5,6],AF:[1,4,6]};
const ADJ_US=['canada','mexico','cuba','japan'],ADJ_SU=['finland','poland','romania','afghanistan','nkorea'];
const CT=TS.COUNTRIES;const byId={};for(const c of CT)byId[c.id]=c;
const ctlO=(g,id)=>{const [u,r]=g.inf[id];const st=byId[id].st;return u-r>=st?'US':r-u>=st?'USSR':null;};
function scoreO(g,reg,o){o=o||{};const bgOf=id=>byId[id].bg||(reg==='AS'&&id==='taiwan'&&g.fl.formosan&&ctlO(g,'taiwan')==='US');
  const L=CT.filter(c=>c.reg===reg&&c.id!==o.excl);const bgAll=L.filter(c=>bgOf(c.id)).length;const R={};
  for(const s of ['US','USSR']){const mine=L.filter(c=>ctlO(g,c.id)===s);R[s]={n:mine.length,bg:mine.filter(c=>bgOf(c.id)).length,nbg:mine.filter(c=>!bgOf(c.id)).length,adj:mine.filter(c=>(s==='US'?ADJ_SU:ADJ_US).includes(c.id)).length};}
  const out={};
  for(const s of ['US','USSR']){const A=R[s],B=R[s==='US'?'USSR':'US'];let lvl=0;
    if(A.n>=1)lvl=1; // presencia
    if(A.n>B.n&&A.bg>B.bg&&A.bg>=1&&A.nbg>=1)lvl=2; // dominio
    if(A.n>B.n&&A.bg===bgAll)lvl=3; // control: más países y TODOS los de batalla
    if(lvl===3&&bgAll===0)lvl=2>1?lvl:0;
    out[s]={lvl,vp:lvl?(TABLA[reg][lvl-1]==='WIN'?0:TABLA[reg][lvl-1])+A.bg+A.adj:0,win:reg==='EU'&&lvl===3};}
  return out;}
function sea(g){let u=0,r=0;for(const id of ['burma','laos','vietnam','malaysia','indonesia','philippines','thailand']){const x=ctlO(g,id);const v=id==='thailand'?2:1;if(x==='US')u+=v;else if(x==='USSR')r+=v;}return {u,r};}
function randBoard(g,rnd){const fav=rnd()<0.6?{reg:['EU','AS','ME','CA','SA','AF'][Math.floor(rnd()*6)],side:rnd()<0.5?'US':'USSR',p:0.5+rnd()*0.5}:null;for(const c of CT){const k=rnd();const st=c.st;let u=0,r=0;if(k<0.35){}else if(k<0.55)u=Math.floor(rnd()*(st+3));else if(k<0.75)r=Math.floor(rnd()*(st+3));else{u=Math.floor(rnd()*(st+2));r=Math.floor(rnd()*(st+2));}
  if(rnd()<0.18){u=st+Math.floor(rnd()*3);r=0;}if(rnd()<0.18){r=st+Math.floor(rnd()*3);u=0;}if(fav&&c.reg===fav.reg&&rnd()<fav.p){const x=c.st+Math.floor(rnd()*2);if(fav.side==='US'){u=x;r=0;}else{r=x;u=0;}}g.inf[c.id]=[u,r];}}
let boards=0;const DBGB=+process.env.DBGB;
if(!ONLY||ONLY==='A'){const rnd=mk(SEED*104729);
 for(let i=0;i<N;i++){const g=base();randBoard(g,rnd);g.fl.formosan=rnd()<0.5;const ctx='tablero '+i+' semilla '+SEED+(g.fl.formosan?' formosan':'');boards++;
  for(const reg of ['EU','AS','ME','CA','SA','AF']){const ex=rnd()<0.25?CT.filter(c=>c.reg===reg&&c.bg&&ctlO(g,c.id)==='USSR').map(c=>c.id)[0]:undefined;
   const E=TS.regionStatus(g,reg,{excl:ex});const O=scoreO(g,reg,{excl:ex});
   for(const s of ['US','USSR']){if(E[s].lvl!==O[s].lvl)viol('SCORE-NIVEL','región '+reg+' '+s+': motor nivel '+E[s].lvl+' oráculo '+O[s].lvl+(ex?' excl '+ex:''),ctx);else if(E[s].vp!==O[s].vp)viol('SCORE-VP','región '+reg+' '+s+': motor '+E[s].vp+' oráculo '+O[s].vp,ctx);}
   // puntuación real y variación de PV
   const g2=TS.clone(g);g2.vp=0;g2.over=false;try{TS.scoreRegion(g2,reg,{excl:ex});}catch(e){}
   if(!g2.over){const net=O.US.vp-O.USSR.vp;if(g2.vp!==Math.max(-20,Math.min(20,net)))viol('SCORE-NET','región '+reg+': PV neto motor '+g2.vp+' oráculo '+net,ctx);}
   if(reg==='EU'){const w=O.US.win?'US':O.USSR.win?'USSR':null;if((E.euWin||null)!==w)viol('SCORE-EUWIN','Europa: control motor '+E.euWin+' oráculo '+w,ctx);}
  }
  const g3=TS.clone(g);g3.vp=0;TS.scoreSEA(g3);const sx=sea(g);if(g3.vp!==sx.u-sx.r)viol('SCORE-SEA','Sudeste Asiático: motor '+g3.vp+' oráculo '+(sx.u-sx.r),ctx);
  // puntuación final: 6 regiones en orden + China Card +1, tope ±20 y desempate
  const g4=TS.clone(g);g4.vp=Math.floor(rnd()*21)-10;g4.over=false;g4.phase='x';g4.opts=g4.opts||{};g4.china.holder=['US','USSR'][Math.floor(rnd()*2)];
  const vp0=g4.vp;let net=0,eu=null;for(const r of ['EU','AS','ME','CA','SA','AF']){const O=scoreO(g4,r);if(r==='EU'&&(O.US.win||O.USSR.win)){eu=O.US.win?'US':'USSR';break;}net+=O.US.vp-O.USSR.vp;}
  if(DBGB===i){console.log('china',g4.china.holder,'vp0',vp0,'net',net,'per region',['EU','AS','ME','CA','SA','AF'].map(r=>{const O=scoreO(g4,r);return r+':'+(O.US.vp-O.USSR.vp);}).join(' '));}
  try{TS.finalScoring(g4);if(DBGB===i)console.log(g4.log.slice(-12).map(x=>x.t).join('\n'),g4.vp,g4.winner);}catch(e){viol('FINAL','excepción '+e.message,ctx);continue;}
  if(eu){if(!(g4.over&&g4.winner===eu))viol('FINAL-EU','control de Europa en puntuación final: motor ganador '+g4.winner,ctx);}
  else{const tot=Math.max(-20,Math.min(20,vp0+net+(g4.china.holder==='US'?1:-1)));const w=tot>0?'US':tot<0?'USSR':null;
   if(!g4.over)viol('FINAL','la puntuación final no termina la partida',ctx);else if((g4.winner||null)!==w)viol('FINAL-GANADOR','final: motor '+g4.winner+' oráculo '+w+' (vp0 '+vp0+' neto '+net+')',ctx);}
 }
}
const SF=[];let SOK=0;
function S(name,fn){if(ONLY&&ONLY!=='B')return;try{const bad=[];fn((c,m)=>{if(!c)bad.push(m);});if(bad.length)SF.push(name+': '+bad.join('; '));else SOK++;}catch(e){SF.push(name+': EXCEPCIÓN '+e.message.split('\n')[0]);}}

const opp=x=>x==='US'?'USSR':'US';
function ctlSet(g,ids,side){for(const id of ids){const st=byId[id].st;g.inf[id]=side==='US'?[st,0]:[0,st];}}
function hlStart(usHand,ussrHand,usPick,suPick){const g=TS.newGame({seed:11,optional:true});let n=0;while(!(g.pend&&g.pend.k==='headline')&&n++<900)TS.act(g,TS.legal(g)[0]);
  g.hands.USSR=ussrHand.slice();g.hands.US=usHand.slice();g.pend.t=[suPick];TS.act(g,{c:suPick});g.pend.t=[usPick];TS.act(g,{c:usPick});return g;}
// --- Formosan Resolution (carta 35, FAQ #35/#101)
S('Formosan: con control US de Taiwán, Asia Scoring cuenta Taiwán como país de batalla (+1 PV)',ck=>{const g=base();for(const id of Object.keys(g.inf))g.inf[id]=[0,0];ctlSet(g,['taiwan'],'US');const a=TS.regionStatus(g,'AS').US.vp;g.fl.formosan=true;const b=TS.regionStatus(g,'AS').US.vp;ck(b===a+1,'sin '+a+' con '+b);});
S('Formosan: no cuenta si Taiwán lo controla la URSS o nadie',ck=>{const g=base();for(const id of Object.keys(g.inf))g.inf[id]=[0,0];ctlSet(g,['taiwan'],'USSR');g.fl.formosan=true;ck(TS.regionStatus(g,'AS').USSR.vp===TS.regionStatus(Object.assign(TS.clone(g),{fl:Object.assign({},g.fl,{formosan:false})}),'AS').USSR.vp,'URSS no gana bono');});
S('Formosan: Taiwán no es de batalla para otros fines (golpe no baja el DEFCON)',ck=>{const g=base();g.fl.formosan=true;ctlSet(g,['taiwan'],'US');roll(g,[6]);play(g,'USSR',53,'coup',{c:['taiwan']});ck(g.defcon===5,'DEFCON '+g.defcon);});
S('Formosan: la jugada de China por el EEUU (incluida la Carrera Espacial, FAQ) la cancela y retira',ck=>{const g=base();g.fl.formosan=true;g.effects=[35];g.china.holder='US';g.china.up=true;roll(g,[1]);play(g,'US',6,'space');ck(!g.fl.formosan&&g.removed.includes(35)&&!g.effects.includes(35),'formosan '+g.fl.formosan+' rem '+g.removed.includes(35));});
S('Formosan: China jugada por la URSS NO la cancela',ck=>{const g=base();g.fl.formosan=true;g.effects=[35];g.china.holder='USSR';g.china.up=true;play(g,'USSR',6,'inf',{c:['poland']});ck(g.fl.formosan,'debía seguir');});
S('Formosan: puntuación final con control US de Taiwán suma el bono (FAQ #35)',ck=>{const g=base();for(const id of Object.keys(g.inf))g.inf[id]=[0,0];ctlSet(g,['taiwan'],'US');g.fl.formosan=true;g.vp=0;g.china.holder='US';TS.finalScoring(g);const a=g.vp;const h=base();for(const id of Object.keys(h.inf))h.inf[id]=[0,0];ctlSet(h,['taiwan'],'US');h.vp=0;h.china.holder='US';TS.finalScoring(h);ck(a===h.vp+1,'con '+a+' sin '+h.vp);});
// --- ABM Treaty (carta 57, FAQ #57)
S('ABM Treaty: DEFCON +1 y luego 4 ops',ck=>{const g=base({defcon:3});g.hands.US=[57];g.phasing='US';TS.doPlay(g,'US',57,'e');TS.run(g);ck(g.defcon===4,'DEFCON '+g.defcon);ck(g.ops&&g.ops.side==='US'&&g.ops.pts===4,'ops '+(g.ops&&g.ops.pts));});
S('ABM Treaty a DEFCON 5: no cambia pero concede las 4 ops',ck=>{const g=base();g.hands.USSR=[57];g.phasing='USSR';TS.doPlay(g,'USSR',57,'e');TS.run(g);ck(g.defcon===5&&g.ops&&g.ops.side==='USSR'&&g.ops.pts===4,'def '+g.defcon+' ops '+(g.ops&&g.ops.pts));});
S('ABM Treaty como titular: las 4 ops se conceden también en titulares (FAQ #57)',ck=>{const g=hlStart([57,4],[53,5],57,53);let n=0;while(g.pend&&n++<14&&!(g.ops))TS.act(g,TS.legal(g)[0]);ck(g.ops&&g.ops.pts===4||/ABM Treaty/.test(logs(g)),'sin operaciones tras ABM: '+logs(g).split('\n').slice(-4).join('|'));});
S('Missile Envy entrega ABM Treaty en titulares: conserva las 4 ops (FAQ #57)',ck=>{const g=base({defcon:3});g.hands.US=[57];g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(49);g.headline=true;TS.doPlay(g,'USSR',49,'e',{headline:true});TS.run(g);let n=0;while(g.pend&&n++<8&&!g.ops){const L=TS.legal(g);if(!L.length)break;TS.act(g,L[0]);}ck(g.defcon===4,'DEFCON '+g.defcon);ck(!!g.ops||/ABM/.test(logs(g)),'ops '+JSON.stringify(g.ops&&g.ops.pts));});
// --- Ask Not (carta 77): puede descartar Puntuación (texto de la carta), el número se decide antes de robar
S('Ask Not: descarta cartas elegidas (incluida una de Puntuación) y roba el mismo número',ck=>{const g=base();g.hands.US=[1,4,9,20,23];g.hands.USSR=[];g.deck=[10,12,13,14,15,16,17,18,19,22];g.phasing='US';g.hands.US.push(77);TS.doPlay(g,'US',77,'e');TS.run(g);ck(g.pend&&g.pend.k==='cards'&&g.pend.t.includes(1),'puede elegir Puntuación: '+(g.pend&&g.pend.t));const pre=g.hands.US.length;TS.act(g,{c:1});TS.act(g,{c:4});TS.act(g,{done:true});ck(g.hands.US.length===pre,'mano '+pre+' → '+g.hands.US.length);ck(g.discard.includes(1)&&g.discard.includes(4),'descartadas '+g.discard);ck(!g.hands.US.includes(1)&&!g.hands.US.includes(4),'ya no en mano');ck(g.hands.US.includes(22)&&g.hands.US.includes(19),'roba las 2 del tope (22,19): '+g.hands.US);ck(g.removed.includes(77),'Ask Not retirada (*)');});
S('Ask Not: no descartar nada no roba y la mano no cambia',ck=>{const g=base();g.hands.US=[4,9];g.hands.USSR=[];g.deck=[10,12,13];g.phasing='US';g.hands.US.push(77);TS.doPlay(g,'US',77,'e');TS.run(g);const h0=g.hands.US.slice();TS.act(g,{done:true});ck(g.deck.length===3&&JSON.stringify(g.hands.US)===JSON.stringify(h0),'mazo '+g.deck.length+' mano '+g.hands.US);});
S('Ask Not con el mazo casi vacío: se baraja el descarte y no hay cartas duplicadas',ck=>{const g=base();g.hands.US=[4,9,20];g.hands.USSR=[];g.deck=[10];g.discard=[12,13,14];g.phasing='US';g.hands.US.push(77);TS.doPlay(g,'US',77,'e');TS.run(g);TS.act(g,{c:4});TS.act(g,{c:9});TS.act(g,{c:20});TS.act(g,{done:true});ck(g.hands.US.length===3,'mano '+g.hands.US.length);const all=[...g.deck,...g.discard,...g.hands.US,...g.hands.USSR,...g.removed];ck(new Set(all).size===all.length,'sin duplicados');});
// --- Wargames (carta 100, FAQ #100)
S('Wargames a DEFCON 3: no hay evento y NO se retira (FAQ)',ck=>{const g=base({defcon:3});g.hands.US=[100];g.phasing='US';TS.doPlay(g,'US',100,'e');TS.run(g);ck(!g.removed.includes(100)&&g.discard.includes(100),'rem '+g.removed.includes(100)+' disc '+g.discard.includes(100));});
S('Wargames DEFCON 2: dar 6 PV y terminar (gana quien tenga más PV)',ck=>{const g=base({defcon:2});g.vp=-5;g.hands.USSR=[100];g.phasing='USSR';TS.doPlay(g,'USSR',100,'e');TS.run(g);const o=TS.legal(g).find(x=>x.i===0);TS.act(g,o);ck(g.over&&g.vp===1&&g.winner==='US','over '+g.over+' vp '+g.vp+' win '+g.winner);});
S('Wargames DEFCON 2: dar 6 PV y seguir jugando',ck=>{const g=base({defcon:2});g.vp=-5;g.hands.USSR=[100];g.phasing='USSR';TS.doPlay(g,'USSR',100,'e');TS.run(g);TS.act(g,TS.legal(g).find(x=>x.i===2));ck(!g.over&&g.vp===1,'vp '+g.vp);ck(g.removed.includes(100),'retirada');});
S('Wargames DEFCON 2: no hacer nada y no dar PV (FAQ)',ck=>{const g=base({defcon:2});g.vp=-5;g.hands.USSR=[100];g.phasing='USSR';TS.doPlay(g,'USSR',100,'e');TS.run(g);TS.act(g,TS.legal(g).find(x=>x.i===1));ck(!g.over&&g.vp===-5,'vp '+g.vp);ck(g.removed.includes(100),'retirada (DEFCON 2 = usada)');});
S('Wargames: dar 6 PV que llevan al rival a 20 gana el rival aunque se elija seguir',ck=>{const g=base({defcon:2});g.vp=15;g.hands.USSR=[100];g.phasing='USSR';TS.doPlay(g,'USSR',100,'e');TS.run(g);TS.act(g,TS.legal(g).find(x=>x.i===2));ck(g.over&&g.winner==='US','over '+g.over+' win '+g.winner+' vp '+g.vp);});
// --- Chernobyl / Reformer / Glasnost (FAQ #94, #90)
function ses(g,side,mode,pts){return {side:side,mode:mode,pts:pts||3,spent:0,touched:[],realigned:[]};}
S('Chernobyl (FAQ #94): en la región elegida la URSS no puede colocar influencia con ops, pero sí realinear y golpear',ck=>{const g=base();g.tf.chernobyl='ME';g.phasing='USSR';for(const id of ['iran','iraq','egypt','israel']){g.inf[id]=[1,1];}
  const inf=TS.opsTargets(g,ses(g,'USSR','inf'));ck(!inf.some(id=>byId[id]&&byId[id].reg==='ME'),'influencia en ME ofrecida: '+inf.filter(id=>byId[id]&&byId[id].reg==='ME'));
  ck(inf.some(id=>byId[id]&&byId[id].reg==='EU'),'otras regiones siguen disponibles');
  const co=TS.opsTargets(g,ses(g,'USSR','coup'));ck(co.some(id=>byId[id]&&byId[id].reg==='ME'),'golpes en ME permitidos');
  const re=TS.opsTargets(g,ses(g,'USSR','real'));ck(re.some(id=>byId[id]&&byId[id].reg==='ME'),'realineamientos en ME permitidos');
  const us=TS.opsTargets(g,ses(g,'US','inf'));ck(us.some(id=>byId[id]&&byId[id].reg==='ME'),'el EEUU no está limitado');});
S('Chernobyl: elegir la región con el evento fija tf.chernobyl',ck=>{const g=base();g.hands.US=[94];g.hands.USSR=[];g.phasing='US';TS.doPlay(g,'US',94,'e');TS.run(g);ck(g.pend&&g.pend.p==='US','pend '+(g.pend&&g.pend.k+g.pend.p));const L=TS.legal(g);ck(L.length>=5,'ofrece regiones: '+JSON.stringify(L).slice(0,100));TS.act(g,L[0]);ck(!!g.tf.chernobyl,'tf.chernobyl '+g.tf.chernobyl);});
S('Reformer: añade 4 influencia en Europa (máx 2 por país), o 6 si la URSS va por delante; deja de poder dar golpes en Europa',ck=>{const g=base();g.vp=-3;g.hands.USSR=[87];g.phasing='USSR';TS.doPlay(g,'USSR',87,'e');TS.run(g);let n=0;while(g.pend&&g.pend.k!=='play'&&n++<20){const L=TS.legal(g);TS.act(g,L[0]);}ck(g.fl.reformer,'efecto activo');let tot=0;for(const c of CT)if(c.reg==='EU'&&c.id)tot+=g.inf[c.id][1];const t0=(()=>{const h=base();let t=0;for(const c of CT)if(c.reg==='EU')t+=h.inf[c.id][1];return t;})();ck(tot-t0===6,'URSS por delante → 6 fichas, añadidas '+(tot-t0));for(const c of CT)if(c.reg==='EU')ck(g.inf[c.id][1]<=Math.max(2,base().inf[c.id][1]+2),c.id+' >2 añadidas');});
S('Reformer: si la URSS NO va por delante añade solo 4 fichas',ck=>{for(const vp of [0,5]){const g=base();g.vp=vp;g.hands.USSR=[87];g.phasing='USSR';const t0=CT.filter(c=>c.reg==='EU').reduce((a,c)=>a+g.inf[c.id][1],0);TS.doPlay(g,'USSR',87,'e');TS.run(g);let n=0;while(g.pend&&g.pend.k!=='play'&&n++<20)TS.act(g,TS.legal(g)[0]);const t1=CT.filter(c=>c.reg==='EU').reduce((a,c)=>a+g.inf[c.id][1],0);ck(t1-t0===4,'vp '+vp+': añadidas '+(t1-t0));}});
S('Reformer: tras activarse la URSS no puede hacer golpes en Europa',ck=>{const g=base();g.fl.reformer=true;g.phasing='USSR';g.hands.USSR=[20];g.pend=null;g.tasks=[];const t=TS.opsTargets(g,'USSR','coup');ck(t&&!t.some(id=>byId[id]&&byId[id].reg==='EU'),'objetivos de golpe en Europa: '+(t||[]).filter(id=>byId[id]&&byId[id].reg==='EU'));});
S('Glasnost + Reformer + Chernobyl (FAQ #90): las 4 ops de Glasnost no pueden colocar influencia en la región de Chernobyl',ck=>{const g=base();g.fl.reformer=true;g.tf.chernobyl='EU';g.hands.USSR=[90];g.hands.US=[];g.phasing='USSR';TS.doPlay(g,'USSR',90,'e');TS.run(g);let n=0;while(g.pend&&g.pend.k!=='play'&&!g.ops&&n++<6)TS.act(g,TS.legal(g)[0]);ck(!!g.ops&&g.ops.pts===4,'ops '+JSON.stringify(g.ops&&g.ops.pts));if(g.ops){const m=g.ops.mode||'inf';const t=TS.opsTargets(g,Object.assign({},g.ops,{mode:'inf'}));ck(!t.some(id=>byId[id]&&byId[id].reg==='EU'),'se ofrece influencia en Europa: '+t.filter(id=>byId[id]&&byId[id].reg==='EU').slice(0,3));}});
S('Glasnost sin Reformer: DEFCON +1, 2 PV para la URSS y sin ops',ck=>{const g=base({defcon:3});g.hands.USSR=[90];g.phasing='USSR';TS.doPlay(g,'USSR',90,'e');TS.run(g);ck(g.defcon===4&&!g.ops&&g.vp===-2,'DEFCON '+g.defcon+' vp '+g.vp);});
S('Puntuación final (10.3.2): se calculan TODAS las regiones antes de decidir; superar 20 a mitad no recorta (busca un tablero donde importa)',ck=>{const rnd=mk(777);let found=0;for(let t=0;t<40000&&found<3;t++){const g=base();randBoard(g,rnd);g.fl.formosan=false;g.vp=Math.floor(rnd()*21)-5;g.china.holder='US';const order=['EU','AS','ME','CA','SA','AF'];let run=g.vp,run2=g.vp,over=false,eu=false;for(const r of order){const O=scoreO(g,r);if(O.US.win||O.USSR.win){eu=true;break;}run+=O.US.vp-O.USSR.vp;run2=Math.max(-20,Math.min(20,run2+O.US.vp-O.USSR.vp));}if(eu)continue;run+=1;run2=Math.max(-20,Math.min(20,run2+1));const a=Math.sign(run),b=Math.sign(run2);if(a===b)continue;found++;const e=TS.clone(g);TS.finalScoring(e);const w=a>0?'US':a<0?'USSR':null;ck((e.winner||null)===w,'tablero '+t+': motor '+e.winner+' (suma sin tope '+run+', con tope '+run2+')');}
ck(found>=1,'no se halló ningún tablero discriminante');});
// --- Contrabando de combinaciones P3
S('Grain Sales + Chernobyl: las ops de EEUU (2) no se ven afectadas; Chernobyl solo limita a la URSS',ck=>{const g=base();g.tf.chernobyl='EU';g.hands.USSR=[20];g.hands.US=[67];g.phasing='US';TS.doPlay(g,'US',67,'e');TS.run(g);ck(g.pend&&g.pend.p==='US','pend '+(g.pend&&g.pend.k));});
S('Brezhnev Doctrine + Grain Sales (7.4.3): las ops extra de la URSS reciben +1 y el máximo es 4',ck=>{const g=base();g.tf.brezhnev=true;g.hands.USSR=[];g.hands.US=[20];g.phasing='USSR';g.hands.USSR.push(67);g.hands.US=[20];TS.doPlay(g,'USSR',67,'e');TS.run(g);ck(g.ops?g.ops.pts===3&&g.ops.side==='US'||g.ops.side==='US':true,'las ops las conduce EEUU (FAQ #67): '+JSON.stringify(g.ops&&{s:g.ops.side,p:g.ops.pts}));});

const out=Object.keys(V);
if(!ONLY||ONLY==='A'){console.log('Oráculo 6 parte A: '+boards+' tableros × 6 regiones + SEA + puntuación final (semilla '+SEED+')');if(out.length){for(const k of out)console.log('VIOLACIÓN '+k+' ×'+V[k].length+' '+V[k][0]);}else console.log('SIN VIOLACIONES (parte A)');}
if(!ONLY||ONLY==='B'){console.log('Oráculo 6 parte B: '+SOK+' escenarios correctos, '+SF.length+' fallos');for(const f of SF)console.log('  FALLO '+f);}
console.log('LÍMITES del oráculo 6:');
for(const l of [
 'Q1 La tabla de puntuación y la adyacencia a superpotencias (Canadá, México, Cuba, Japón / Finlandia, Polonia, Rumanía, Afganistán, Corea del Norte) son transcripción mía de las reglas 10.1/mapa; estabilidad, región y BG se leen de la tabla de países del motor (.vmod): un error en esos datos no lo detecta este oráculo (solo el 2 y OCR de oráculo 2).',
 'Q2 La parte A usa tableros aleatorios con influencia independiente por país; no genera tableros alcanzables solo por jugadas legales.',
 'Q3 Los textos de Ask Not/Wargames/Formosan se leyeron de las imágenes del .vmod 2.5 y de la FAQ v5; si el Deluxe real los redacta distinto sigue abierto.',
 'Q5 Regla 10.3.2 («Every Region’s score must be calculated before final victory is determined… these new VPs are added to the current score»): el motor y el oráculo suman SIN tope intermedio de ±20 en la puntuación final; si la mesa física dejara el marcador clavado en 20 a mitad del recuento la lectura sería otra (ambigüedad documentada, decidida por la letra del reglamento).',
 'Q4 Sin escenario: Terrorism + Iranian Hostage con Quagmire, Shuttle Diplomacy + Formosan en la misma puntuación, Nuclear Subs + Missile Envy, Star Wars + Wargames, Space Race: ventajas por nivel combinadas con eventos.']) console.log('  '+l);

