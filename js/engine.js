/* Twilight Struggle — motor de reglas (reglamento Deluxe/2015 + FAQ v5)
   Estado 100% serializable (JSON). Las decisiones se modelan como "pendientes" (g.pend). */
(function(TS){
'use strict';
const C=TS.C={}; TS.COUNTRIES.forEach(c=>C[c.id]=c);
C.ccw={id:'ccw',en:'Chinese Civil War',es:'Guerra Civil China',st:3,reg:'AS',bg:false,w:false,e:false,sea:false,adj:[],x:2640,y:800,usAdj:false,suAdj:true,ccw:true};
const IDS=TS.IDS=TS.COUNTRIES.map(c=>c.id);
const CARDS=TS.CARDS;
const opp=s=>s==='US'?'USSR':'US';
TS.opp=opp;
function house(g,k){return !!(g.opts&&g.opts.house&&g.opts.house.indexOf(k)>=0);}
TS.house=house;
const REGN={EU:'Europa',AS:'Asia',ME:'Oriente Medio',CA:'Centroamérica',SA:'Sudamérica',AF:'África'};
TS.REGN=REGN;
const SCORE={EU:[3,7,99],AS:[3,7,9],ME:[3,5,7],CA:[1,3,5],SA:[2,5,6],AF:[1,4,6]};
TS.SCOREV=SCORE;
const SPACE=[null,
 {n:'Earth Satellite',ops:2,roll:3,vp:[2,1]},
 {n:'Animal in Space',ops:2,roll:4,ab:'cards2'},
 {n:'Man in Space',ops:2,roll:3,vp:[2,0]},
 {n:'Man in Earth Orbit',ops:2,roll:4,ab:'headline'},
 {n:'Lunar Orbit',ops:3,roll:3,vp:[3,1]},
 {n:'Eagle/Bear Has Landed',ops:3,roll:4,ab:'discard'},
 {n:'Space Shuttle',ops:3,roll:3,vp:[4,2]},
 {n:'Space Station',ops:4,roll:2,vp:[2,0],ab:'ar8'}];
TS.SPACE=SPACE;
const EV={}, EVCAN={}, K={}, TASK={};
TS.EV=EV;TS.EVCAN=EVCAN;TS.K=K;TS.TASK=TASK;

/* ---------- utilidades ---------- */
function rnd(g){ // mulberry32
  g.rng=(g.rng+0x6D2B79F5)>>>0; let t=g.rng;
  t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
}
function roll(g){const v=1+Math.floor(rnd(g)*6);if(g.dlog&&g.dlog.length<30)g.dlog.push(v);return v;}
function shuffle(g,a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd(g)*(i+1));const t=a[i];a[i]=a[j];a[j]=t;}return a;}
TS.rnd=rnd;TS.roll=roll;TS.shuffle=shuffle;
function clone(g){return JSON.parse(JSON.stringify(g));}
TS.clone=clone;
function log(g,t,x){g.log.push(Object.assign({t:t,turn:g.turn,ar:g.ar,p:g.phasing},x||{}));if(g.log.length>600)g.log.splice(0,100);}
TS.log=log;
function rec(g,m){m.seq=g.seq;m.side=m.side||g.phasing;m.card=g.curCard||0;g.moves.push(m);if(g.moves.length>500)g.moves.splice(0,100);}

/* ---------- influencia / control ---------- */
const inf=(g,id,s)=>g.inf[id][s==='US'?0:1];
const si=s=>s==='US'?0:1;
function ctl(g,id){
  const c=C[id],a=g.inf[id][0],b=g.inf[id][1];
  if(a>=c.st&&a-b>=c.st)return 'US';
  if(b>=c.st&&b-a>=c.st)return 'USSR';
  return null;
}
TS.inf=inf;TS.ctl=ctl;
function addInf(g,id,s,n,why){
  if(n<=0)return;g.inf[id][si(s)]+=n;
  const d=[0,0];d[si(s)]=n;rec(g,{k:'inf',c:id,d:d,why:why||''});
}
function remInf(g,id,s,n,why){
  const have=g.inf[id][si(s)];n=Math.min(n,have);if(n<=0)return 0;
  g.inf[id][si(s)]-=n;const d=[0,0];d[si(s)]=-n;rec(g,{k:'inf',c:id,d:d,why:why||''});return n;
}
function setInf(g,id,s,v){const cur=inf(g,id,s);if(v>cur)addInf(g,id,s,v-cur);else if(v<cur)remInf(g,id,s,cur-v);}
TS.addInf=addInf;TS.remInf=remInf;
function adjCtl(g,id,s){ // países adyacentes controlados por s (+superpotencia)
  let n=0;const c=C[id];for(const a of c.adj)if(ctl(g,a)===s)n++;
  if(s==='US'&&c.usAdj)n++;if(s==='USSR'&&c.suAdj)n++;return n;
}
const adjSuper=(id,s)=>s==='US'?C[id].usAdj:C[id].suAdj;

/* ---------- filtros de países ---------- */
function fmatch(g,id,f){
  const c=C[id];if(!f)return true;
  if(f.or){return f.or.some(x=>fmatch(g,id,x));}
  if(f.ids&&f.ids.indexOf(id)<0)return false;
  if(f.notIds&&f.notIds.indexOf(id)>=0)return false;
  if(f.reg&&f.reg.indexOf(c.reg)<0)return false;
  if(f.notReg&&f.notReg.indexOf(c.reg)>=0)return false;
  if(f.sub==='E'&&!c.e)return false;
  if(f.sub==='W'&&!c.w)return false;
  if(f.sub==='SEA'&&!c.sea)return false;
  if(f.bg&&!c.bg)return false;
  if(f.stMax&&c.st>f.stMax)return false;
  if(f.ctl!==undefined){const x=ctl(g,id);if(f.ctl==='none'){if(x)return false;}else if(x!==f.ctl)return false;}
  if(f.notCtl&&ctl(g,id)===f.notCtl)return false;
  if(f.has&&inf(g,id,f.has)<1)return false;
  if(f.hasNone&&(g.inf[id][0]>0||g.inf[id][1]>0))return false;
  if(f.adjTo&&C[id].adj.indexOf(f.adjTo)<0)return false;
  return true;
}
function flist(g,f){return IDS.filter(id=>fmatch(g,id,f));}
TS.fmatch=fmatch;TS.flist=flist;

/* ---------- marcadores globales ---------- */
function checkVP(g){
  if(g.over||g.deferWin)return;
  if(g.vp>=20)end(g,'US','20 PV');else if(g.vp<=-20)end(g,'USSR','20 PV');
}
function end(g,w,why){if(g.over)return;g.over=true;g.winner=w;g.reason=why;g.pend=null;g.tasks=[];log(g,'FIN: '+(w||'Empate')+' — '+why,{k:'end'});}
function vpGain(g,s,n,why){
  if(!n)return;g.vp+=(s==='US'?n:-n);
  if(!g.noClamp)g.vp=Math.max(-20,Math.min(20,g.vp)); /* regla 10.3.2: en la puntuación final se calculan TODAS las regiones antes de decidir, sin tope intermedio */
  rec(g,{k:'vp',side:s,n:n,why:why||''});
  log(g,(s==='US'?'EEUU':'URSS')+(n>0?' gana ':' pierde ')+Math.abs(n)+' PV'+(why?' ('+why+')':''),{k:'vp'});checkVP(g);
}
function setDefcon(g,v,why){
  v=Math.min(5,v);if(v===g.defcon)return;
  const old=g.defcon;g.defcon=v;
  log(g,'DEFCON '+old+' → '+Math.max(v,1),{k:'defcon'});rec(g,{k:'defcon',n:v-old});
  if(v<=1){g.defcon=1;end(g,opp(g.phasing),'Guerra nuclear: '+(g.phasing==='US'?'EEUU':'la URSS')+' llevó el DEFCON a 1');return;}
  if(v===2&&old>2)g.defTo2=true;
}
const degrade=(g,n)=>setDefcon(g,g.defcon-(n||1));
const improve=(g,n)=>setDefcon(g,g.defcon+(n||1));
function addMil(g,s,n){g.mil[s]=Math.min(5,g.mil[s]+n);}
TS.vpGain=vpGain;TS.setDefcon=setDefcon;

