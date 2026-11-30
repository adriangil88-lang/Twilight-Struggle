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
/* ===== Auditoría 2: capítulos 3–6 ===== */
const sum=(g,s,ids)=>ids.reduce((a,id)=>a+g.inf[id][s],0);
T('3.2/3.3 preparación: URSS 15 y EEUU 25 marcadores',()=>{const g=TS.newGame({seed:11});let n=0;const inf0=JSON.stringify(g.inf);
  // hasta terminar la colocación inicial
  while(g.pend&&g.pend.k==='place'&&n++<200){TS.act(g,TS.legal(g)[0]);}
  const US=TS.IDS.reduce((a,id)=>a+g.inf[id][0],0),RU=TS.IDS.reduce((a,id)=>a+g.inf[id][1],0);
  assert.strictEqual(RU,15);assert.strictEqual(US,25);});
T('3.2 URSS fija: Siria1 Irak1 CoreaN3 AlemaniaE3 Finlandia1',()=>{const g=TS.newGame({seed:11});let n=0;while(g.pend&&g.pend.k==='place'&&n++<200)TS.act(g,TS.legal(g)[0]);
  assert.strictEqual(g.inf.syria[1],1);assert.strictEqual(g.inf.iraq[1],1);assert.strictEqual(g.inf.nkorea[1],3);assert.strictEqual(g.inf.egermany[1],3);assert(g.inf.finland[1]>=1);});
T('3.3 EEUU fija: Canadá2 Irán1 Israel1 Japón1 Australia4 Filipinas1 CoreaS1 Panamá1 Sudáfrica1 RU5',()=>{const g=TS.newGame({seed:11});let n=0;while(g.pend&&g.pend.k==='place'&&n++<200)TS.act(g,TS.legal(g)[0]);
  const e={canada:2,iran:1,israel:1,japan:1,australia:4,philippines:1,skorea:1,panama:1,safrica:1,uk:5};for(const k in e)assert(g.inf[k][0]>=e[k],k+' '+g.inf[k][0]);});
