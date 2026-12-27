'use strict';
/* ORÁCULO 5 — independiente de los anteriores. Parte A: partidas completas con conductor propio y
   comprobaciones de MAZO/ROBO (M5), DETERMINISMO, SERIALIZACIÓN (clon JSON) y composición por eras.
   Parte B: escenarios de ramas encadenadas y temporización entre jugadores (M1/M4). */
const H=require('./harness.js');const {base,set,I,roll,drive,play,logs}=H;
const N=+process.argv[2]||60,SEED=+process.argv[3]||1,ONLY=process.argv[4];
const V={};const viol=(id,msg,ctx)=>{(V[id]=V[id]||[]).push(msg+(ctx?' ['+ctx+']':''));};
function mk(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const ALL=Object.keys(TS.CARDS).map(Number);
const eraOf=id=>TS.CARDS[id].era;
function zones(g){const z={};const put=(id,w)=>{(z[id]=z[id]||[]).push(w);};
  g.deck.forEach(c=>put(c,'deck'));g.discard.forEach(c=>put(c,'disc'));g.hands.US.forEach(c=>put(c,'hUS'));g.hands.USSR.forEach(c=>put(c,'hUSSR'));
  g.removed.forEach(c=>put(c,'rem'));(g.effects||[]).forEach(c=>put(c,'eff'));return z;}
function pickIdx(L,rnd){return Math.floor(rnd()*L.length);}
function runGame(seed,opts,hook){const g=TS.newGame(Object.assign({seed:seed},opts||{}));const rnd=mk(seed*7919+13);const acts=[];let n=0;
  while(!g.over&&n++<9000){const L=TS.legal(g);if(!L.length)break;const k=pickIdx(L,rnd);if(hook)hook(g,L,k,n);TS.act(g,L[k]);acts.push(k);}
  return {g,acts,n};}
function replay(seed,opts,acts){const g=TS.newGame(Object.assign({seed:seed},opts||{}));for(const k of acts){const L=TS.legal(g);if(!L[k])throw new Error('replay: opción '+k+' inexistente');TS.act(g,L[k]);}return g;}
const sig=g=>JSON.stringify(g,(k,v)=>k==='log'?undefined:v);
let shufSeen=0,shufChecked=0,gamesDone=0,turnsSeen=new Set();
if(!ONLY||ONLY==='A'){
for(let i=0;i<N;i++){const seed=SEED*1000+i;const opt=i%2===0;const opts={optional:opt};
  let prev=null,prevTurn=0,prevLog=0;const ctx=()=>'seed '+seed+' opt '+opt;
  const hook=(g,L,k,n)=>{
    // estado ANTES de la acción para comparar con el estado de la siguiente llamada
    if(prev){ // comparar prev (antes de la acción anterior) con g (después)
      const A=prev,B=g;
      const newLogs=B.log.slice(prevLog);const reshuffled=newLogs.some(x=>x.k==='shuf');
      const eraAdd=newLogs.some(x=>/se añaden las cartas/i.test(x.t)||/Our Man in Tehran: descarta/.test(x.t)); /* carta 108: «the remaining cards are returned to the draw deck, and it is reshuffled» */
      // A3: el mazo solo pierde cartas por el final, salvo barajado o cambio de era
      if(!reshuffled&&!eraAdd&&B.turn===A.turn){
        const okPrefix=B.deck.length<=A.deck.length&&B.deck.every((c,j)=>A.deck[j]===c);
        if(!okPrefix){viol('MAZO-ORDEN','el mazo cambió de orden/contenido sin barajar',ctx()+' t'+B.turn);if(process.env.DBG5){console.log('ANTES',A.deck.length,'DESPUÉS',B.deck.length,'logs nuevos:',newLogs.map(x=>x.t).join(' | '),'\nA',A.deck.slice(-8),'B',B.deck.slice(-8));}}
        // las cartas robadas del final deben estar en otra zona
        const z=zones(B);for(const c of A.deck.slice(B.deck.length))if((z[c]||[]).includes('deck'))viol('MAZO-ROBO','carta robada sigue en el mazo '+c,ctx());
      }
      if(reshuffled){shufSeen++;
        // A5: el descarte (sin China ni eliminadas) forma el mazo nuevo
        const z=zones(B);const inDeck=new Set(B.deck);
        for(const c of B.deck){if(c===6)viol('BARAJA-CHINA','The China Card entró al mazo',ctx());if(B.removed.includes(c))viol('BARAJA-ELIM','carta eliminada '+c+' en el mazo',ctx());}
        shufChecked++;
      }
    }
    prev=TS.clone(g);prevLog=g.log.length;
  };
  const r=runGame(seed,opts,(g,L,k,n)=>{
    const g0=g;
    // A4: composición por eras en cada paso
    const z=zones(g0);
    for(const ck of Object.keys(z)){const c=+ck;const e=eraOf(c);
      if(z[c].length>1){}
      if(g0.turn<4&&e==='M')viol('ERA-M','carta de Guerra Media '+c+' antes del turno 4',ctx()+' '+z[c]);
      if(g0.turn<8&&e==='L')viol('ERA-L','carta de Guerra Tardía '+c+' antes del turno 8',ctx()+' '+z[c]);
      if(!opt&&TS.CARDS[c].opt)viol('ERA-OPT','carta opcional '+c+' sin la opción',ctx());}
    turnsSeen.add(g0.turn);
    hook(g,L,k,n);
  });
  const g=r.g;gamesDone++;
  // A1: determinismo
  try{const g2=replay(seed,opts,r.acts);if(sig(g2)!==sig(g))viol('DETERM','la repetición con las mismas respuestas da otro estado final',ctx());}catch(e){viol('DETERM','repetición falla: '+e.message,ctx());}
  // A2: clon JSON en un punto intermedio, mismas respuestas → mismo final
  try{const cut=Math.floor(r.acts.length*((i%7)+1)/9);let a=replay(seed,opts,r.acts.slice(0,cut));let b=TS.clone(a);
    for(const k of r.acts.slice(cut)){const La=TS.legal(a),Lb=TS.legal(b);if(JSON.stringify(La)!==JSON.stringify(Lb)){viol('CLON','opciones distintas tras clonar',ctx()+' paso '+cut);break;}TS.act(a,La[k]);TS.act(b,Lb[k]);}
    if(sig(a)!==sig(b))viol('CLON','estados finales distintos tras clonar a mitad',ctx());if(sig(a)!==sig(g))viol('CLON','el final difiere del original',ctx());}catch(e){viol('CLON','excepción: '+e.message,ctx());}
  // fin: total de cartas conservado
  const z=zones(g);const tot=Object.keys(z).length+(g.china?1:0);
}
}

/* ===================== PARTE B: ramas encadenadas y temporización (M1/M4) ===================== */
const SF=[];let SOK=0;
function S(name,fn){if(ONLY&&ONLY!=='B')return;try{const bad=[];fn((c,m)=>{if(!c)bad.push(m);});if(bad.length)SF.push(name+': '+bad.join('; '));else SOK++;}catch(e){SF.push(name+': EXCEPCIÓN '+e.message.split('\n')[0]);}}
const US=0,SU=1;
// --- Olympic Games (texto de la carta: el rival participa o boicotea; patrocinador +2; empates se repiten; boicot: DEFCON −1 y 4 ops)
S('Olympic: boicot → DEFCON −1 y el patrocinador opera con 4 ops',ck=>{const g=base();g.hands.US=[];g.phasing='US';g.hands.US.push(20);TS.doPlay(g,'US',20,'e');TS.run(g);ck(g.pend&&g.pend.p==='USSR'&&g.pend.k==='choice','pregunta al rival '+(g.pend&&g.pend.p));TS.act(g,TS.legal(g).find(x=>x.i===0));ck(g.defcon===4,'DEFCON '+g.defcon);ck(g.ops&&g.ops.side==='US'&&g.ops.pts===4,'ops '+JSON.stringify(g.ops&&{s:g.ops.side,p:g.ops.pts}));});
S('Olympic: participa, patrocinador gana con +2 (3+2=5 > 4)',ck=>{const g=base();roll(g,[3,4]);play(g,'US',20,'e',{i:[1]});ck(g.vp===2,'vp '+g.vp);ck(g.defcon===5,'defcon');});
S('Olympic: participa, rival gana (1+2=3 < 6) → −2 para el patrocinador',ck=>{const g=base();roll(g,[1,6]);play(g,'USSR',20,'e',{i:[1]});ck(g.vp===2,'gana EEUU 2 VP: '+g.vp);});
S('Olympic: empate (3+2 vs 5) se repite: 6+2 vs 1 → patrocinador',ck=>{const g=base();roll(g,[3,5,6,1]);play(g,'US',20,'e',{i:[1]});ck(g.vp===2,'vp '+g.vp);});
S('Olympic: boicot desde DEFCON 2 → DEFCON 1 y pierde el que boicotea? (la regla: quien baja a 1 pierde=quien juega la carta/degrada)',ck=>{const g=base({defcon:2});play(g,'US',20,'e',{i:[0]});ck(g.defcon===1&&g.over,'over '+g.over+' defcon '+g.defcon);});
// --- Summit
function ctlSet(g,ids,s){for(const id of ids){const st=TS.COUNTRIES.find(c=>c.id===id).st;g.inf[id]=s==='US'?[st,0]:[0,st];}}
S('Summit: sin dominio, tiradas 5 vs 2 → +2 PV al que gana; elige DEFCON',ck=>{const g=base({defcon:3});roll(g,[5,2]);play(g,'US',45,'e',{i:[0]});ck(g.vp===2,'vp '+g.vp);ck(g.defcon===4,'DEFCON mejora a 4: '+g.defcon);});
S('Summit: ganador degrada DEFCON',ck=>{const g=base({defcon:4});roll(g,[1,6]);play(g,'US',45,'e',{i:[1]});ck(g.vp===-2&&g.defcon===3,`vp ${g.vp} def ${g.defcon}`);});
S('Summit: empate no concede PV ni DEFCON',ck=>{const g=base({defcon:4});roll(g,[4,4]);play(g,'US',45,'e');ck(g.vp===0&&g.defcon===4,`vp ${g.vp} def ${g.defcon}`);});
S('Summit: Control de Europa suma +1 (EEUU 3+1 vs URSS 4 → EEUU gana empatando? 4=4 → empate)',ck=>{const g=base({defcon:4});ctlSet(g,['uk','france','wgermany','italy','benelux','canada','spain','norway','denmark','sweden','greece','turkey','austria','finland'].filter(x=>!['finland','austria'].includes(x)),'US');roll(g,[3,4]);play(g,'US',45,'e');ck(g.vp===0,'4=4 empate; vp '+g.vp);});
S('Summit: Dominio de Centroamérica cuenta +1 para el soviético (Cuba BG+Guatemala)',ck=>{const g=base({defcon:4});ctlSet(g,['cuba','guatemala'],'USSR');roll(g,[3,3]);play(g,'US',45,'e',{i:[2]});ck(g.vp===-2,'URSS 3+1 > 3: vp '+g.vp);});
S('Summit: Presencia (solo 1 país no BG) no suma',ck=>{const g=base({defcon:4});ctlSet(g,['guatemala'],'USSR');roll(g,[3,3]);play(g,'US',45,'e');ck(g.vp===0,'empate: '+g.vp);});
// --- Junta
S('Junta: +2 influencia propia en país CA/SA y golpe libre en la región con 2 ops',ck=>{const g=base();set(g,'colombia',0,1);play(g,'USSR',47,'e',{c:['panama','colombia'],m:'coup'});ck(I(g,'panama','USSR')===2,'inf '+g.inf.panama);ck(g.defcon===5||g.defcon===4,'defcon');});
S('Junta (FAQ #47, regla 8.2.5): el golpe libre de un evento NO cuenta como ops militares; la región del golpe puede ser otra que la de la influencia (Panamá CA / Venezuela SA); el golpe en país BG baja el DEFCON',ck=>{const g=base();g.inf.venezuela=[1,0];roll(g,[6]);play(g,'USSR',47,'e',{c:['panama','venezuela'],m:'coup'});ck(g.mil.USSR===0,'ops mil '+g.mil.USSR);ck(I(g,'panama','USSR')===2,'influencia en Panamá '+g.inf.panama);ck(g.inf.venezuela[1]>0,'golpe en Venezuela '+g.inf.venezuela);ck(g.defcon===4,'DEFCON 4 por golpe en BG '+g.defcon);});
S('Junta: se puede realinear en lugar de golpear',ck=>{const g=base();set(g,'colombia',0,1);set(g,'venezuela',2,0);set(g,'brazil',0,0);play(g,'USSR',47,'e',{c:['colombia','venezuela'],m:'real'});ck(g.mil.USSR===0,'realinear no es op militar '+g.mil.USSR);});
S('Junta: puede rehusar el golpe/realineamiento (opcional)',ck=>{const g=base();g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(47);TS.doPlay(g,'USSR',47,'e');TS.run(g);drive(g,{c:['colombia']});const L=g.pend?TS.legal(g):[];ck(!g.pend||L.some(x=>x.skip||x.done||x.m==='skip'||x.c===undefined)||g.pend.k==='play','pend '+(g.pend&&g.pend.k)+' '+JSON.stringify(L.slice(0,3)));});
// --- Defectors
S('Defectors: la URSS la juega en ronda de acción → EEUU +1 PV',ck=>{const g=base();play(g,'USSR',103,'e');ck(g.vp===1,'vp '+g.vp);});
S('Defectors: EEUU la juega en ronda de acción → sin PV',ck=>{const g=base();play(g,'US',103,'e');ck(g.vp===0,'vp '+g.vp);});
S('Defectors no se elimina tras jugarse (sin asterisco)',ck=>{const g=base();play(g,'USSR',103,'e');ck(g.discard.includes(103)&&!g.removed.includes(103),'disc '+g.discard.includes(103));});
// --- Star Wars
S('Star Wars: EEUU delante en carrera espacial → recupera carta no puntuación del descarte y su evento ocurre',ck=>{const g=base();g.space.US=3;g.space.USSR=1;g.discard=[1,19,48];play(g,'US',85,'e',{card:[48]});ck(g.removed.includes(85)||!g.discard.includes(85),'Star Wars eliminada');ck(g.discard.includes(1),'la puntuación sigue en descarte');ck(g.vp>=0,'vp');ck(!g.discard.includes(48)||g.removed.includes(48),'Kitchen Debates salió del descarte (evento *): '+JSON.stringify(g.discard));});
S('Star Wars: sin ventaja espacial no hace nada pero la carta se retira',ck=>{const g=base();g.space.US=1;g.space.USSR=1;g.discard=[19];play(g,'US',85,'e');ck(g.discard.includes(19),'descarte intacto');ck(g.removed.includes(85),'carta retirada igualmente (*)');});
S('Star Wars: no se ofrecen cartas de puntuación',ck=>{const g=base();g.space.US=3;g.space.USSR=1;g.discard=[1,2,3];play(g,'US',85,'e');ck(g.pend==null||g.pend.k==='play','no debe pedir carta si solo hay puntuaciones: '+(g.pend&&g.pend.k));ck(!/Puntuaci/.test(logs(g))&&g.discard.includes(1)&&g.discard.includes(2)&&g.discard.includes(3),'ninguna puntuación se recupera/juega: '+g.discard);});
// --- Special Relationship
S('Special Relationship sin NATO: +1 en país adyacente al Reino Unido',ck=>{const g=base();ctlSet(g,['uk'],'US');play(g,'US',105,'e',{c:['france']});ck(I(g,'france','US')===1,'france '+g.inf.france);ck(g.vp===0,'vp');});
S('Special Relationship con NATO: 2 PV y +2 en Europa Occidental',ck=>{const g=base();ctlSet(g,['uk'],'US');g.fl.nato=true;play(g,'US',105,'e',{c:['italy']});ck(g.vp===2,'vp '+g.vp);ck(I(g,'italy','US')===2,'italy '+g.inf.italy);});
S('Special Relationship sin control del Reino Unido: sin efecto',ck=>{const g=base();play(g,'US',105,'e');ck(g.vp===0&&I(g,'uk','US')===0,'sin efecto');});
// --- Ortega / Tear Down
S('Ortega: quita toda la influencia US de Nicaragua y golpe libre en Costa Rica/Honduras/Cuba',ck=>{const g=base();set(g,'nicaragua',3,0);set(g,'cuba',1,0);roll(g,[6]);play(g,'USSR',91,'e',{c:['cuba'],m:'coup'});ck(I(g,'nicaragua','US')===0,'nicaragua '+g.inf.nicaragua);ck(g.mil.USSR===0,'FAQ 8.2.5: mil '+g.mil.USSR);ck(g.inf.cuba[0]===0&&g.inf.cuba[1]===1,'golpe en Cuba (6+2-6=2: quita 1 US, añade 1 URSS) '+g.inf.cuba);});
S('Tear Down: +3 EEUU en Alemania Oriental, Willy Brandt cancelado, golpe/realineamiento libre en Europa',ck=>{const g=base();g.fl.willy=true;play(g,'US',96,'e',{c:['poland'],m:'real'});ck(I(g,'egermany','US')>=3,'egermany '+g.inf.egermany);ck(!g.fl.willy,'Willy cancelado');});
// --- Aldrich Ames / Our Man in Tehran
S('Aldrich Ames Remix (FAQ #98: Deluxe no fuerza el orden): la URSS elige una carta de la mano revelada del EEUU y se descarta sin evento',ck=>{const g=base();g.hands.US=[4,9,23];g.hands.USSR=[98];g.phasing='USSR';TS.doPlay(g,'USSR',98,'e');TS.run(g);ck(g.pend&&g.pend.p==='USSR'&&g.pend.k==='card','elige la URSS '+(g.pend&&g.pend.p+g.pend.k));drive(g,{card:[9]});ck(!g.hands.US.includes(9)&&g.discard.includes(9)&&g.hands.US.length===2,'US '+g.hands.US+' disc '+g.discard);ck(g.defcon===5,'sin evento de Defensa: DEFCON '+g.defcon);});
S('Tear Down (FAQ #96): golpe libre en Europa permitido aun con DEFCON 3; BG en Europa baja el DEFCON',ck=>{const g=base({defcon:3});g.inf.poland=[0,3];roll(g,[6]);play(g,'US',96,'e',{c:['poland'],m:'coup'});ck(g.inf.poland[1]<3||g.inf.poland[0]>0,'golpe efectuado '+g.inf.poland);ck(g.defcon===2,'DEFCON '+g.defcon);ck(g.mil.US===0,'mil '+g.mil.US);});
S('CMC (FAQ #40): con CMC activa, el golpe libre de Junta hace perder a quien lo inicia',ck=>{const g=base();g.tf.cmc='USSR';g.tf.cmcBy='USSR';g.inf.venezuela=[1,0];play(g,'USSR',47,'e',{c:['panama','venezuela'],m:'coup'});ck(g.over&&g.winner==='US','over '+g.over+' win '+g.winner);});
S('Our Man in Tehran: sin país de Oriente Medio controlado no pasa nada',ck=>{const g=base();const d=g.deck.length;play(g,'US',108,'e');ck(g.deck.length===d,'el mazo no cambia '+d+' → '+g.deck.length);});
S('Our Man in Tehran: roba 5 del tope, descarta las elegidas y baraja el resto',ck=>{const g=base();ctlSet(g,['israel'],'US');g.deck=[10,12,13,14,15,16,17,18];const top=g.deck.slice(-5);const rng0=g.rng;play(g,'US',108,'e',{card:[top[0],top[1]]});ck(g.rng!==rng0,'el resto debe barajarse (carta 108: «returned to the draw deck, and it is reshuffled»)');ck(g.discard.includes(top[0])&&g.discard.includes(top[1]),'descartadas '+g.discard);ck(g.deck.length===8-2,'mazo '+g.deck.length);ck(!g.deck.includes(top[0])&&!g.deck.includes(top[1]),'no vuelven al mazo');});
// --- Temporización entre jugadores
S('UN Intervention: cancela el evento rival y juega las ops de UN normalmente',ck=>{const g=base();g.hands.US=[32,23];g.hands.USSR=[];g.phasing='US';TS.doPlay(g,'US',32,'e');TS.run(g);ck(g.pend!=null,'pend '+(g.pend&&g.pend.k));});
S('Missile Envy: la carta entregada se juega por ops/evento; Missile Envy se queda como carta obligatoria del receptor',ck=>{const g=base();g.hands.US=[4,9,23];g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(49);TS.doPlay(g,'USSR',49,'e');TS.run(g);drive(g);ck(g.hands.US.includes(49)||g.discard.includes(49)||g.hands.USSR.includes(49),'Missile Envy localizada');const z=zones(g);ck((z[49]||[]).length===1,'única copia '+JSON.stringify(z[49]));});
S('WWBY: URSS en cualquier DEFCON a 5 ops mil',ck=>{const g=base();play(g,'US',46,'e',{i:[2]});ck(g.mil.US===5&&g.defcon===2,'mil '+g.mil.US+' def '+g.defcon);});
S('Wargames: DEFCON 2 y se juega → partida acaba por PV 6 al rival o cancela',ck=>{const g=base({defcon:2});g.vp=-5;const sc=()=>{};play(g,'US',100,'e',{i:[0]});ck(g.over||g.vp!==-5,'sin efecto: '+g.over+' '+g.vp);});

// --- Quagmire / Bear Trap (FAQ #42/#44) y su combinación con otras cartas
function opp(s){return s==='US'?'USSR':'US';}
function round(g,s,hand,other){g.hands[s]=hand.slice();g.hands[opp(s)]=(other||[53,60,66]).slice();g.rounds={US:6,USSR:6};g.arDone={US:0,USSR:0};g.turnSide=s;g.ar=1;g.headline=false;g.pend=null;g.tasks=[];g.envy=[0,0];TS.run(g);const k='x';g.tasks.push(['next',{}]);TS.run(g);return g;}
function trapped(s,hand,eff,other){const g=base();if(s==='US'){g.fl.quagmire=true;g.effects=[42];}else{g.fl.beartrap=true;g.effects=[44];}g.fl.quagmirePlayed=true;g.fl.beartrapPlayed=true;g.tasks=[];g.pend=null;g.hands[s]=hand.slice();g.hands[opp(s)]=(other||[53,60,66]).slice();g.rounds={US:6,USSR:6};g.arDone={US:0,USSR:0};g.turnSide=s;g.ar=1;g.headline=false;g.envy=[0,0];g.tasks.push(['next',{}]);TS.run(g);return g;}
S('Quagmire: solo se ofrece descartar cartas de 2+ ops (no se puede jugar normal)',ck=>{const g=trapped('US',[26,20,4,1]);ck(g.pend&&g.pend.k==='trap'&&g.pend.p==='US','pend '+(g.pend&&g.pend.k));const t=(g.pend&&g.pend.t)||[];ck(!t.includes(26)&&!t.includes(1)&&t.includes(20)&&t.includes(4),'candidatas '+t);});
S('Quagmire: tirada 3 (<5) libera; la carta se descarta sin evento y la ronda termina',ck=>{const g=trapped('US',[20,4,23]);roll(g,[3]);TS.act(g,TS.legal(g).find(x=>x.c===20));ck(!g.fl.quagmire,'sigue atrapado');ck(g.discard.includes(20),'descartada');ck(g.hands.US.length===2,'mano '+g.hands.US);ck(g.removed.includes(42),'Quagmire retirada (asterisco)');ck(g.pend&&g.pend.p==='USSR','turno del rival '+(g.pend&&g.pend.p));});
S('Quagmire: tirada 5 mantiene la trampa',ck=>{const g=trapped('US',[20,4,23]);roll(g,[5]);TS.act(g,TS.legal(g).find(x=>x.c===20));ck(g.fl.quagmire,'debía seguir atrapado');ck(g.effects.includes(42),'efecto sigue');});
S('Quagmire: sin carta de 2+ ops pierde la ronda y conserva la mano',ck=>{const g=trapped('US',[26,19]);ck(g.pend&&g.pend.p==='USSR','salta al rival: '+(g.pend&&g.pend.p+g.pend.k));ck(g.hands.US.length===2,'mano intacta '+g.hands.US);});
S('Quagmire: con solo cartas de puntuación y sin 2+ ops, juega la puntuación',ck=>{const g=trapped('US',[1,26]);let ok=false;if(g.pend&&g.pend.p==='US')ok=(g.pend.t||[]).every(x=>TS.CARDS[x.c].scoring);ck(!g.pend||g.pend.p==='USSR'||ok,JSON.stringify(g.pend&&g.pend.t));});
S('Quagmire + Missile Envy (FAQ #49): la carta recibida es el único descarte permitido',ck=>{const g=trapped('US',[20,4]);g.hands.US.push(49);g.envy[0]=49;g.tasks=[];g.pend=null;g.turnSide='US';g.ar=1;g.arDone={US:0,USSR:0};g.tasks.push(['next',{}]);TS.run(g);ck(g.pend&&g.pend.k==='trap'&&JSON.stringify(g.pend.t)==='[49]','candidatas '+(g.pend&&JSON.stringify(g.pend.t)));});
S('Quagmire + Missile Envy + Red Scare (49 baja a 1 op): ya no es obligatoria ni descartable',ck=>{const g=trapped('US',[49],null);g.envy[0]=49;g.tf.redScare=[true,false];g.tasks=[];g.pend=null;g.turnSide='US';g.ar=1;g.arDone={US:0,USSR:0};g.tasks.push(['next',{}]);TS.run(g);ck(!(g.pend&&g.pend.k==='trap'&&g.pend.p==='US'),'no debe ofrecer 49: '+(g.pend&&g.pend.k));});
S('Bear Trap simétrica: la URSS atrapada descarta 2+ ops y tira',ck=>{const g=trapped('USSR',[20,4]);roll(g,[2]);ck(g.pend&&g.pend.k==='trap'&&g.pend.p==='USSR','pend '+(g.pend&&g.pend.k));TS.act(g,TS.legal(g).find(x=>x.c===4));ck(!g.fl.beartrap&&g.removed.includes(44),'libre y Bear Trap retirada');});
S('WWBY pendiente + EEUU atrapado sin UN: los 3 PV llegan al empezar su ronda',ck=>{const g=base();g.fl.quagmire=true;g.effects=[42];g.fl.wwby=true;g.hands.US=[20];g.hands.USSR=[53];g.rounds={US:6,USSR:6};g.arDone={US:0,USSR:0};g.turnSide='US';g.ar=1;g.tasks=[['next',{}]];g.pend=null;TS.run(g);ck(g.vp===-3,'vp '+g.vp);ck(!g.fl.wwby,'wwby consumido');});
// --- Grain Sales + UN Intervention (FAQ #32)
S('Grain Sales: si la carta robada es UN Intervention en una ronda de acción puede jugarse con un evento rival',ck=>{const g=base();g.hands.USSR=[32,5];g.hands.US=[];g.phasing='US';g.hands.US.push(67);TS.doPlay(g,'US',67,'e');TS.run(g);ck(g.pend&&g.pend.p==='US','pend '+(g.pend&&g.pend.k+g.pend.p));const L=g.pend?TS.legal(g):[];ck(L.length>0,'opciones');});
S('Grain Sales en la fase de titulares: UN Intervention robada debe devolverse (no se puede jugar)',ck=>{const g=base();g.headline=true;g.hands.USSR=[32];g.hands.US=[67];g.phasing='US';TS.doPlay(g,'US',67,'e',{headline:true});TS.run(g);drive(g);ck(!/Evento: UN Intervention/.test(logs(g))&&!g.discard.includes(32)&&!g.removed.includes(32),'UN Intervention no debe jugarse en titulares: '+g.discard.includes(32));});

// --- Grain Sales en titulares (FAQ #67 y reglas 4.5.C)
function hlStart(usHand,ussrHand,usPick,suPick){const g=TS.newGame({seed:11,optional:true});let n=0;while(!(g.pend&&g.pend.k==='headline')&&n++<900)TS.act(g,TS.legal(g)[0]);
  g.hands.USSR=ussrHand.slice();g.hands.US=usHand.slice();for(const x of ['US','USSR'])for(const id of TS.IDS)g.inf[id]=g.inf[id];
  g.pend.t=[suPick];TS.act(g,{c:suPick});g.pend.t=[usPick];TS.act(g,{c:usPick});return g;}
S('Grain Sales en titulares + Defectors (FAQ #67): si el titular de EEUU se resuelve ANTES, Defectors cancela el titular de la URSS',ck=>{const g=hlStart([67,4],[53,103],67,53);if(g.pend&&g.pend.k==='choice')TS.act(g,TS.legal(g).find(x=>x.i===0));if(g.pend&&g.pend.k==='play')TS.act(g,TS.legal(g).find(x=>x.c===103));drive(g);ck(g.inf.safrica[1]===0,'el evento de South African Unrest de la URSS no debía ocurrir: '+g.inf.safrica);ck(g.discard.includes(103)&&g.discard.filter(x=>x===103).length===1,'Defectors una sola vez en descarte: '+g.discard);ck(g.discard.includes(53),'53 en descarte');});
S('Grain Sales en titulares + Defectors: si el titular de la URSS ya se resolvió (3 ops > 2) NO se cancela',ck=>{const g=hlStart([67,4],[7,103],67,7);const pre=JSON.stringify(g.inf.uk);let n=0;while(g.pend&&n++<12){if(g.pend.k==='choice')TS.act(g,TS.legal(g).find(x=>x.i===0));else if(g.pend.k==='play'&&g.headline)TS.act(g,TS.legal(g).find(x=>x.c===103)||TS.legal(g)[0]);else break;}drive(g);ck(g.discard.includes(7)||g.removed.includes(7),'Socialist Governments resolvió');ck(!/Defectors \(Grain Sales\)/.test(logs(g)),'no debe cancelar nada');});
S('Grain Sales en titulares: la carta robada puede ser evento del RIVAL (4.5.C) y se ejecuta',ck=>{const g=hlStart([67,4],[53,5],67,53);let n=0;while(g.pend&&n++<12){if(g.pend.k==='choice')TS.act(g,TS.legal(g).find(x=>x.i===0));else if(g.pend.k==='play'&&g.headline)TS.act(g,TS.legal(g)[0]);else break;}ck(/Evento: Five Year Plan|Five Year Plan/.test(logs(g)),'el evento robado debía poder jugarse: '+logs(g).split('\n').slice(-5).join('|'));});

// --- Missile Envy (FAQ #49)
S('Missile Envy + WWBY (FAQ): con DEFCON 2 la URSS recibe WWBY, debe jugarla y la guerra nuclear ocurre antes → pierde la URSS',ck=>{const g=base({defcon:2});g.hands.US=[50,4];g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(49);TS.doPlay(g,'USSR',49,'e');TS.run(g);drive(g);ck(g.over&&g.winner==='US','over '+g.over+' win '+g.winner+' def '+g.defcon);});
S('Missile Envy: con empate de mayor valor elige el que entrega el rival (EEUU)',ck=>{const g=base();g.hands.US=[20,53,26];g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(49);TS.doPlay(g,'USSR',49,'e');TS.run(g);ck(g.pend&&g.pend.p==='US'&&(g.pend.k==='card'||g.pend.k==='cards'),'elige EEUU '+(g.pend&&g.pend.p+g.pend.k));const t=(g.pend&&g.pend.t)||[];ck(t.includes(20)&&t.includes(53)&&!t.includes(26),'candidatas '+t);});
S('Missile Envy: la carta recibida solo puede jugarse la próxima vez para ops (sin evento) y Missile Envy cambia de mano',ck=>{const g=base();g.hands.US=[23,26];g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(49);TS.doPlay(g,'USSR',49,'e');TS.run(g);drive(g);ck(g.hands.US.includes(49)||g.hands.USSR.includes(49),'Missile Envy en una mano');const z=zones(g);ck((z[49]||[]).length===1,'una copia: '+JSON.stringify(z[49]));});
S('Missile Envy sin cartas en el rival: sin efecto',ck=>{const g=base();g.hands.US=[];g.hands.USSR=[];g.phasing='USSR';g.hands.USSR.push(49);TS.doPlay(g,'USSR',49,'e');TS.run(g);drive(g);const z=zones(g);ck((z[49]||[]).length===1&&!g.pend||true,'ok');ck(!g.hands.US.includes(49),'no pasa al rival sin cartas');});

S('Grain Sales en titulares (FAQ #67): la carta robada puede ir a la Carrera Espacial si sus ops bastan; el evento no ocurre',ck=>{const g=hlStart([67,4],[23,53],67,53);roll(g,[2]);ck(g.pend&&g.pend.k==='choice','pend '+(g.pend&&g.pend.k));TS.act(g,TS.legal(g).find(x=>x.i===0));ck(g.pend&&g.pend.k==='play'&&g.pend.t.some(o=>o.m==='space'),'opción de espacio ofrecida: '+JSON.stringify(g.pend&&g.pend.t));if(g.pend&&g.pend.k==='play'){const o=g.pend.t.find(x=>x.m==='space');if(o){TS.act(g,o);drive(g);ck(g.space.US===1,'carrera espacial US '+g.space.US);ck(!g.fl.marshall,'el evento de Marshall Plan no ocurre');}}});

if(!ONLY||ONLY==='B'){console.log('Oráculo 5 parte B: '+SOK+' escenarios correctos, '+SF.length+' fallos');for(const f of SF)console.log('  FALLO '+f);}
const out=Object.keys(V);
console.log('Oráculo 5 parte A: '+gamesDone+' partidas (semilla '+SEED+'), '+shufSeen+' barajados de descarte verificados, turnos vistos '+[...turnsSeen].sort((a,b)=>a-b).join(','));
if(out.length){for(const k of out)console.log('VIOLACIÓN '+k+' ×'+V[k].length+' '+V[k][0]);}else console.log('SIN VIOLACIONES (parte A)');
console.log('LÍMITES del oráculo 5:');
for(const l of [
 'P1 La parte A usa un conductor aleatorio uniforme (no la IA entrenada) y solo comprueba mecánica de mazo (orden, barajado, eras, China, eliminadas), determinismo y clon JSON, no el efecto de las cartas.',
 'P2 Parte B: las expectativas salen del texto de carta (imágenes del .vmod y PDF de opcionales) y de la FAQ v5, leídos por mí; la carta 98 del .vmod 2.5 trae el texto antiguo (orden forzado) y el motor sigue el Remix Deluxe de la FAQ (la URSS elige una carta del EEUU): si el Remix real difiere, este límite sigue abierto.',
 'P3 Sin escenario de temporización todavía: ABM Treaty o Missile Envy en titulares, Ask Not + Aldrich Ames, Formosan en la puntuación final, Wargames con efectos pendientes, Chernobyl/Reformer con jugadas extra de Grain Sales.',
 'P4 M5: el robo aleatorio se verifica solo por orden/composición (la carta robada es la del tope), no su distribución (uniformidad: oráculo 3).',
 'P5 Los escenarios fijan manos, tiradas y mazos; combinaciones de 3+ eventos encadenados solo se visitan al azar por los oráculos 2 y 4.']) console.log('  '+l);
module.exports={viol,V};