/* ---------- cartas: mazo ---------- */
function draw(g,s,n){
  let got=0;
  while(n-->0){
    if(g.deck.length===0){
      if(g.discard.length===0)break;
      g.deck=shuffle(g,g.discard.splice(0));log(g,'Se baraja el descarte para formar el mazo',{k:'shuf'});
    }
    g.hands[s].push(g.deck.pop());got++;
  }return got;
}
function drawRaw(g,n){const out=[];while(n-->0){if(g.deck.length===0){if(g.discard.length===0)break;g.deck=shuffle(g,g.discard.splice(0));log(g,'Se baraja el descarte para formar el mazo',{k:'shuf'});}out.push(g.deck.pop());}return out;}
function discardCard(g,id){if(id===6)return;g.discard.push(id);}
function removeCard(g,id){g.removed.push(id);}
function handSize(g){return g.turn<=3?8:9;}
function inHand(g,s,id){return g.hands[s].indexOf(id)>=0;}
function takeFromHand(g,s,id){const i=g.hands[s].indexOf(id);if(i>=0)g.hands[s].splice(i,1);return i>=0;}
function opsOf(g,s,id){
  const c=CARDS[id];let v=c.ops;if(!c.ops)return 0;
  // 7.4: los modificadores se aplican en conjunto (+1 de Containment/Brezhnev con tope 4; −1 de Red Scare con mínimo 1)
  const up=(s==='US'&&g.tf.containment)||(s==='USSR'&&g.tf.brezhnev),dn=g.tf.redScare[s==='US'?0:1];
  if(up&&!dn)v=Math.max(v,Math.min(4,v+1));
  else if(dn&&!up)v=Math.max(1,v-1);
  return v;
}
TS.opsOf=opsOf;
function scoringIn(g,s){return g.hands[s].filter(id=>CARDS[id].scoring).length;}
function roundsLeft(g,s){ // rondas de acción restantes para s, incluida la actual
  const tot=g.rounds[s];return Math.max(0,tot-(g.arDone[s]));
}
function spaceAb(g,s,ab){const my=g.space[s];for(let i=1;i<=my;i++)if(SPACE[i].ab===ab&&g.space[opp(s)]<i)return true;return false;}

/* ---------- pendientes ---------- */
function ask(g,p,spec,cont,data){
  g.pid++;g.pend=Object.assign({id:g.pid,p:p},spec,{cont:cont||null,data:data||{}});
}
TS.ask=ask;
function pushTask(g,name,args,front){(front?g.tasks.unshift.bind(g.tasks):g.tasks.push.bind(g.tasks))([name,args||{}]);}
const later=(g,name,args)=>pushTask(g,name,args,true);
TS.later=later;

/* ---------- Colocación genérica (eventos) ---------- */
// spec: {side,mode:'add'|'rem',n,cap,amt,distinct,filter,optional,min}
function placeTargets(g,st){
  const out=[];
  for(const id of IDS){
    if(!fmatch(g,id,st.filter))continue;
    if(st.mode==='rem'&&inf(g,id,st.side)<1)continue;
    if(st.distinct&&st.done[id])continue;
    if(st.cap&&(st.done[id]||0)>=st.cap)continue;
    if(st.bonusCap&&inf(g,id,st.side)>=inf(g,id,opp(st.side))+C[id].st+2)continue;
    out.push(id);
  }return out;
}
function placeStart(g,p,spec,cont,data){
  const st=Object.assign({mode:'add',n:1,amt:1,done:{},optional:false,label:''},spec);
  st.total=st.n;
  placeNext(g,p,st,cont,data);
}
function placeNext(g,p,st,cont,data){
  if(st.n<=0||g.over){return finishCont(g,cont,data,st);}
  const t=placeTargets(g,st);
  if(t.length===0){return finishCont(g,cont,data,st);}
  ask(g,p,{k:'place',st:st},null,{cont:cont,data:data});
}
function finishCont(g,cont,data,st){if(cont)K[cont](g,{placed:st?st.done:{}},data||{});}
function applyPlace(g,pend,ans){
  const st=pend.st,d=pend.data;
  if(ans.done){return finishCont(g,d.cont,d.data,st);}
  const id=ans.c;
  if(st.mode==='add')addInf(g,id,st.side,st.amt,st.why||'evento');else remInf(g,id,st.side,st.all?99:st.amt,st.why||'evento');
  st.done[id]=(st.done[id]||0)+1;
  st.n-=1;
  placeNext(g,pend.p,st,d.cont,d.data);
}

/* ---------- selección simple ---------- */
function pickCountry(g,p,filter,cont,data,opts){
  const t=flist(g,filter);
  if(t.length===0){return K[cont](g,{c:null},data||{});}
  if(t.length===1&&!(opts&&opts.always)){return K[cont](g,{c:t[0]},data||{});}
  ask(g,p,Object.assign({k:'country',t:t},opts||{}),cont,data);
}
function pickChoice(g,p,opts,cont,data,label){
  ask(g,p,{k:'choice',o:opts,label:label||''},cont,data);
}
function pickCard(g,p,list,cont,data,opts){
  if(list.length===0){return K[cont](g,{c:null},data||{});}
  ask(g,p,Object.assign({k:'card',t:list},opts||{}),cont,data);
}
TS.pickCountry=pickCountry;TS.pickChoice=pickChoice;TS.pickCard=pickCard;TS.placeStart=placeStart;

/* ---------- Operaciones ---------- */
// sesión: {side,card,pts,bonus:{R,pts}|null,modes,mode,free,regions,coupRegions,realRegions,noMil,fixed}
function sessInRegion(sess,id){
  if(!sess.bonus)return false;const c=C[id];
  return sess.bonus.R==='AS'?c.reg==='AS':(c.reg==='AS'&&c.sea);
}
function sessAvail(g,sess,id){ // puntos disponibles para actuar en id
  let p=sess.pts;
  if(sess.bonus&&!sess.bonus.broken&&sessInRegion(sess,id))p+=sess.bonus.pts;
  return p;
}
function regionBlocked(g,id){
  const r=C[id].reg,d=g.defcon;
  if(d<=4&&r==='EU')return true;if(d<=3&&r==='AS')return true;if(d<=2&&r==='ME')return true;return false;
}
function coupOK(g,s,id,sess){
  const c=C[id];
  if(inf(g,id,opp(s))<1)return false;
  if(!sess.free&&regionBlocked(g,id))return false;
  if(sess.regions&&sess.regions.indexOf(c.reg)<0)return false;
  if(sess.ids&&sess.ids.indexOf(id)<0)return false;
  if(s==='USSR'&&g.fl.reformer&&c.reg==='EU')return false;
  if(s==='USSR'&&protectedByUS(g,id))return false;
  return true;
}
function protectedByUS(g,id){ // NATO / Pacto Japón
  const c=C[id];
  if(id==='japan'&&g.fl.usjapan)return true;
  if(c.reg==='EU'&&g.fl.nato&&ctl(g,id)==='US'){
    if(id==='france'&&g.fl.degaulle)return false;
    if(id==='wgermany'&&g.fl.willy)return false;
    return true;
  }return false;
}
function realignOK(g,s,id,sess){
  const c=C[id];
  if(inf(g,id,opp(s))<1)return false;
  if(!sess.free&&!house(g,'realFree')&&regionBlocked(g,id))return false; // opcional del diseñador: sin restricción de DEFCON
  if(sess.mix&&sess.touched&&sess.touched.indexOf(id)>=0)return false; // opcional: no realinear donde se colocó influencia esta ronda
  if(sess.regions&&sess.regions.indexOf(c.reg)<0)return false;
  if(s==='USSR'&&protectedByUS(g,id))return false;
  return true;
}
function infOK(g,s,id,sess){
  const c=C[id];
  if(sess.mix&&sess.realigned&&sess.realigned.indexOf(id)>=0)return false; // opcional: no colocar donde se realineó esta ronda
  if(s==='USSR'&&g.tf.chernobyl&&c.reg===g.tf.chernobyl)return false;
  if(sess.regions&&sess.regions.indexOf(c.reg)<0)return false;
  const cost=ctl(g,id)===opp(s)?2:1;
  if(sessAvail(g,sess,id)<cost)return false;
  // adyacencia a influencia amiga al inicio de la ronda o a la superpotencia
  const snap=g.snap[si(s)];
  if(adjSuper(id,s))return true;
  if(snap[id])return true;
  for(const a of c.adj)if(snap[a])return true;
  return false;
}
function opsTargets(g,sess){
  const s=sess.side,out=[];
  for(const id of IDS){
    if(sess.mode==='inf'){if(infOK(g,s,id,sess))out.push(id);}
    else if(sess.mode==='real'){if(sessAvail(g,sess,id)>=1&&realignOK(g,s,id,sess))out.push(id);}
    else if(sess.mode==='coup'){if(coupOK(g,s,id,sess))out.push(id);}
  }
  if(sess.mode==='inf'&&s==='USSR'&&g.ccw&&!g.ccw.done&&infOK(g,s,'ccw',sess))out.push('ccw');
  return out;
}
function modeHasTargets(g,sess,m){
  const t=Object.assign({},sess,{mode:m});
  /* FAQ v5 #40: con la Crisis de los Misiles en contra el golpe SÍ se puede iniciar (y pierdes al instante); no se oculta la opción */
  if(m==='coup'&&sess.side==='US'&&false)return false;
  return opsTargets(g,t).length>0;
}
TS.opsTargets=opsTargets;TS.modeHasTargets=modeHasTargets;