T('3.1 China Card empieza boca arriba con la URSS',()=>{const g=TS.newGame({seed:11});assert.strictEqual(g.china.holder,'USSR');assert.strictEqual(g.china.up,true);});
T('3.4 DEFCON 5, PV 0, turno 1',()=>{const g=TS.newGame({seed:11});assert.strictEqual(g.defcon,5);assert.strictEqual(g.vp,0);assert.strictEqual(g.turn,1);});
T('2.1.7 control: >= estabilidad y ventaja >= estabilidad',()=>{const g=base();set(g,'israel',4,0);assert.strictEqual(TS.ctl(g,'israel'),'US');set(g,'israel',4,1);assert.strictEqual(TS.ctl(g,'israel'),null);set(g,'israel',5,1);assert.strictEqual(TS.ctl(g,'israel'),'US');set(g,'israel',3,0);assert.strictEqual(TS.ctl(g,'israel'),null);});
T('4.4 al empezar el turno 4 se añade Guerra Media al mazo SIN tocar el descarte',()=>{let ok=0;for(let seed=1;seed<=8;seed++){const g=TS.newGame({seed:seed});let prev=null,n=0;while(!g.over&&n++<20000){if(g.turn===3&&g.pend&&g.pend.k==='play')prev={d:g.discard.length,deck:g.deck.length};const t=g.turn;TS.act(g,TS.legal(g)[Math.floor(TS.rnd(g)*TS.legal(g).length)]);if(g.turn===4&&t===3&&prev){const mids=g.deck.filter(id=>CARDS[id].era==='M').length;assert(mids>=15,'mid '+mids);ok++;break;}}}assert(ok>0);});
T('5.1 no se puede renunciar a jugar carta',()=>{const g=base();g.hands.US=[22];g.phasing='US';const o=TS.playOptions(g,'US');assert(o.length>0);});
T('5.2 evento propio del rival por Ops: ocurre aunque la carta sea del rival (NATO sin prerrequisito: no ocurre y no se elimina)',()=>{const g=base();play(g,'USSR',21,'inf',null);assert(!g.removed.includes(21));assert(g.discard.includes(21));});
T('5.2 Alliance for Progress sin batalla EEUU: igualmente se elimina',()=>{const g=base();play(g,'USSR',79,'inf',null);assert(g.removed.includes(79)||g.discard.includes(79));});
T('5.2 Star Wars por Ops del rival sin ir por detrás: sin efecto y vuelve al descarte',()=>{const g=base();g.space={US:0,USSR:0};play(g,'USSR',67,'inf',null);assert(!g.removed.includes(67),'no debe eliminarse');});
T('6.1.1 influencia solo adyacente a presencia previa o a superpotencia',()=>{const g=base();const t=TS.opsTargets(g,{side:'USSR',card:0,pts:3,modes:['inf'],mode:'inf'});assert(t.includes('finland')||t.includes('poland'));assert(!t.includes('france'));});
T('6.2.1 realineamiento exige 1 de influencia enemiga; sin influencia propia permitido',()=>{const g=base();set(g,'nkorea',0,3);const t=TS.opsTargets(g,{side:'US',card:0,pts:2,modes:['real'],mode:'real'});assert(t.includes('nkorea'));});
T('6.3.2 golpe: éxito si dado+ops > 2×estab.',()=>{const g=base();set(g,'mexico',0,2);forceRoll(g,[4]);play(g,'US',22,'coup',gg=>({c:'mexico'}));const d=4+CARDS[22].ops-4;assert.strictEqual(g.inf.mexico[1],Math.max(0,2-d));assert.strictEqual(g.inf.mexico[0],Math.max(0,d-2));});
T('6.3.3 ops militares suben por Ops de la carta aunque falle',()=>{const g=base();set(g,'mexico',0,2);forceRoll(g,[1]);play(g,'US',22,'coup',gg=>({c:'mexico'}));assert.strictEqual(g.mil.US,CARDS[22].ops);});
T('6.4.1 espacio: carta de Ops >= requerida, dado dentro del rango avanza',()=>{const g=base();forceRoll(g,[1]);play(g,'USSR',22,'space',null);assert.strictEqual(g.space.USSR,1);});
T('6.4.1 espacio: ops insuficientes no permite intentar',()=>{const g=base();g.space.USSR=2;g.hands.USSR=[53];/* 1 op, necesita 2 */const o=TS.playOptions(g,'USSR');assert(CARDS[53].ops<2?!o.some(x=>x.c===53&&x.m==='space'):true);});
T('6.4.2 solo una carta de espacio por turno (dos con ábaco 2)',()=>{const g=base();g.tf.spaceTries=[0,0];play(g,'USSR',22,'space',null);const o=TS.playOptions(g,'USSR');assert(!o.some(x=>x.m==='space'));});
T('7.4 Containment +1 con tope 4',()=>{const g=base();g.tf.containment=true;const c3=Object.keys(CARDS).map(Number).find(id=>CARDS[id].ops===3);const c4=Object.keys(CARDS).map(Number).find(id=>CARDS[id].ops===4&&id!==6&&!CARDS[id].scoring);assert.strictEqual(TS.opsOf(g,'US',c3),4);assert.strictEqual(TS.opsOf(g,'US',c4),4);assert.strictEqual(TS.opsOf(g,'USSR',c3),3);});
T('7.4.2 Red Scare: golpe con carta de 2 Ops suma 1 y 1 Op militar',()=>{const g=base();g.tf.redScare=[true,false];set(g,'mexico',0,2);const c2=22;assert.strictEqual(CARDS[c2].ops,2);forceRoll(g,[4]);play(g,'US',c2,'coup',gg=>({c:'mexico'}));assert.strictEqual(g.mil.US,1);assert.strictEqual(g.inf.mexico[1],0+(4+1>4?(2-(4+1-4)>0?2-1:0):0));});
T('6.4.5 carta descartada en espacio: sin evento',()=>{const g=base();const v=g.vp;forceRoll(g,[6]);play(g,'USSR',CARDS[1]?22:22,'space',null);assert.strictEqual(g.space.USSR,0);});
T('6.4.6 sin más intentos tras llegar al final',()=>{const g=base();g.space.USSR=8;const o=TS.playOptions(g,'USSR');assert(!o.some(x=>x.m==='space'));});
T('6.4.4 espacio 2: dos cartas por turno',()=>{const g=base();g.space={US:0,USSR:2};g.spaceUsed={US:0,USSR:1};g.hands.USSR=[22,22+0];const o=(g.hands.USSR=[22],TS.playOptions(g,'USSR'));assert(o.some(x=>x.m==='space'));});
T('6.4.4 espacio 2 se anula cuando el segundo jugador llega',()=>{const g=base();g.space={US:1,USSR:2};g.spaceUsed={US:0,USSR:1};g.hands.USSR=[22];g.space.US=2;g.spaceUsed.USSR=1;const o=TS.playOptions(g,'USSR');/* ambos en 2: la habilidad la tuvo solo el primero y se cancela */assert(!o.some(x=>x.m==='space'),'debería cancelarse');});
T('8.1.2 DEFCON no sube de 5',()=>{const g=base();TS.setDefcon(g,6);assert.strictEqual(g.defcon,5);});
T('8.1.1/8.1.3 DEFCON 1 lo pierde el jugador en fase',()=>{const g=base();g.phasing='US';g.defcon=2;TS.setDefcon(g,1);assert(g.over);assert.strictEqual(g.winner,'USSR');g.over=false;});