function startOps(g,sess,cont,data){
  if(sess.side!==g.phasing)setupSnap(g,sess.side); /* Oráculo 2: operaciones de un evento realizadas por el jugador que NO está en fase (CIA Created, Lone Gunman, Grain Sales…): 6.1.1 cuenta la influencia amiga al empezar esas operaciones */
  g.ops=sess;sess.spent=0;sess.touched=[];sess.realigned=[];
  const modes=(sess.modes||['inf','real','coup']).filter(m=>modeHasTargets(g,sess,m));
  if(house(g,'mixOps')&&modes.indexOf('inf')>=0&&modes.indexOf('real')>=0)sess.mix=true; // opcional: influencia y realineamientos con la misma carta
  if(!sess.mode){
    if(modes.length===0){g.ops=null;log(g,'No hay objetivos legales para las Operaciones',{k:'info'});return cont&&K[cont](g,{},data||{});}
    if(modes.length===1){sess.mode=modes[0];}
    else{ask(g,sess.side,{k:'opsmode',o:modes},'_opsmode',{cont:cont,data:data});return;}
  }
  opsNext(g,cont,data);
}
K._opsmode=function(g,ans,d){const sess=g.ops;sess.mode=ans.m;opsNext(g,d.cont,d.data);};
function opsNext(g,cont,data){
  const sess=g.ops;
  if(!sess||g.over){g.ops=null;return;}
  const done=()=>{
    const sess=g.ops;g.ops=null;
    if(cont)K[cont](g,{},data||{});
  };
  if(sess.mode==='inf'||sess.mode==='real'){
    if(sess.pts<=0&&!(sess.bonus&&!sess.bonus.broken&&sess.bonus.pts>0)){return done();}
    const t=opsTargets(g,sess);
    if(t.length===0){return done();}
    let sw=null;if(sess.mix){const om=sess.mode==='inf'?'real':'inf';if(modeHasTargets(g,sess,om))sw=om;}
    ask(g,sess.side,{k:'ops',t:t,mode:sess.mode,sw:sw,can_done:sess.spent>0||!!sess.optional},'_opsact',{cont:cont,data:data});
  }else if(sess.mode==='coup'){
    const t=opsTargets(g,sess);
    if(sess.spent>0||t.length===0){return done();}
    ask(g,sess.side,{k:'ops',t:t,mode:'coup',can_done:!!sess.optional},'_opsact',{cont:cont,data:data});
  }else done();
}
K._opsact=function(g,ans,d){
  const sess=g.ops,s=sess.side;
  if(ans.done){g.ops=null;return d.cont&&K[d.cont](g,{},d.data||{});}
  if(ans.sw){sess.mode=sess.mode==='inf'?'real':'inf';return opsNext(g,d.cont,d.data);}
  const id=ans.c;
  if(sess.mode==='inf'){
    const cost=ctl(g,id)===opp(s)?2:1;
    useOps(g,sess,id,cost);
    addInf(g,id,s,1,'ops');sess.touched.push(id);
    if(id==='ccw')ccwCheck(g);
    log(g,(s==='US'?'EEUU':'URSS')+' coloca influencia en '+C[id].es,{k:'inf',c:id});
  }else if(sess.mode==='real'){
    useOps(g,sess,id,1);
    doRealign(g,s,id,sess);
    if(sess.lockRegion&&!sess.locked){sess.locked=true;sess.regions=[C[id].reg];}
  }else if(sess.mode==='coup'){
    const pts=sessAvail(g,sess,id);
    useOps(g,sess,id,sess.pts+(sess.bonus&&!sess.bonus.broken&&sessInRegion(sess,id)?sess.bonus.pts:0)>0?pts:pts,true);
    doCoup(g,s,id,sess,pts);
  }
  if(g.over){g.ops=null;return;}
  opsNext(g,d.cont,d.data);
};
function ccwCheck(g){
  if(!g.ccw||g.ccw.done||g.inf.ccw[1]<3)return;
  g.ccw.done=true;g.inf.ccw=[0,0];g.china={holder:'USSR',up:true};
  log(g,'Guerra Civil China: la URSS controla el espacio. Recibe la carta de China boca arriba y se levantan las restricciones',{k:'event'});
}
function useOps(g,sess,id,cost,all){
  const inR=sess.bonus&&!sess.bonus.broken&&sessInRegion(sess,id);
  // el bonus solo cuenta si TODAS las acciones se hacen en la región
  if(sess.bonus&&!inR)sess.bonus.broken=true;
  if(all){sess.pts=0;if(sess.bonus)sess.bonus.pts=0;sess.spent++;return;}
  if(sess.pts>=cost){sess.pts-=cost;}
  else if(inR){const r=cost-sess.pts;sess.pts=0;sess.bonus.pts-=r;}
  sess.spent++;
}
function rollMods(g,s,id){
  let m=adjCtl(g,id,s);
  if(inf(g,id,s)>inf(g,id,opp(s)))m++;
  return m;
}
function doRealign(g,s,id,sess){
  const o=opp(s);
  if(sess){(sess.realigned=sess.realigned||[]).push(id);}
  let a=roll(g),b=roll(g);
  let ma=rollMods(g,s,id),mb=rollMods(g,o,id);
  if(s==='US'&&g.tf.irancontra)ma--;
  if(o==='US'&&g.tf.irancontra)mb--;
  // el que realinea: s ; el defensor: o
  // el jugador con más influencia obtiene +1 (ya incluido en rollMods)
  const ra=a+ma,rb=b+mb;
  let msg=C[id].es+': realineamiento '+(s==='US'?'EEUU':'URSS')+' '+a+(ma?(ma>0?'+':'')+ma:'')+'='+ra+' vs '+(o==='US'?'EEUU':'URSS')+' '+b+(mb?(mb>0?'+':'')+mb:'')+'='+rb;
  if(ra>rb){const n=remInf(g,id,o,ra-rb,'realineamiento');msg+=' → '+(s==='US'?'EEUU':'URSS')+' elimina '+n;}
  else if(rb>ra){if(house(g,'realSafe'))msg+=' → sin efecto (el jugador en fase no pierde influencia)';else{const n=remInf(g,id,s,rb-ra,'realineamiento');msg+=' → '+(o==='US'?'EEUU':'URSS')+' elimina '+n+' de '+(s==='US'?'EEUU':'URSS');}}
  else msg+=' → empate';
  rec(g,{k:'real',c:id,r:[ra,rb]});
  log(g,msg,{k:'real',c:id});
}
function doCoup(g,s,id,sess,pts){
  const o=opp(s),c=C[id];
  let mod=0;
  if(g.tf.lads){const lc=g.tf.lads;if(c.reg==='CA'||c.reg==='SA')mod+=(lc===s?1:-1);}
  if(g.tf.salt)mod-=1;
  const d=roll(g);
  const tot=d+pts+mod;
  const need=c.st*2;
  if(!sess.free&&!sess.noMil){addMil(g,s,pts);}
  if(g.tf.cmc===s){end(g,o,'Golpe de Estado durante la Crisis de los Misiles');return;}
  if(c.bg&&!(s==='US'&&g.tf.nsubs)){degrade(g,1);if(g.over)return;}
  else if(c.bg&&s==='US'&&g.tf.nsubs){log(g,'Nuclear Subs: sin efecto sobre el DEFCON',{k:'info'});}
  let msg='Golpe en '+c.es+' ('+(s==='US'?'EEUU':'URSS')+'): dado '+d+' + '+pts+(mod?(mod>0?' +':' ')+mod:'')+' = '+tot+' vs '+need;
  if(tot>need){
    const diff=tot-need;const rem=remInf(g,id,o,diff,'golpe');
    const add=diff-rem;if(add>0)addInf(g,id,s,add,'golpe');
    msg+=' → éxito: elimina '+rem+(add>0?' y añade '+add:'');
  }else msg+=' → fracaso';
  rec(g,{k:'coup',c:id,t:tot,need:need,ok:tot>need});
  log(g,msg,{k:'coup',c:id});
}

/* ---------- Carrera espacial ---------- */
function spaceMove(g,s,n,opt){
  for(let i=0;i<n;i++){
    if(g.space[s]>=8)break;
    g.space[s]++;const b=SPACE[g.space[s]];
    const first=g.space[opp(s)]<g.space[s];
    if(b.vp&&!(opt&&opt.skipVp&&i<n-1)){vpGain(g,s,first?b.vp[0]:b.vp[1],'Carrera Espacial: '+b.n);}
    log(g,(s==='US'?'EEUU':'URSS')+' avanza en la Carrera Espacial: '+b.n,{k:'space'});
    rec(g,{k:'space',n:g.space[s]});
  }
}
TS.spaceMove=spaceMove;
function spaceCan(g,s,id){
  if(g.space[s]>=8)return false;
  const lim=spaceAb(g,s,'cards2')?2:1;
  if(g.spaceUsed[s]>=lim)return false;
  const b=SPACE[g.space[s]+1];
  return opsOf(g,s,id)>=b.ops&&CARDS[id].ops>0;
}
function spaceTry(g,s,id){
  g.spaceUsed[s]++;
  if(house(g,'spaceDump')){pickChoice(g,s,[{i:1,l:'Tirar el dado para avanzar'},{i:0,l:'Solo descartar (sin tirar)'}],'_spaceRoll',{s:s},'Carrera espacial (regla opcional): ¿tiras el dado?');return;}
  spaceRoll(g,s);
}
K._spaceRoll=function(g,ans,d){if(ans.i===1)spaceRoll(g,d.s);else log(g,(d.s==='US'?'EEUU':'URSS')+' descarta la carta sin tirar el dado',{k:'space'});};
function spaceRoll(g,s){
  const b=SPACE[g.space[s]+1];const d=roll(g);
  log(g,(s==='US'?'EEUU':'URSS')+' intenta la Carrera Espacial: dado '+d+(d<=b.roll?' (éxito)':' (fracaso)'),{k:'space'});
  if(d<=b.roll)spaceMove(g,s,1);
}

/* ---------- Puntuación regional ---------- */
function regionCountries(reg,sea){return IDS.filter(id=>C[id].reg===reg);}
function regionStatus(g,reg,opts){
  opts=opts||{};
  const out={US:{n:0,bg:0,adj:0},USSR:{n:0,bg:0,adj:0},bgTotal:0,excl:opts.excl||null};
  const lst=regionCountries(reg);
  for(const id of lst){
    if(opts.excl===id)continue;
    const c=C[id];let isbg=c.bg||(reg==='AS'&&id==='taiwan'&&g.fl.formosan&&ctl(g,'taiwan')==='US');
    if(isbg)out.bgTotal++;
    const x=ctl(g,id);if(!x)continue;
    out[x].n++;if(isbg)out[x].bg++;
    if((x==='US'&&c.suAdj)||(x==='USSR'&&c.usAdj))out[x].adj++;
  }
  const sc=SCORE[reg];
  for(const s of ['US','USSR']){
    const o=opp(s),A=out[s],B=out[o];
    let lvl=0;
    if(A.n>=1)lvl=1;
    if(A.n>B.n&&A.bg>B.bg&&A.n>A.bg&&A.bg>=1)lvl=2;
    if(A.n>B.n&&A.bg===out.bgTotal&&out.bgTotal>0)lvl=3;
    out[s].lvl=lvl;
    let v=lvl?sc[lvl-1]:0;
    if(lvl===3&&reg==='EU')v=0;
    out[s].vp=(lvl?v+A.bg+A.adj:0);
    if(!lvl)out[s].vp=0;
  }
  out.euWin=(reg==='EU')?(out.US.lvl===3?'US':out.USSR.lvl===3?'USSR':null):null;
  return out;
}
TS.regionStatus=regionStatus;
function scoreRegion(g,reg,opts){
  opts=opts||{};
  const st=regionStatus(g,reg,{excl:opts.excl});
  const net=st.US.vp-st.USSR.vp;
  log(g,'Puntuación '+REGN[reg]+': EEUU '+st.US.vp+' / URSS '+st.USSR.vp,{k:'score',reg:reg});
  rec(g,{k:'score',reg:reg,us:st.US.vp,ussr:st.USSR.vp});
  if(net>0)vpGain(g,'US',net,'puntuación '+REGN[reg]);else if(net<0)vpGain(g,'USSR',-net,'puntuación '+REGN[reg]);
  return st;
}
function scoreSEA(g){
  let u=0,r=0;const ids=['burma','laos','vietnam','malaysia','indonesia','philippines','thailand'];
  for(const id of ids){const x=ctl(g,id);const v=id==='thailand'?2:1;if(x==='US')u+=v;else if(x==='USSR')r+=v;}
  log(g,'Puntuación Sudeste Asiático: EEUU '+u+' / URSS '+r,{k:'score',reg:'SEA'});
  rec(g,{k:'score',reg:'SEA',us:u,ussr:r});
  if(u>r)vpGain(g,'US',u-r,'Sudeste Asiático');else if(r>u)vpGain(g,'USSR',r-u,'Sudeste Asiático');
}
// puntuación con posibilidad de Shuttle Diplomacy; cont(g) al terminar
function scoreWithShuttle(g,reg,cont,final){
  const doIt=(excl)=>{
    const st=scoreRegion(g,reg,{excl:excl});
    if(reg==='EU'&&st.euWin){end(g,st.euWin,'Control de Europa');return;}
    cont&&cont(g);
  };
  if(!final&&g.fl.shuttle&&(reg==='AS'||reg==='ME')){
    const cand=IDS.filter(id=>C[id].reg===reg&&C[id].bg&&ctl(g,id)==='USSR');
    g.fl.shuttle=false;discardShuttle(g);
    if(cand.length===0){log(g,'Shuttle Diplomacy: sin países de batalla de la URSS',{k:'info'});return doIt(null);}
    log(g,'Shuttle Diplomacy se aplica a la puntuación',{k:'info'});
    pickCountry(g,'US',{ids:cand},'_shuttle',{reg:reg},{label:'Shuttle Diplomacy: elige un país de batalla de la URSS que no cuente',always:true});
    g._shuttleCont=true;
    K._shuttleCont=cont;
    return;
  }
  doIt(null);
}
K._shuttle=function(g,ans,d){
  const reg=d.reg;const st=scoreRegion(g,reg,{excl:ans.c});
  if(reg==='EU'&&st.euWin){end(g,st.euWin,'Control de Europa');return;}
  const c=K._shuttleCont;K._shuttleCont=null;c&&c(g);
};
function discardShuttle(g){const i=g.effects.indexOf(73);if(i>=0)g.effects.splice(i,1);g.discard.push(73);}
TS.scoreRegion=scoreRegion;TS.scoreSEA=scoreSEA;

/* ---------- Guerras ---------- */
function warRoll(g,s,target,o){ // o:{need,vp,mil,extra}
  const op=opp(s);let mod=0;
  for(const a of C[target].adj)if(ctl(g,a)===op)mod++;
  if(adjSuper(target,op))mod++;
  mod+=(o.extra||0);
  const d=roll(g);const tot=d-mod;
  addMil(g,s,o.mil);
  let msg='Guerra en '+C[target].es+': dado '+d+(mod?' −'+mod:'')+' = '+tot+' (necesita '+o.need+'+)';
  if(tot>=o.need){
    msg+=' → victoria de '+(s==='US'?'EEUU':'URSS');
    const n=inf(g,target,op);remInf(g,target,op,n,'guerra');addInf(g,target,s,n,'guerra');
    vpGain(g,s,o.vp,'guerra');
  }else msg+=' → fracaso';
  rec(g,{k:'war',c:target,ok:tot>=o.need,side:s});
  log(g,msg,{k:'war',c:target});
}
TS.warRoll=warRoll;

/* ---------- Eventos: ejecución ---------- */
function canEvent(g,id,s){
  if(g.ccw&&!g.ccw.done&&((s==='USSR'&&(id===31||id===58))||(s==='US'&&id===35)))return false;
  const f=EVCAN[id];return f?!!f(g,s):true;
}
function runEvent(g,id,s){ // s = bando beneficiado / actor
  g.curEvent=id;
  log(g,'Evento: '+CARDS[id].name,{k:'event',card:id});
  const f=EV[id];if(f)f(g,s);
}
TS.runEvent=runEvent;TS.canEvent=canEvent;