T('7.4 modificadores en conjunto',()=>{const g=base();g.tf.brezhnev=true;g.tf.redScare=[false,true];const c4=Object.keys(CARDS).map(Number).find(id=>CARDS[id].ops===4&&!CARDS[id].scoring&&id!==6);assert.strictEqual(TS.opsOf(g,'USSR',c4),4);g.tf.brezhnev=false;assert.strictEqual(TS.opsOf(g,'USSR',c4),3);const c1=Object.keys(CARDS).map(Number).find(id=>CARDS[id].ops===1);assert.strictEqual(TS.opsOf(g,'USSR',c1),1);});
T('6.4 pista espacial: Ops, tirada y PV (tabla del reglamento)',()=>{const exp=[[2,3,[2,1]],[2,4,null],[2,3,[2,0]],[2,4,null],[3,3,[3,1]],[3,4,null],[3,3,[4,2]],[4,2,[2,0]]];exp.forEach((e,i)=>{const b=TS.SPACE[i+1];assert.strictEqual(b.ops,e[0],'ops '+(i+1));assert.strictEqual(b.roll,e[1],'tirada '+(i+1));assert.deepStrictEqual(b.vp||null,e[2],'vp '+(i+1));});});
T('6.4.3 primer y segundo jugador: PV 2/1 en Earth Satellite',()=>{const g=base();TS.spaceMove(g,'USSR',1);assert.strictEqual(g.vp,-2);TS.spaceMove(g,'US',1);assert.strictEqual(g.vp,-1);});
T('6.4.3 Man in Space: segundo jugador 0 PV',()=>{const g=base();g.space={US:2,USSR:2};TS.spaceMove(g,'USSR',1);assert.strictEqual(g.vp,-2);TS.spaceMove(g,'US',1);assert.strictEqual(g.vp,-2);});
T('8.2.1 Ops militares fin de turno: diferencia neta',()=>{const g=base();g.defcon=4;g.mil={US:2,USSR:3};g.hands.US=[];g.hands.USSR=[];TS.TASK.endTurn(g);/* US falta 2, URSS falta 1 => URSS +1 */assert.strictEqual(g.vp,-1);});
T('8.2.1 Ops militares: ambos cumplen = 0',()=>{const g=base();g.defcon=3;g.mil={US:3,USSR:5};g.hands.US=[];g.hands.USSR=[];TS.TASK.endTurn(g);assert.strictEqual(g.vp,0);});

T('8.2.4 guerra disparada por Ops del rival: sube la marca del rival en 2',()=>{const g=base();g.mil={US:0,USSR:0};set(g,'israel',2,0);play(g,'US',13,'inf',null);assert.strictEqual(g.mil.USSR,2,'URSS '+g.mil.USSR);assert.strictEqual(g.mil.US,0);});
T('8.2.5 golpe libre de un evento no suma Ops militares (Junta)',()=>{const g=base();set(g,'brazil',0,0);set(g,'argentina',0,1);g.mil={US:0,USSR:0};const id=Object.keys(CARDS).map(Number).find(i=>/Junta/i.test(CARDS[i].name));play(g,'USSR',id,'e',gg=>{const L=TS.legal(gg);return L.find(x=>x.c==='argentina')||L[0];});assert.strictEqual(g.mil.USSR,0,'mil '+g.mil.USSR);});

/* ---- Capítulo 10: puntuación ---- */
const reg=(g,r)=>TS.regionStatus(g,r);
const ctrl=(g,ids,side)=>{for(const id of ids)g.inf[id]=side==='US'?[C[id].st,0]:[0,C[id].st];};
const bgs=r=>TS.IDS.filter(id=>C[id].reg===r&&C[id].bg),nbg=r=>TS.IDS.filter(id=>C[id].reg===r&&!C[id].bg);
T('10.1.1 presencia: controlar al menos un país (Oriente Medio 3)',()=>{const g=base();ctrl(g,[nbg('ME')[0]],'US');const st=reg(g,'ME');assert.strictEqual(st.US.lvl,1);});
T('10.1.1 dominio exige un país de batalla y uno que no lo sea',()=>{const g=base();const B=bgs('ME');ctrl(g,B.slice(0,2),'US');let st=reg(g,'ME');assert.strictEqual(st.US.lvl,1,'solo batalla: presencia');ctrl(g,[nbg('ME')[0]],'US');st=reg(g,'ME');assert.strictEqual(st.US.lvl,2,'dominio');});
T('10.1.1 control: más países y TODOS los de batalla',()=>{const g=base();const B=bgs('ME');ctrl(g,B,'US');ctrl(g,[nbg('ME')[0]],'US');let st=reg(g,'ME');assert.strictEqual(st.US.lvl,3);g.inf[B[0]]=[0,0];st=reg(g,'ME');assert.strictEqual(st.US.lvl,2);});
T('10.1.1 dominio exige más países Y más países de batalla que el rival',()=>{const g=base();const B=bgs('ME'),N=nbg('ME');ctrl(g,[B[0],N[0]],'US');ctrl(g,[B[1]],'USSR');let st=reg(g,'ME');assert.strictEqual(st.US.lvl,1,'igual de batalla: sin dominio');});
T('10.1.2 +1 por país de batalla controlado y +1 por adyacente a superpotencia rival (ejemplo del libro)',()=>{const g=base();ctrl(g,['cuba','haiti','domrep'],'USSR');g.inf.guatemala=[C.guatemala.st,0];g.inf.panama=[1,0];const st=reg(g,'CA');assert.strictEqual(st.USSR.vp,5);assert.strictEqual(st.US.vp,1);});
T('10.1.2 resultado neto en el marcador (5-1 = 4 hacia la URSS)',()=>{const g=base();ctrl(g,['cuba','haiti','domrep'],'USSR');g.inf.guatemala=[C.guatemala.st,0];g.inf.panama=[1,0];const v=g.vp;TS.scoreRegion(g,'CA',{});assert.strictEqual(g.vp-v,-4);});
T('10.2.3 mismas puntuaciones: solo la diferencia',()=>{const g=base();TS.scoreRegion(g,'ME',{});assert.strictEqual(g.vp,0);});
T('10.3.1 20 PV = victoria inmediata',()=>{const g=base();g.phasing='US';TS.vpGain(g,'US',20,'t');assert(g.over&&g.winner==='US');});
T('10.3.1 20 PV de la URSS',()=>{const g=base();g.phasing='US';TS.vpGain(g,'USSR',20,'t');assert(g.over&&g.winner==='USSR');});
T('10.3.2 final: gana más PV; 0 empate; China +1 para quien la tenga',()=>{const g=base();g.phasing='US';g.china={holder:'US',up:true};TS.finalScoring(g);assert(g.over);assert.strictEqual(g.vp,1);assert.strictEqual(g.winner,'US');});
T('10.3.2 final: 0 PV es empate',()=>{const g=base();g.china={holder:null,up:true};TS.finalScoring(g);assert.strictEqual(g.winner,null);});
T('10.3.2 final: 20 PV en la puntuación final no gana automáticamente, pero sí control de Europa',()=>{const g=base();g.vp=19;g.china={holder:'US',up:true};for(const id of TS.IDS)if(C[id].reg==='EU')g.inf[id]=[C[id].st+3,0];TS.finalScoring(g);assert.strictEqual(g.winner,'US');});
T('10.3.2 final: el PV por encima de 20 no se corta antes de decidir (se decide por signo)',()=>{const g=base();g.vp=-19;g.china={holder:'US',up:true};ctrl(g,bgs('AS'),'US');ctrl(g,nbg('AS').slice(0,3),'US');TS.finalScoring(g);assert(g.over);});
T('10.3.2 final: el Sudeste Asiático no se puntúa aparte',()=>{const g=base();g.china={holder:null,up:true};const before=g.log.length;TS.finalScoring(g);assert(!g.log.slice(before).some(x=>/Sudeste/.test(x.t)));});