/* ---------- Jugada de carta ---------- */
// modos: e (evento), inf, real, coup, space
function legalModes(g,s,id,only){
  const c=CARDS[id];const out=[];
  const isChina=id===6;
  if(c.scoring){out.push('e');return out;}
  const owner=c.side===s||c.side==='N';
  if(!isChina&&owner){
    if(id===32){ // UN Intervention: necesita una carta con evento del rival
      const ok=g.hands[s].some(x=>x!==32&&CARDS[x].side===opp(s)&&!CARDS[x].scoring);
      if(ok&&!g.headline)out.push('e');
    }else if(id===103&&s==='US'){/* Defectors solo en titulares */}
    else out.push('e');
  }
  if(g.headline){
    /* Oráculo 5 (reglas 4.5.C + FAQ #67): en titulares un evento robado con Grain Sales se juega SIEMPRE como evento, también el del rival
       («Players must create a Headline event, regardless of whether the event helps them or their opponent»); no China ni UN Intervention */
    if(isChina)return [];
    const hm=id===32?[]:['e'];
    if(c.ops>0&&!c.scoring&&spaceCan(g,s,id))hm.push('space'); /* FAQ #67: la carta de Grain Sales también puede ir a la Carrera Espacial en titulares si sus ops lo permiten (6.4.1) */
    return hm;
  }
  if(c.ops>0){
    const ops=opsOf(g,s,id);
    const base={side:s,pts:ops,modes:['inf','real','coup'],bonus:null};
    if(isChina)base.bonus={R:'AS',pts:1};
    if(s==='USSR'&&g.tf.vietnam&&!isChina)base.bonus={R:'SEA',pts:1};
    if(s==='USSR'&&g.tf.vietnam&&isChina)base.bonus={R:'AS',pts:1};
    for(const m of ['inf','real','coup'])if(modeHasTargets(g,base,m))out.push(m);
    if(spaceCan(g,s,id))out.push('space');
  }
  return out;
}
TS.legalModes=legalModes;

function playOptions(g,s,only){
  const out=[];
  let hand=g.hands[s].slice();
  if(g.china.holder===s&&g.china.up&&!g.tf.noChina[si(s)])hand.push(6);
  const sc=scoringIn(g,s);
  const left=roundsLeft(g,s);
  const mustScore=sc>0&&sc>=left&&!only;
  // FAQ 5.0: jugar las cartas de puntuación tiene precedencia sobre Missile Envy
  const forced=!mustScore&&g.envy[si(s)]&&hand.indexOf(g.envy[si(s)])>=0?g.envy[si(s)]:null;
  for(const id of hand){
    if(only&&id!==only)continue;
    if(forced&&id!==forced)continue;
    if(mustScore&&!CARDS[id].scoring)continue;
    if(id===6&&sc>0&&sc>=left)continue;
    let modes=legalModes(g,s,id,only);
    if(forced)modes=modes.filter(m=>m!=='e');
    for(const m of modes)out.push({c:id,m:m});
  }
  return out;
}
TS.playOptions=playOptions;

// Tras ejecutar: coloca la carta donde corresponde
function disposeCard(g,id,s,how){ // how: 'ev' | 'ops' | 'space'
  if(id===6){return;}
  const c=CARDS[id];
  if(how==='ev'&&c.rm){
    if(c.perm){g.effects.push(id);}else removeCard(g,id);
  }else if(how==='ev'&&c.perm&&!c.rm){ // Shuttle
    if(id===73&&g.fl.shuttle){g.effects.push(id);}else discardCard(g,id);
  }else discardCard(g,id);
}

TS.doPlay=function(g,s,id,m,ctx){
  ctx=ctx||{};
  const c=CARDS[id];g.curCard=id;
  g.phasing=ctx.phasing||g.phasing;
  // WWBY
  if(g.fl.wwby&&s==='US'&&!ctx.noWwby){
    if(!(id===32&&m==='e')){vpGain(g,'USSR',3,'We Will Bury You');}
    g.fl.wwby=false;
  }
  if(id!==6&&!ctx.fromTrap)takeFromHand(g,s,id);
  if(g.envy[si(s)]===id)g.envy[si(s)]=0;
  log(g,(s==='US'?'EEUU':'URSS')+' juega '+c.name+' como '+({e:'evento',inf:'influencia',real:'realineamiento',coup:'golpe de estado',space:'Carrera Espacial'}[m]),{k:'play',card:id,mode:m});
  rec(g,{k:'play',m:m,card:id,side:s});
  // China Card
  if(id===6){
    if(g.china.holder!==s)g.china.holder=s;
    g.china.holder=opp(s);g.china.up=false;
    if(s==='US'&&g.fl.formosan){g.fl.formosan=false;const i=g.effects.indexOf(35);if(i>=0){g.effects.splice(i,1);g.removed.push(35);}log(g,'Formosan Resolution cancelada',{k:'info'});}
  }
  if(g.over)return;
  // Flower Power: el jugador de EEUU juega una carta de guerra
  if(c.war&&s==='US'&&m!=='space'&&g.fl.flowerPower&&!g.fl.evilEmpire&&(id!==13||!g.fl.campDavid)){vpGain(g,'USSR',2,'Flower Power');}
  if(m==='space'){
    spaceTry(g,s,id);discardCard(g,id);
    if(!ctx.extra)later(g,'afterAction',{s:s});
    return;
  }
  if(m==='e'){
    if(id===32){ // UN Intervention
      const list=g.hands[s].filter(x=>x!==32&&CARDS[x].side===opp(s)&&!CARDS[x].scoring);
      pickCard(g,s,list,'_un',{s:s,ctx:ctx},{label:'UN Intervention: elige la carta con evento del rival que se cancelará'});
      return;
    }
    const sideEv=c.side==='N'?s:c.side;
    if(!ctx.extra)g.phasing=s;
    const occurred=canEvent(g,id,sideEv);
    if(!ctx.extra&&!ctx.headline)later(g,'afterAction',{s:s});
    later(g,'dispose',{id:id,s:s,how:occurred?'ev':'nev'});
    if(occurred){
      runEvent(g,id,sideEv);
    }
    return;
  }
  // operaciones
  const ops=opsOf(g,s,id);
  const sess={side:s,card:id,pts:ops,modes:['inf','real','coup'],mode:m,bonus:null};
  if(id===6)sess.bonus={R:'AS',pts:1};
  if(s==='USSR'&&g.tf.vietnam)sess.bonus={R:id===6?'AS':'SEA',pts:1};
  if(s==='USSR'&&g.tf.vietnam&&id===6)sess.bonus={R:'AS',pts:1};
  const trig=(c.side===opp(s))&&canEvent(g,id,c.side);
  if(!ctx.extra)later(g,'afterAction',{s:s});
  later(g,'dispose',{id:id,s:s,how:trig?'ev':'ops'});
  if(trig){
    pickChoice(g,s,[{i:0,l:'Evento del rival primero, luego Operaciones'},{i:1,l:'Operaciones primero, luego evento del rival'}],'_order',{s:s,id:id,sess:sess,card:id},'Esta carta activa un evento del rival');
  }else{
    startOps(g,sess,null,null);
  }
};
K._un=function(g,ans,d){
  const s=d.s,x=ans.c;
  if(!x){discardCard(g,32);later(g,'afterAction',{s:s});return;}
  takeFromHand(g,s,x);discardCard(g,x);
  log(g,'UN Intervention cancela el evento de '+CARDS[x].name,{k:'event',card:32});
  if(g.tf.u2&&s==='US'){vpGain(g,'USSR',1,'U2 Incident');}
  g.fl.wwby=false;
  discardCard(g,32);
  const ops=opsOf(g,s,x);
  const sess={side:s,card:x,pts:ops,modes:['inf','real','coup'],mode:null,bonus:null};
  if(s==='USSR'&&g.tf.vietnam)sess.bonus={R:'SEA',pts:1};
  if(!d.ctx.extra)later(g,'afterAction',{s:s});
  startOps(g,sess,null,null);
};
K._order=function(g,ans,d){
  const s=d.s,id=d.id;const evFirst=ans.i===0;
  const sideEv=CARDS[id].side;
  if(evFirst){
    later(g,'startOps',{sess:d.sess});
    runEvent(g,id,sideEv);
  }else{
    later(g,'runEv',{id:id,side:sideEv,s:s,ph:g.phasing});
    startOps(g,d.sess,null,null);
  }
};
TASK.startOps=function(g,a){startOps(g,a.sess,null,null);};
TASK.runEv=function(g,a){g.phasing=a.ph||a.s; /* Oráculo 2: una jugada extra (Grain Sales) no cambia al jugador en fase */ runEvent(g,a.id,a.side);};
TASK.dispose=function(g,a){
  const id=a.id,s=a.s;
  if(g.keep===id){g.keep=0;return;}
  if(id===49&&(g.hands.US.indexOf(49)>=0||g.hands.USSR.indexOf(49)>=0))return; /* Oráculo 2: Missile Envy ya está en una mano (robada y vuelta a jugar vía Grain Sales): no se duplica en el descarte */
  if(a.how==='ev'){disposeCard(g,id,s,'ev');if(CARDS[id].rm&&!CARDS[id].perm){}}
  else if(a.how==='nev'){discardCard(g,id);}
  else disposeCard(g,id,s,'ops');
};