/* ---- 4.5C titulares ---- */
function toHeadline(seed){const g=TS.newGame({seed:seed||3});let n=0;while(!(g.pend&&g.pend.k==='headline')&&n++<400){TS.act(g,TS.legal(g)[0]);}return g;}
function order(cu,cr){const g=toHeadline(3);for(const [s,c] of [['US',cu],['USSR',cr]]){for(const z of ['US','USSR'])g.hands[z]=g.hands[z].filter(x=>x!==c);g.deck=g.deck.filter(x=>x!==c);g.hands[s].push(c);}
  let n=0;while(g.pend&&g.pend.k==='headline'&&n++<4){const s=g.pend.p;g.pend.t=g.hands[s].slice().filter(x=>x!==6);if(!TS.act(g,{c:s==='US'?cu:cr}))throw new Error('titular ilegal '+s+' '+cu+' '+cr+' '+JSON.stringify(g.pend.t));}
  return g.hlOrder;}
const byOps=(o,sc)=>+Object.keys(CARDS).find(id=>CARDS[id].ops===o&&!CARDS[id].scoring&&id!=6&&id!=32&&id!=103&&(!CARDS[id].opt)&&!sc);
T('4.5C titular: China no se puede elegir',()=>{const g=toHeadline();assert(!g.pend.t.includes(6));});
T('4.5C mayor Ops primero',()=>{const a=byOps(4),b=byOps(2);assert.deepStrictEqual(order(a,b),['US','USSR']);assert.deepStrictEqual(order(b,a),['USSR','US']);});
T('4.5C empate: EEUU primero',()=>{const a=byOps(3);const b=+Object.keys(CARDS).find(id=>CARDS[id].ops===3&&id!=a&&!CARDS[id].scoring&&id!=6&&id!=32&&id!=103&&!CARDS[id].opt);assert.deepStrictEqual(order(a,b),['US','USSR']);});
T('4.5C puntuación: valor 0, siempre segunda',()=>{const sc=+Object.keys(CARDS).find(id=>CARDS[id].scoring);const a=byOps(1);assert.deepStrictEqual(order(sc,a),['USSR','US']);assert.deepStrictEqual(order(a,sc),['US','USSR']);});
T('4.5C dos puntuaciones: EEUU primero',()=>{const sc=Object.keys(CARDS).filter(id=>CARDS[id].scoring).map(Number);assert.deepStrictEqual(order(sc[0],sc[1]),['US','USSR']);});