/* ---------- Tareas de flujo ---------- */
TASK.afterAction=function(g,a){
  const s=a.s;
  g.arDone[s]++;
  // NORAD
  if(g.fl.norad&&g.defTo2&&ctl(g,'canada')==='US'){
    g.defTo2=false;
    later(g,'next',{});
    pickCountry(g,'US',{has:'US'},'_norad',{});
    return;
  }
  g.defTo2=false;
  later(g,'next',{});
};
K._norad=function(g,ans){if(ans.c){addInf(g,ans.c,'US',1,'NORAD');log(g,'NORAD: +1 influencia de EEUU en '+C[ans.c].es,{k:'event',card:106});}};
TASK.next=function(g){ // siguiente ronda de acción
  g.ar=g.ar||0;
  advanceRound(g);
};

function setupSnap(g,s){
  const sn={};for(const id of IDS)if(g.inf[id][si(s)]>0)sn[id]=1;g.snap[si(s)]=sn;
}
function advanceRound(g){
  // orden: ronda r: URSS luego EEUU
  while(true){
    if(g.turnSide===null||g.turnSide===undefined){g.turnSide='USSR';g.ar=1;}
    const s=g.turnSide;
    const maxR=Math.max(g.rounds.US,g.rounds.USSR);
    if(g.ar>maxR){return pushTask(g,'endTurn');}
    // ¿le toca jugar a s?
    const mine=g.arDone[s]<g.rounds[s];
    const nextSide=()=>{if(g.turnSide==='USSR'){g.turnSide='US';}else{g.turnSide='USSR';g.ar++;}};
    if(!mine){nextSide();continue;}
    const hasPlay=g.hands[s].length>0||(g.china.holder===s&&g.china.up&&!g.tf.noChina[si(s)]);
    if(!hasPlay){g.arDone[s]=g.rounds[s];log(g,(s==='US'?'EEUU':'URSS')+' no tiene cartas y pasa',{k:'info'});nextSide();continue;}
    nextSide();
    return startAction(g,s);
  }
}
function startAction(g,s){
  g.phasing=s;g.seq++;setupSnap(g,s);g.curCard=0;
  const trapKey=s==='US'?'quagmire':'beartrap';
  if(g.fl[trapKey]){
    // atrapado
    const scN=scoringIn(g,s);const mustSc=scN>0&&scN>=roundsLeft(g,s); // la puntuación tiene precedencia (FAQ)
    const opts=mustSc?[]:g.hands[s].filter(id=>!CARDS[id].scoring&&opsOf(g,s,id)>=2);
    const forced=mustSc?0:g.envy[si(s)];
    let list=opts;if(forced&&g.hands[s].indexOf(forced)>=0)list=opts.filter(x=>x===forced);
    if(g.fl.wwby&&s==='US'){vpGain(g,'USSR',3,'We Will Bury You');g.fl.wwby=false;}
    if(list.length>0){
      ask(g,s,{k:'trap',t:list,name:s==='US'?'Quagmire':'Bear Trap'},'_trap',{s:s});return;
    }
    // sin cartas válidas: solo puede jugar cartas de puntuación
    const sc=g.hands[s].filter(id=>CARDS[id].scoring);
    if(sc.length===0){g.arDone[s]++;log(g,(s==='US'?'EEUU':'URSS')+' no puede jugar (atrapado)',{k:'info'});return pushTask(g,'next');}
    ask(g,s,{k:'play',t:sc.map(c=>({c:c,m:'e'}))},'_playAnswer',{s:s});return;
  }
  const opts=playOptions(g,s);
  if(g.cmcFix){}
  const extras=[];
  if(g.tf.cmc){const can=s==='USSR'?inf(g,'cuba','USSR')>=2:(inf(g,'wgermany','US')>=2||inf(g,'turkey','US')>=2);if(can)extras.push({k:'cmc'});}
  if(opts.length===0&&extras.length===0){g.arDone[s]++;return pushTask(g,'next');}
  ask(g,s,{k:'play',t:opts,x:extras},'_playAnswer',{s:s});
}
K._trap=function(g,ans,d){
  const s=d.s,id=ans.c;takeFromHand(g,s,id);discardCard(g,id);
  if(g.envy[si(s)]===id)g.envy[si(s)]=0;
  log(g,(s==='US'?'EEUU':'URSS')+' descarta '+CARDS[id].name+' ('+(s==='US'?'Quagmire':'Bear Trap')+')',{k:'play',card:id,mode:'trap'});
  const d6=roll(g);
  if(d6<5){g.fl[s==='US'?'quagmire':'beartrap']=false;log(g,'Dado '+d6+': se libra de '+(s==='US'?'Quagmire':'Bear Trap'),{k:'info'});
    const k=s==='US'?42:44;const i=g.effects.indexOf(k);if(i>=0){g.effects.splice(i,1);g.removed.push(k);}} /* Oráculo 2: Quagmire/Bear Trap llevan asterisco: al librarse salen del juego (no desaparecen sin más) */
  else log(g,'Dado '+d6+': sigue atrapado',{k:'info'});
  g.arDone[s]++;pushTask(g,'afterAction2',{s:s});
};
TASK.afterAction2=function(g,a){later(g,'next',{});};
K._playAnswer=function(g,ans,d){
  const s=d.s;
  if(ans.k==='cmc'){ // cancelar Crisis de los Misiles
    if(s==='USSR'){remInf(g,'cuba','USSR',2,'CMC');}
    else{const id=inf(g,'wgermany','US')>=2?'wgermany':'turkey';remInf(g,id,'US',2,'CMC');}
    g.tf.cmc=null;g.tf.cmcBy=null;log(g,'Crisis de los Misiles cancelada',{k:'event',card:40});
    return startAction(g,s); // vuelve a elegir (misma ronda)
  }
  g.arStart=false;
  TS.doPlay(g,s,ans.c,ans.m,{});
};

/* ---------- Flujo de turno ---------- */
TASK.start=function(g){ // preparación inicial
  g.phase='setup';
  setupPlace(g);
};
function setupPlace(g){
  g.phasing='USSR';
  placeStart(g,'USSR',{side:'USSR',mode:'add',n:6,cap:6,amt:1,filter:{reg:['EU'],sub:'E'},label:'Coloca 6 puntos de influencia URSS en Europa del Este (alineación inicial)',free:true},'_setupU',{});
}
K._setupU=function(g){
  g.phasing='US';
  placeStart(g,'US',{side:'US',mode:'add',n:7,cap:7,amt:1,filter:{reg:['EU'],sub:'W'},label:'Coloca 7 puntos de influencia EEUU en Europa Occidental (alineación inicial)',free:true},'_setupDone',{});
};
K._setupDone=function(g){
  const b=g.opts.bid;
  if(b&&b.n>0&&!g._bidDone){g._bidDone=true;g.phasing=b.side;
    placeStart(g,b.side,{side:b.side,mode:'add',n:b.n,amt:1,filter:{has:b.side},bonusCap:true,label:'Puja de torneo: coloca '+b.n+' puntos de influencia extra donde ya tengas influencia (máx. control + 2)',free:true},'_setupDone',{});return;}
  g.moves=[];g.seq=0;pushTask(g,'turnStart');};