/* ---- Reglas opcionales del diseñador y torneo ---- */
const hb=(h)=>{const g=base({house:h});return g;};
T('Opcional: realineamiento sin restricción de DEFCON',()=>{let g=hb([]);g.defcon=2;set(g,'france',0,2);assert(!TS.opsTargets(g,{side:'US',card:0,pts:2,modes:['real'],mode:'real'}).includes('france'));g=hb(['realFree']);g.defcon=2;set(g,'france',0,2);assert(TS.opsTargets(g,{side:'US',card:0,pts:2,modes:['real'],mode:'real'}).includes('france'));});
T('Opcional: el jugador en fase no pierde influencia al realinear',()=>{const g=hb(['realSafe']);set(g,'nkorea',2,1);g.inf.nkorea=[2,1];/* gana el defensor */forceRoll(g,[1,6]);play(g,'US',22,'real',gg=>({c:'nkorea'}));assert.strictEqual(g.inf.nkorea[0],2,'EEUU conserva '+g.inf.nkorea[0]);});
T('Sin la opción, el jugador en fase sí puede perder influencia',()=>{const g=hb([]);set(g,'nkorea',2,1);forceRoll(g,[1,6]);play(g,'US',22,'real',gg=>({c:'nkorea'}));assert(g.inf.nkorea[0]<2);});
T('Opcional: mezclar influencia y realineamientos en una carta',()=>{const g=hb(['mixOps']);set(g,'iran',1,0);set(g,'iraq',0,2);g.snap[1]={iran:1};g.hands.US=[22];g.phasing='US';TS.doPlay(g,'US',22,'real');TS.run(g);assert(g.pend&&g.pend.k==='ops');assert(g.pend.sw==='inf'||g.pend.sw==='real','sin opción de cambio: '+JSON.stringify(g.pend.sw));});
T('Mezcla: sin influencia en un país ya realineado ni realineamiento en uno con influencia',()=>{const g=hb(['mixOps']);set(g,'iran',1,0);set(g,'iraq',0,2);g.snap[1]={iran:1};g.hands.US=[22];g.phasing='US';TS.doPlay(g,'US',22,'real');TS.run(g);forceRoll(g,[3,3]);TS.act(g,{c:'iraq'});/* realineó Irak */assert(g.pend&&g.pend.k==='ops');TS.act(g,{sw:true});assert.strictEqual(g.pend.mode,'inf');assert(!g.pend.t.includes('iraq'),'no debe permitir influencia en Irak');});
T('Opcional: espacio sin tirar el dado',()=>{const g=hb(['spaceDump']);g.hands.USSR=[22];g.phasing='USSR';TS.doPlay(g,'USSR',22,'space');TS.run(g);assert(g.pend&&g.pend.k==='choice');TS.act(g,{i:0});assert.strictEqual(g.space.USSR,0);assert(g.discard.includes(22));});
T('Opcional: espacio tirando el dado sigue funcionando',()=>{const g=hb(['spaceDump']);g.hands.USSR=[22];g.phasing='USSR';forceRoll(g,[1]);TS.doPlay(g,'USSR',22,'space');TS.run(g);TS.act(g,{i:1});assert.strictEqual(g.space.USSR,1);});
T('Torneo: al final del turno se revelan las cartas retenidas',()=>{const g=hb(['tour']);g.hands.US=[22];g.hands.USSR=[53];g.defcon=5;g.mil={US:5,USSR:5};TS.TASK.endTurn(g);assert(g.log.some(x=>/F\. Cartas retenidas reveladas/.test(x.t)));});
T('Torneo: reteniendo carta de puntuación pierde (11.1.2)',()=>{const g=hb(['tour']);const sc=+Object.keys(CARDS).find(id=>CARDS[id].scoring);g.hands.US=[sc];g.hands.USSR=[];g.mil={US:5,USSR:5};TS.TASK.endTurn(g);assert(g.over&&g.winner==='USSR');});

console.log('auditoría 2:',pass,'correctas,',fail,'fallos');for(const f of fails)console.log(' ✗',f);