TASK.turnStart=function(g){
  g.phase='turn';g.tf=newTF();g.spaceUsed={US:0,USSR:0};g.arDone={US:0,USSR:0};
  g.turnSide=null;g.ar=1;g.defTo2=false;g.headline=false;
  log(g,'— Turno '+g.turn+' —',{k:'turn'});
  if(g.defcon<5&&!g.noDefUp){setDefcon(g,g.defcon+1);}
  g.noDefUp=false;
  // robar
  const hs=handSize(g);
  {const nd={USSR:hs-g.hands.USSR.length,US:hs-g.hands.US.length};while(nd.USSR>0||nd.US>0){for(const s of ['USSR','US'])if(nd[s]>0){if(!draw(g,s,1)){nd.USSR=nd.US=0;break;}nd[s]--;}}} /* 11.1.3: reparto alterno, la URSS primero */
  g.rounds={US:(g.turn<=3?6:7),USSR:(g.turn<=3?6:7)};
  for(const s of ['US','USSR'])if(spaceAb(g,s,'ar8'))g.rounds[s]=8;
  pushTask(g,'headline');
};
function newTF(){return {containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false,noChina:[false,false],northSea:false};}
TS.newTF=newTF;
TASK.headline=function(g){
  g.phase='headline';g.headline=true;g.hl={US:null,USSR:null};g.hlRes={};
  // orden de elección
  let first='USSR';
  const usAb=spaceAb(g,'US','headline'),suAb=spaceAb(g,'USSR','headline');
  if(usAb)first='USSR';else if(suAb)first='US'; // el rival del que tiene Man in Earth Orbit elige primero y revela
  g.hlFirst=first;g.hlReveal=(usAb||suAb);
  hlAsk(g,first);
};
function hlAsk(g,s){
  g.phasing=s;
  const opts=g.hands[s].filter(id=>{
    const c=CARDS[id];if(id===6)return false;
    if(id===32)return false;
    return true;
  });
  if(opts.length===0){g.hl[s]=0;return hlNext(g,s);}
  ask(g,s,{k:'headline',t:opts},'_hl',{s:s});
}
K._hl=function(g,ans,d){g.hl[d.s]=ans.c;hlNext(g,d.s);};
function hlNext(g,s){
  if(g.hl.US===null||g.hl.USSR===null){hlAsk(g,opp(s));return;}
  // ambos eligieron: revelar
  const u=g.hl.US,r=g.hl.USSR;
  g.headline=true;
  log(g,'Titulares: EEUU '+(u?CARDS[u].name:'—')+' · URSS '+(r?CARDS[r].name:'—'),{k:'headline',us:u,ussr:r});
  g.hlShown={US:u,USSR:r};
  if(u)takeFromHand(g,'US',u);if(r)takeFromHand(g,'USSR',r); // los titulares ya están sobre la mesa
  const val=id=>id?(CARDS[id].scoring?0:CARDS[id].ops):-1;
  let order;
  const vu=val(u),vr=val(r);
  if(vu>=vr)order=['US','USSR'];else order=['USSR','US'];
  if(u&&r&&CARDS[u].scoring&&CARDS[r].scoring)order=['US','USSR'];
  g.hlOrder=order;
  g.hlCancelUSSR=false;
  if(u===103)g.hlCancelUSSR=true; // Defectors
  pushTask(g,'hlResolve',{i:0});
}
TASK.hlResolve=function(g,a){
  if(g.over)return;
  if(a.i>=2){g.headline=false;g.phase='action';g.hlShown=null;
    // Man in Earth Orbit etc. nada más; comienza la ronda de acción
    for(const s of ['US','USSR'])g.hl[s]=null;
    pushTask(g,'next');return;}
  const s=g.hlOrder[a.i];const id=g.hl[s];
  later(g,'hlResolve',{i:a.i+1});
  if(!id)return;
  g.hlRes=g.hlRes||{};g.hlRes[s]=true;g.phasing=s;g.curCard=id;setupSnap(g,s); /* Oráculo 2: 6.1.1 en los titulares no hay ronda de acción; la influencia amiga cuenta al resolverse el titular, no la de la última ronda del turno anterior */
  takeFromHand(g,s,id);
  if(s==='USSR'&&g.hlCancelUSSR){log(g,'Defectors cancela el titular de la URSS ('+CARDS[id].name+')',{k:'event',card:103});discardCard(g,id);return;}
  const c=CARDS[id];
  if(id===103&&s==='US'){discardCard(g,103);log(g,'Defectors (cancela el titular de la URSS)',{k:'event',card:103});return;}
  if(id===103&&s==='USSR'){log(g,'Defectors como titular: sin efecto',{k:'event',card:103});discardCard(g,id);return;}
  if(c.war&&s==='US'&&g.fl.flowerPower&&!g.fl.evilEmpire&&(id!==13||!g.fl.campDavid))vpGain(g,'USSR',2,'Flower Power');
  const sideEv=c.side==='N'?s:c.side;
  const occ=canEvent(g,id,sideEv);
  later(g,'dispose',{id:id,s:s,how:occ?'ev':'nev'});
  if(id===32){discardCard(g,32);return;}
  if(occ)runEvent(g,id,sideEv);
};
TASK.endTurn=function(g){
  g.phase='end';g.headline=false;
  g.deferWin=true;
  // E. Operaciones militares
  for(const s of ['US','USSR']){
    const req=g.defcon;const miss=Math.max(0,req-g.mil[s]);
    g.milMiss=g.milMiss||{};g.milMiss[s]=miss;
  }
  const mu=g.milMiss.US,mr=g.milMiss.USSR;
  const net=mr-mu; // positivo: la URSS falló más → EEUU gana
  log(g,'Ops militares: EEUU '+g.mil.US+' / URSS '+g.mil.USSR+' (requeridas '+g.defcon+')',{k:'mil'});
  if(net>0)vpGain(g,'US',net,'Ops militares');else if(net<0)vpGain(g,'USSR',-net,'Ops militares');
  g.mil={US:0,USSR:0};
  g.deferWin=false;
  if(house(g,'tour')){const nm=a=>a.length?a.map(i=>CARDS[i].name).join(', '):'ninguna';log(g,'F. Cartas retenidas reveladas — EEUU: '+nm(g.hands.US)+' · URSS: '+nm(g.hands.USSR),{k:'reveal'});}
  // posible victoria por PV (fase E) → F: cartas retenidas
  let cand=null;if(g.vp>=20)cand='US';else if(g.vp<=-20)cand='USSR';
  const us=scoringIn(g,'US'),ru=scoringIn(g,'USSR');
  if(cand){ if(scoringIn(g,cand)>0){end(g,opp(cand),'Retuvo una carta de puntuación');return;} end(g,cand,'20 PV');return; }
  if(us>0&&ru>0){end(g,'US','Ambos retuvieron cartas de puntuación (gana EEUU)');return;}
  if(us>0){end(g,'USSR','EEUU retuvo una carta de puntuación');return;}
  if(ru>0){end(g,'US','La URSS retuvo una carta de puntuación');return;}
  // G. China
  if(!g.china.up){g.china.up=true;}
  // H./I.
  if(g.turn>=10){return finalScoring(g);}
  g.turn++;
  // descartes de habilidades
  if(g.turn===4){for(const id of Object.keys(CARDS).map(Number))if(CARDS[id].era==='M'&&(!CARDS[id].opt||g.opts.optional))g.deck.push(id);shuffle(g,g.deck);log(g,'Se añaden las cartas de Guerra Media al mazo',{k:'info'});}
  if(g.turn===8){for(const id of Object.keys(CARDS).map(Number))if(CARDS[id].era==='L')g.deck.push(id);shuffle(g,g.deck);log(g,'Se añaden las cartas de Guerra Tardía al mazo',{k:'info'});}
  g.tf=newTF();
  // habilidad Eagle/Bear: descartar carta retenida
  const abs=['US','USSR'].filter(s=>spaceAb(g,s,'discard')&&g.hands[s].length>0);
  const go=()=>pushTask(g,'turnStart');
  if(abs.length){g._abs=abs.slice();return discAbility(g,go);}
  go();
};
function discAbility(g,go){
  if(!g._abs.length)return go();
  const s=g._abs.shift();
  ask(g,s,{k:'card',t:g.hands[s].slice(),skip:true,label:'Space Walk: puedes descartar tu carta retenida'},'_discAb',{s:s,go:true});
}
K._discAb=function(g,ans,d){
  if(ans.c){takeFromHand(g,d.s,ans.c);discardCard(g,ans.c);log(g,(d.s==='US'?'EEUU':'URSS')+' descarta su carta retenida',{k:'info'});}
  if(g._abs.length)return discAbility(g,()=>pushTask(g,'turnStart'));
  pushTask(g,'turnStart');
};
function finalScoring(g){
  g.deferWin=true;g.noClamp=true;
  g.phasing='US';
  let ended=false;
  for(const r of ['EU','AS','ME','CA','SA','AF']){
    const st=scoreRegion(g,r,{});
    if(r==='EU'&&st.euWin){ended=true;g.deferWin=false;g.noClamp=false;g.vp=Math.max(-20,Math.min(20,g.vp));end(g,st.euWin,'Control de Europa');return;}
  }
  if(g.china.holder==='US')vpGain(g,'US',1,'The China Card');else if(g.china.holder==='USSR')vpGain(g,'USSR',1,'The China Card');
  g.deferWin=false;g.noClamp=false;const tot=g.vp;g.vp=Math.max(-20,Math.min(20,g.vp));
  if(g.opts.scenario==='late'){if(tot>=20)end(g,'US','Escenario Late War: EEUU alcanza 20 PV');else end(g,'USSR','Escenario Late War: EEUU no alcanza 20 PV');return;}
  if(tot>0)end(g,'US','Más PV tras la puntuación final');else if(tot<0)end(g,'USSR','Más PV tras la puntuación final');else end(g,null,'Empate');
}
TS.finalScoring=finalScoring;

/* ---------- Motor principal ---------- */
function run(g){
  let guard=0;
  while(!g.pend&&!g.over){
    if(g.tasks.length===0){g.tasks.push(['next',{}]);}
    const t=g.tasks.shift();
    const f=TASK[t[0]];if(!f)throw new Error('Tarea desconocida '+t[0]);
    f(g,t[1]||{});
    if(++guard>20000)throw new Error('Bucle de tareas');
  }
}
TS.run=run;
function newGame(opts){
  opts=opts||{};
  const g={v:1,dlog:[],rng:(opts.seed!==undefined?opts.seed:(Math.random()*4294967296)>>>0)>>>0,
    opts:{optional:!!opts.optional,house:(opts.house||[]).slice()},turn:1,ar:1,phase:'setup',phasing:'USSR',turnSide:null,
    defcon:5,vp:0,mil:{US:0,USSR:0},space:{US:0,USSR:0},spaceUsed:{US:0,USSR:0},arDone:{US:0,USSR:0},rounds:{US:6,USSR:6},
    inf:{},hands:{US:[],USSR:[]},deck:[],discard:[],removed:[],effects:[],
    china:{holder:'USSR',up:true},fl:{},tf:newTF(),envy:[0,0],snap:[{},{}],
    pend:null,pid:0,tasks:[],log:[],moves:[],seq:0,over:false,winner:null,reason:'',ops:null,hl:{US:null,USSR:null},
    headline:false,defTo2:false,curCard:0,deferWin:false};
  g.opts=g.opts||{};g.opts.optional=!!opts.optional;if(opts.bid&&opts.bid.n>0)g.opts.bid={side:opts.bid.side,n:opts.bid.n|0};
  for(const id of IDS)g.inf[id]=[0,0];
  // influencia inicial fija
  const set=(id,u,r)=>{g.inf[id]=[u,r];};
  set('syria',0,1);set('iraq',0,1);set('nkorea',0,3);set('egermany',0,3);set('finland',0,1);
  set('canada',2,0);set('iran',1,0);set('israel',1,0);set('japan',1,0);set('australia',4,0);set('philippines',1,0);
  set('skorea',1,0);set('panama',1,0);set('safrica',1,0);set('uk',5,0);
  // mazo inicial: Early War
  for(const k of Object.keys(CARDS)){const id=+k,c=CARDS[id];if(id===6)continue;if(c.era==='E'&&(!c.opt||g.opts.optional))g.deck.push(id);}
  shuffle(g,g.deck);
  if(opts.ccw&&opts.scenario!=='late'){g.opts.ccw=true;g.ccw={done:false};g.inf.ccw=[0,0];g.china={holder:null,up:true};}
  if(opts.scenario==='late'){setupLate(g);}
  else{g.tasks.push(['start',{}]);}
  run(g);
  return g;
}
function setupLate(g){
  g.opts.scenario='late';
  for(const id of IDS)g.inf[id]=[0,0];
  const U=['uk','italy','benelux','denmark','norway','israel','iran','pakistan','turkey','zaire','somalia','kenya','nigeria','japan','skorea','taiwan','philippines','thailand','indonesia','australia','malaysia','nicaragua','panama','haiti','honduras','venezuela','chile','argentina','colombia','domrep'];
  const R=['egermany','poland','bulgaria','cuba','iraq','syria','libya','algeria','angola','laos','seafrica','hungary','czech','nkorea','india','afghanistan','ethiopia','zimbabwe','vietnam','romania','safrica','peru'];
  const need=id=>C[id].st;
  for(const id of U)g.inf[id]=[need(id),0];
  for(const id of R)g.inf[id]=[0,need(id)];
  const X={wgermany:[5,1],philippines:[3,1],malaysia:[3,1],colombia:[2,1],syria:[0,3],angola:[1,3],laos:[0,2],seafrica:[0,2],spain:[1,0],france:[3,1],jordan:[2,2],egypt:[1,0],finland:[1,2],burma:[0,1],yugoslavia:[1,2],saudi:[2,0],romania:[1,3],safrica:[2,1],peru:[2,1],vietnam:[0,5]};
  for(const k of Object.keys(X))g.inf[k]=X[k].slice();
  g.turn=8;g.defcon=4;g.noDefUp=true;g.vp=-4;g.space={US:6,USSR:4};
  g.china={holder:'USSR',up:true};
  const keep=[44,65,68,64],inplay=[27,23,21,16,17,59];
  g.fl.usjapan=true;g.fl.marshall=true;g.fl.nato=true;g.fl.warsaw=true;g.fl.degaulle=true;g.fl.flowerPower=true;
  g.effects=inplay.slice();
  g.deck=[];
  for(const k of Object.keys(CARDS)){const id=+k,c=CARDS[id];if(id===6)continue;if(c.opt&&!g.opts.optional)continue;
    if(inplay.indexOf(id)>=0)continue;
    if(c.era!=='L'&&c.rm&&keep.indexOf(id)<0){g.removed.push(id);continue;}
    g.deck.push(id);}
  shuffle(g,g.deck);
  g.moves=[];g.seq=0;
  log(g,'Escenario Late War: turno 8, DEFCON 4, PV −4. EEUU necesita 20 PV al final (o con WarGames) o gana la URSS',{k:'info'});
  g.tasks.push(['turnStart',{}]);
}
TS.newGame=newGame;TS.endGame=end;

/* ---------- Respuesta a pendientes ---------- */
function legal(g){
  const p=g.pend;if(!p)return [];
  switch(p.k){
    case 'play':{const a=p.t.map(o=>({c:o.c,m:o.m}));for(const x of (p.x||[]))a.push({k:x.k});return a;}
    case 'ops':{const a=p.t.map(c=>({c:c}));if(p.sw)a.push({sw:true});if(p.can_done)a.push({done:true});return a;}
    case 'opsmode':return p.o.map(m=>({m:m}));
    case 'place':{const t=placeTargets(g,p.st);const a=t.map(c=>({c:c}));if(p.st.optional)a.push({done:true});return a;}
    case 'country':{const a=p.t.map(c=>({c:c}));if(p.skip)a.push({c:null});return a;}
    case 'choice':return p.o.map(o=>({i:o.i}));
    case 'card':{const a=p.t.map(c=>({c:c}));if(p.skip)a.push({c:null});return a;}
    case 'cards':{const a=p.t.map(c=>({c:c}));a.push({done:true});return a;}
    case 'headline':return p.t.map(c=>({c:c}));
    case 'trap':return p.t.map(c=>({c:c}));
  }
  return [];
}
TS.legal=legal;
function same(a,b){const ka=Object.keys(a),kb=Object.keys(b);if(ka.length!==kb.length)return false;for(const k of ka)if(a[k]!==b[k])return false;return true;}
function act(g,ans,noCheck){
  const p=g.pend;if(!p)return false;
  if(!noCheck){
    const L=legal(g);let ok=false;
    for(const x of L){if(same(x,ans)){ok=true;break;}}
    if(!ok){return false;}
  }
  g.pend=null;
  if(p.k==='place'){applyPlace(g,p,ans);}
  else if(p.cont){
    const f=K[p.cont];if(!f)throw new Error('cont '+p.cont);
    f(g,ans,Object.assign({},p.data,{_p:p}));
  }
  run(g);
  return true;
}
TS.act=act;

/* ---------- vistas ---------- */
TS.regionOf=id=>C[id].reg;
TS.handSize=handSize;
TS.helpers={setupSnap:setupSnap,ask:ask,placeStart:placeStart,pickCountry:pickCountry,pickChoice:pickChoice,pickCard:pickCard,addInf:addInf,remInf:remInf,setInf:setInf,
 vpGain:vpGain,setDefcon:setDefcon,degrade:degrade,improve:improve,addMil:addMil,draw:draw,drawRaw:drawRaw,discardCard:discardCard,removeCard:removeCard,
 takeFromHand:takeFromHand,startOps:startOps,later:later,pushTask:pushTask,spaceMove:spaceMove,scoreWithShuttle:scoreWithShuttle,scoreSEA:scoreSEA,
 warRoll:warRoll,adjCtl:adjCtl,roll:roll,end:end,log:log,rec:rec,opsOf:opsOf,scoringIn:scoringIn,inHand:inHand,spaceAb:spaceAb,regionStatus:regionStatus,
 fmatch:fmatch,flist:flist,handSizeF:handSize,runEvent:runEvent,canEvent:canEvent,shuffle:shuffle,disposeCard:disposeCard,si:si,ctl:ctl,inf:inf,protectedByUS:protectedByUS};
})(typeof window!=='undefined'?window.TS:globalThis.TS);
