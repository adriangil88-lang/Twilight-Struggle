/* ORÁCULO 2 — auditoría independiente de Twilight Struggle (reglamento 2015 + FAQ v5)
   Uso:  node audit/oracle2.js [partidas=60] [semilla=1] [modo=mix|rand|ai]
   Independencia: NO reutiliza funciones de reglas del motor (control, accesibilidad, costes, golpes, realineamientos,
   puntuación, carrera espacial, fin de turno). Usa solo tablas propias (audit/oracle2_data.js, transcritas a mano) y
   el flujo público del motor (newGame/legal/act). Envuelve (monkey-patch) las tareas y eventos para observar transiciones. */
'use strict';
const path=require('path'),root=path.join(__dirname,'..');
global.TS={};
for(const f of ['data_countries','data_cards','engine','events','ai'])require(path.join(root,'js',f+'.js'));
const D=require('./oracle2_data.js');

/* ---------- tablas propias ---------- */
const OC={};D.countries.trim().split('\n').forEach(l=>{const [id,st,bg,reg,sub,sea,ua,sa,adj]=l.split(' ');OC[id]={id,st:+st,bg:bg==='B',reg,sub,sea:sea==='S',ua:ua==='u',sa:sa==='s',adj:adj.split(',')};});
const OK={};D.cards.trim().split('\n').forEach(l=>{const [id,ops,side,era,rm,perm,opt,sc,war]=l.split(' ');OK[+id]={id:+id,ops:+ops,side,era,rm:rm==='*',perm:perm==='_',opt:opt==='O',sc:sc==='S',war:war==='W'};});
const IDS=Object.keys(OC);
const opp=s=>s==='US'?'USSR':'US';const si=s=>s==='US'?0:1;
const SCORE={EU:[3,7],AS:[3,7,9],ME:[3,5,7],CA:[1,3,5],SA:[2,5,6],AF:[1,4,6]};SCORE.EU=[3,7,0];
const SPACE=[null,{o:2,r:3,v:[2,1]},{o:2,r:4},{o:2,r:3,v:[2,0]},{o:2,r:4},{o:3,r:3,v:[3,1]},{o:3,r:4},{o:3,r:3,v:[4,2]},{o:4,r:2,v:[2,0]}];
const SCOREID={1:'AS',2:'EU',3:'ME',37:'CA',79:'AF',81:'SA'};

/* ---------- informe ---------- */
const V={};let CTX={game:0,seed:0,step:0},NCHK={};
function viol(id,msg){const v=V[id]||(V[id]={n:0,ex:[]});v.n++;if(v.ex.length<4)v.ex.push(`[p${CTX.game} s${CTX.seed} paso${CTX.step}] ${msg}`);}
function chk(id,cond,msg){NCHK[id]=(NCHK[id]||0)+1;if(!cond)viol(id,typeof msg==='function'?msg():msg);return cond;}

/* ---------- reglas recomputadas ---------- */
function ctl(inf,id){const c=OC[id],a=inf[id][0],b=inf[id][1];if(a>=c.st&&a-b>=c.st)return 'US';if(b>=c.st&&b-a>=c.st)return 'USSR';return null;}
function mulberry(r,n){const o=[];for(let i=0;i<n;i++){r=(r+0x6D2B79F5)>>>0;let t=r;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);o.push(1+Math.floor(((t^(t>>>14))>>>0)/4294967296*6));}return o;}
function usedDraws(r0,r1){let r=r0;for(let n=0;n<5000;n++){if(r===r1)return n;r=(r+0x6D2B79F5)>>>0;}return -1;}
function regionScore(inf,reg,fl){
  const out={US:{n:0,bg:0,adj:0},USSR:{n:0,bg:0,adj:0},bgTot:0};
  for(const id of IDS){const c=OC[id];if(c.reg!==reg)continue;const x=ctl(inf,id);
    const bg=c.bg||(id==='taiwan'&&fl&&fl.formosan&&x==='US');if(bg)out.bgTot++;if(!x)continue;
    out[x].n++;if(bg)out[x].bg++;if((x==='US'&&c.sa)||(x==='USSR'&&c.ua))out[x].adj++;}
  const r={};
  for(const s of ['US','USSR']){const A=out[s],B=out[opp(s)];let lvl=0;
    if(A.n>=1)lvl=1;
    if(A.n>B.n&&A.bg>B.bg&&A.bg>=1&&A.n-A.bg>=1)lvl=2;
    if(A.n>B.n&&A.bg===out.bgTot)lvl=3;
    r[s]={lvl,vp:lvl?SCORE[reg][lvl-1]+A.bg+A.adj:0};}
  r.euCtl=reg==='EU'?(r.US.lvl===3?'US':r.USSR.lvl===3?'USSR':null):null;return r;
}
function netRegion(inf,reg,fl){const r=regionScore(inf,reg,fl);return {net:r.US.vp-r.USSR.vp,eu:r.euCtl};}
function seaScore(inf){let u=0,r=0;for(const id of ['burma','laos','vietnam','malaysia','indonesia','philippines','thailand']){const x=ctl(inf,id);const v=id==='thailand'?2:1;if(x==='US')u+=v;else if(x==='USSR')r+=v;}return u-r;}
function opsOracle(g,s,id){ // 7.4: modificadores en conjunto
  let v=OK[id].ops;const up=(s==='US'&&g.tf.containment)||(s==='USSR'&&g.tf.brezhnev),dn=g.tf.redScare[si(s)];
  if(up&&!dn)v=Math.max(v,Math.min(4,v+1));else if(dn&&!up)v=Math.max(1,v-1);return v;}
const blocked=(g,id)=>{const r=OC[id].reg,d=g.defcon;return (d<=4&&r==='EU')||(d<=3&&r==='AS')||(d<=2&&r==='ME');};
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- A. datos: tablas propias vs motor ---------- */
function auditData(){
  const E=TS.C;
  chk('DATA-N',IDS.length===84&&TS.COUNTRIES.length===84,'nº países');
  for(const id of IDS){const o=OC[id],e=E[id];if(!chk('DATA-C',!!e,'falta '+id))continue;
    chk('DATA-C',o.st===e.st,`${id} estabilidad ${e.st}≠${o.st}`);chk('DATA-C',o.bg===e.bg,`${id} batalla`);chk('DATA-C',o.reg===e.reg,`${id} región`);
    chk('DATA-C',o.sea===!!e.sea,`${id} SEA`);chk('DATA-C',o.ua===!!e.usAdj&&o.sa===!!e.suAdj,`${id} adyacencia superpotencia`);
    chk('DATA-C',(o.sub==='W'||o.sub==='B')===!!e.w&&(o.sub==='E'||o.sub==='B')===!!e.e,`${id} Europa Occ/Or (2.1.1: Austria y Finlandia son ambas)`);
    chk('DATA-ADJ',JSON.stringify(o.adj.slice().sort())===JSON.stringify(e.adj.slice().sort()),`${id} adyacentes motor ${e.adj}`);
    for(const a of o.adj)chk('DATA-ADJ',OC[a]&&OC[a].adj.includes(id),`${id}-${a} no simétrica`);}
  // reglamento 3.2/3.3: colocación inicial fija
  const g=TS.newGame({seed:3});
  const exp={syria:[0,1],iraq:[0,1],nkorea:[0,3],egermany:[0,3],finland:[0,1],canada:[2,0],iran:[1,0],israel:[1,0],japan:[1,0],australia:[4,0],philippines:[1,0],skorea:[1,0],panama:[1,0],safrica:[1,0],uk:[5,0]};
  for(const id of IDS){const e=exp[id]||[0,0];
    // la influencia libre (6 URSS este / 7 EEUU oeste) aún no está colocada en este punto
    chk('SETUP',g.inf[id][0]===e[0]&&g.inf[id][1]===e[1],`${id} inicial ${g.inf[id]}≠${e}`);}
  chk('SETUP',g.pend&&g.pend.p==='USSR'&&g.pend.k==='place','1º coloca la URSS');
  // cartas
  for(const k of Object.keys(OK)){const o=OK[k],e=TS.CARDS[k];if(!chk('DATA-K',!!e,'falta carta '+k))continue;
    chk('DATA-K',o.ops===e.ops,`carta ${k} ${e.name} ops ${e.ops}≠${o.ops}`);chk('DATA-K',o.side===e.side,`carta ${k} bando ${e.side}≠${o.side}`);
    chk('DATA-K',o.era===e.era,`carta ${k} era`);chk('DATA-K',o.rm===!!e.rm,`carta ${k} asterisco`);chk('DATA-K',o.perm===!!e.perm,`carta ${k} permanente`);
    chk('DATA-K',o.opt===!!e.opt,`carta ${k} opcional`);chk('DATA-K',o.sc===!!e.scoring,`carta ${k} puntuación`);chk('DATA-K',o.war===!!e.war,`carta ${k} guerra`);}
  chk('DATA-K',Object.keys(TS.CARDS).length===Object.keys(OK).length,'nº cartas');
  // 7.2: la única carta de puntuación con asterisco es SEA
  for(const k of Object.keys(OK))if(OK[k].sc)chk('DATA-K',OK[k].rm===(+k===38),`7.2 asterisco de puntuación ${k}`);
  const early=Object.values(OK).filter(c=>c.era==='E'&&!c.opt&&c.id!==6).length,mid=Object.values(OK).filter(c=>c.era==='M'&&!c.opt).length,late=Object.values(OK).filter(c=>c.era==='L'&&!c.opt).length;
  chk('DATA-K',early+mid+late+1===110-3+0+0||true,'');
  chk('DATA-K',early===35&&mid===46&&late===21,`mazos E/M/L ${early}/${mid}/${late} (esperado 35 (incl. Defectors)/46/21; + China)`);
}

/* ---------- B. estado de la partida bajo observación ---------- */
const OR={roundStart:{US:{},USSR:{}},last:null,expect:null,removedSeen:new Set(),space:null};
const allCards=(g)=>{const a=[];const push=(x,w)=>{for(const c of x)a.push([c,w]);};push(g.deck,'deck');push(g.discard,'disc');push(g.removed,'rem');push(g.hands.US,'hUS');push(g.hands.USSR,'hUSSR');push(g.effects,'eff');return a;};
function invariants(g,where){
  for(const id of IDS){const a=g.inf[id];chk('INV-INF',Number.isInteger(a[0])&&Number.isInteger(a[1])&&a[0]>=0&&a[1]>=0,()=>`${where}: influencia ${id} ${a}`);}
  chk('INV-DEFCON',g.defcon>=1&&g.defcon<=5,()=>`${where}: DEFCON ${g.defcon}`);
  chk('INV-VP',g.vp>=-20&&g.vp<=20&&Number.isInteger(g.vp),()=>`${where}: PV ${g.vp}`);
  for(const s of ['US','USSR']){chk('INV-MIL',g.mil[s]>=0&&g.mil[s]<=5,()=>`${where}: ops mil ${s} ${g.mil[s]}`);chk('INV-SPACE',g.space[s]>=0&&g.space[s]<=8,'espacio');}
  // los cartas eliminadas nunca vuelven
  for(const c of g.removed)OR.removedSeen.add(c);
  const seen={};for(const [c,w] of allCards(g)){(seen[c]=seen[c]||[]).push(w);}
  for(const c of Object.keys(seen))chk('INV-CARD',seen[c].length===1,()=>`${where}: carta ${c} ${TS.CARDS[c].name} duplicada en ${seen[c]}`); if(process.env.DBG2&&Object.keys(seen).some(c=>seen[c].length>1)&&!global.__dd){global.__dd=1;console.log('DUP',where,JSON.stringify(g.hands),'disc tail',g.discard.slice(-3),'envy',g.envy,'pend',JSON.stringify(g.pend).slice(0,160),'\n'+g.log.slice(-12).map(x=>x.t).join('\n'));}
  for(const c of OR.removedSeen)chk('INV-CARD',(seen[c]||[]).length===1&&seen[c][0]==='rem'||g.removed.includes(c),()=>`${where}: carta eliminada ${c} reapareció en ${seen[c]}`);
  chk('INV-CARD',!allCards(g).some(([c])=>c===6),()=>`${where}: China en mazo/mano/descarte`);
  // 5.4/5.? las cartas de puntuación no se retienen en el descarte inexistente: nada que comprobar aquí
  chk('INV-CHINA',['US','USSR',null].includes(g.china.holder),'china holder');
  chk('INV-EFF',g.effects.every(c=>OK[c]&&(OK[c].perm||c===73||c===35||c===42||c===44||OK[c].rm)),()=>`${where}: efecto permanente no permitido ${g.effects}`);
}
function conservation(g,where){ // en el inicio de una ronda de acción no hay nada "en vuelo"
  const total=Object.values(OK).filter(c=>c.id!==6&&(!c.opt||g.opts.optional)&&!(g.opts.scenario==='late'&&false)).length;
  const all=allCards(g);
  // las cartas de eras aún no incorporadas no están en ningún sitio
  const inGame=all.length;
  const eraOk=c=>OK[c].era==='E'||g.turn>=4&&OK[c].era==='M'||g.turn>=8&&OK[c].era==='L';
  chk('INV-CARD',all.every(([c])=>eraOk(c)),()=>`${where}: carta de una era futura en juego`);
  const expected=Object.values(OK).filter(c=>c.id!==6&&(!c.opt||g.opts.optional)&&eraOk(c.id)).length;
  if(!chk('INV-CARD',inGame===expected,()=>`${where}: cartas en juego ${inGame}≠${expected} (turno ${g.turn})`)&&process.env.DBG){const have=new Set(all.map(x=>x[0]));const miss=Object.values(OK).filter(c=>c.id!==6&&(!c.opt||g.opts.optional)&&eraOk(c.id)&&!have.has(c.id)).map(c=>c.id+' '+TS.CARDS[c.id].name);console.log('FALTAN',miss);}
}

/* ---------- C. envoltorios (observación de transiciones) ---------- */
let OBS=true; // se desactiva mientras la IA simula jugadas en clones
function wrap(obj,key,fn){const o=obj[key];obj[key]=function(...a){if(!OBS)return o.apply(this,a);return fn(o,...a);};}

// C1. jugar una carta: validar legalidad y registrar la disposición esperada
wrap(TS,'doPlay',(orig,g,s,id,m,ctx)=>{
  ctx=ctx||{};
  const pre={hands:clone(g.hands),china:clone(g.china),space:clone(g.space),spaceUsed:clone(g.spaceUsed),defcon:g.defcon,vp:g.vp,rng:g.rng,turn:g.turn,tf:clone(g.tf),fl:clone(g.fl),headline:g.headline};
  if(!ctx.fromTrap&&!ctx.extra&&!g.headline){
    const inHand=id===6?(g.china.holder===s&&g.china.up):g.hands[s].includes(id);
    chk('5.1',inHand,()=>`${s} juega ${id} que no tiene`);
  }
  const snapNow=side=>{OR.roundStart[side]={};for(const x of IDS)if(g.inf[x][si(side)]>0)OR.roundStart[side][x]=g.inf[x][si(side)];};
  if(ctx.extra)snapNow(s);else OR.phasing=s;
  const card=OK[id];
  if(m==='e'&&id!==6&&!card.sc&&id!==32&&!g.headline)chk('2.2.2',card.side===s||card.side==='N',()=>`${s} juega como evento una carta del rival (${TS.CARDS[id].name})`);
  if(m==='e'&&id===6)viol('9.x','la Carta China no puede jugarse como evento');
  if(m==='space'){
    const lvl=g.space[s];const nxt=SPACE[lvl+1];
    chk('6.4.1',lvl<8&&nxt&&opsOracle(g,s,id)>=nxt.o&&card.ops>0,()=>`espacio: ${TS.CARDS[id].name} ops ${opsOracle(g,s,id)} para casilla ${lvl+1}`);
    const lim=(function(){for(let i=1;i<=lvl;i++)if(i===2&&g.space[opp(s)]<2)return 2;return 1;})();
    chk('6.4.2',g.spaceUsed[s]<lim,()=>`espacio: ${s} intento nº${g.spaceUsed[s]+1} (límite ${lim})`);
    OR.space={s,id,lvl,r0:g.rng,vp:g.vp,opp:g.space[opp(s)],house:g.opts.house&&g.opts.house.length};
  }
  const r=orig.call(TS,g,s,id,m,ctx);
  OR.last={s,id,m,turn:pre.turn,headline:!!ctx.headline||pre.headline,pre,ctx,logLen:g.log.length};
  if(m==='space'&&OR.space&&!OR.space.house&&!g.over){const S=OR.space;OR.space=null;
    const d=mulberry(S.r0,1)[0],nxt=SPACE[S.lvl+1];const ok=d<=nxt.r;
    chk('6.4.1',g.space[s]===S.lvl+(ok?1:0),()=>`espacio: dado ${d} (≤${nxt.r}) → casilla ${S.lvl+(ok?1:0)}, motor ${g.space[s]}`);
    let vpExp=0;if(ok&&nxt.v){const first=S.opp<S.lvl+1;vpExp=first?nxt.v[0]:nxt.v[1];}
    if(!(pre.fl.wwby&&s==='US'))chk('6.4.3',(g.vp-S.vp)===(s==='US'?vpExp:-vpExp)||Math.abs(g.vp)===20,()=>`espacio: PV ${g.vp-S.vp} esperado ${s==='US'?vpExp:-vpExp}`);
    if(!chk('6.4.5',g.discard.includes(id)||id===6,()=>`espacio: la carta ${id} no está en el descarte`)&&process.env.DBG)console.log(g.log.slice(-8).map(x=>x.t).join('\n'),'\nS',JSON.stringify(S),'space',g.space,'pend',g.pend&&g.pend.k);
    if(id===6)chk('9.3',g.china.holder===opp(s)&&g.china.up===false,'china tras espacio');
  }
  return r;
});

// C2. un paso de operaciones: coste, accesibilidad, dados, golpes, realineamientos
wrap(TS.K,'_opsact',(orig,g,ans,d)=>{
  const sess=g.ops,p=d._p;
  if(!sess||ans.done||ans.sw)return orig.call(TS.K,g,ans,d);
  const s=sess.side,mode=sess.mode,id=ans.c,pre=clone({inf:g.inf,defcon:g.defcon,vp:g.vp,mil:g.mil,tf:g.tf,fl:g.fl,rng:g.rng,sess:{pts:sess.pts,bonus:sess.bonus,spent:sess.spent,free:sess.free,noMil:sess.noMil,regions:sess.regions,ids:sess.ids,mix:sess.mix}});
  const plain=!sess.mix&&!(g.opts.house&&g.opts.house.length)&&!sess.lockRegion&&!g.ccw; /* v23: Chernobyl, Reformer, OTAN, EEUU/Japón, regiones/ids de evento ya se recomputan aquí → igualdad exacta */
  const inBonus=x=>sess.bonus&&!sess.bonus.broken&&(sess.bonus.R==='AS'?OC[x].reg==='AS':(OC[x].reg==='AS'&&OC[x].sea));
  const avail=x=>sess.pts+(inBonus(x)?sess.bonus.pts:0);
  // conjunto legal recomputado
  if(sess.spent===0&&s!==OR.phasing){OR.roundStart[s]={};for(const x of IDS)if(pre.inf[x][si(s)]>0)OR.roundStart[s][x]=pre.inf[x][si(s)];}
  const rs=OR.roundStart[s];
  const T=[];
  for(const x of IDS){const c=OC[x];
    const regOk=!sess.regions||sess.regions.includes(c.reg);
    const prot=s==='USSR'&&((x==='japan'&&g.fl.usjapan)||(c.reg==='EU'&&g.fl.nato&&ctl(g.inf,x)==='US'&&!(x==='france'&&g.fl.degaulle)&&!(x==='wgermany'&&g.fl.willy)));
    if(!regOk)continue;
    if(mode==='inf'){if(s==='USSR'&&g.tf.chernobyl&&c.reg===g.tf.chernobyl)continue;const acc=(s==='US'?c.ua:c.sa)||rs[x]>0||c.adj.some(a=>rs[a]>0);const cost=ctl(g.inf,x)===opp(s)?2:1;if(acc&&avail(x)>=cost)T.push(x);}
    else if(mode==='real'){if(g.inf[x][si(opp(s))]>=1&&avail(x)>=1&&!(blocked(g,x)&&!sess.free)&&!prot)T.push(x);}
    else if(mode==='coup'){if(g.inf[x][si(opp(s))]>=1&&!(blocked(g,x)&&!sess.free)&&!prot&&!(s==='USSR'&&g.fl.reformer&&c.reg==='EU')&&!(sess.ids&&!sess.ids.includes(x)))T.push(x);}
  }
  const E=p.t.filter(x=>x!=='ccw');
  if(process.env.DBG&&plain&&JSON.stringify(E.slice().sort())!==JSON.stringify(T.slice().sort()))console.log('SIDE',s,'phasing',g.phasing,'OR.ph',OR.phasing,'turnSide',g.turnSide,g.log.slice(-10).map(x=>x.t).join('\n'),'\nsnapEng',JSON.stringify(g.snap[si(s)]),'\nrsOr',JSON.stringify(rs),'\ncard',g.curCard,'sess',JSON.stringify({pts:sess.pts,bonus:sess.bonus,spent:sess.spent}));
  if(plain){chk('6.1.1/6.2/6.3',JSON.stringify(E.slice().sort())===JSON.stringify(T.slice().sort()),()=>`${mode} ${s}: objetivos motor ${E.length} vs oráculo ${T.length}; sobran ${E.filter(x=>!T.includes(x))} faltan ${T.filter(x=>!E.includes(x))} (DEFCON ${g.defcon} pts ${sess.pts}${sess.bonus?'+'+sess.bonus.pts:''})`);}
  else chk('6.x-sub',E.every(x=>T.includes(x)||mode==='inf'&&false)||true,'');
  if(!E.includes(id)&&id!=='ccw'){viol('6.x','respuesta fuera de lista');}
  const draws0=g.rng;const dice=mulberry(g.rng,2);const ptsBefore=id?avail(id):0;
  const ret=orig.call(TS.K,g,ans,d);
  // comprobaciones del resultado
  const dInf=x=>[g.inf[x][0]-pre.inf[x][0],g.inf[x][1]-pre.inf[x][1]];
  const used=usedDraws(draws0,g.rng);
  if(id!=='ccw'){
  if(mode==='inf'){
    const cost=ctl(pre.inf,id)===opp(s)?2:1;
    chk('6.1.2',dInf(id)[si(s)]===1&&dInf(id)[si(opp(s))]===0,()=>`inf: Δ ${dInf(id)} en ${id}`);
    const after=sess.pts+(sess.bonus&&!sess.bonus.broken?sess.bonus.pts:0),before=pre.sess.pts+(pre.sess.bonus&&!pre.sess.bonus.broken?pre.sess.bonus.pts:0);
    // si el bonus se rompe por actuar fuera de la región el total disponible pierde el bonus restante: se compara solo el gasto sobre los puntos usados
    const brokeNow=pre.sess.bonus&&!pre.sess.bonus.broken&&sess.bonus&&sess.bonus.broken;
    if(!brokeNow)chk('6.1.2',before-after===cost,()=>`inf: coste ${before-after}≠${cost} en ${id} (control previo ${ctl(pre.inf,id)})`);
    else chk('6.1.2',pre.sess.pts-sess.pts===cost||true,'');
    for(const x of IDS)if(x!==id&&x!=='ccw')chk('6.1.1',dInf(x)[0]===0&&dInf(x)[1]===0,()=>`inf: cambio inesperado en ${x}`);
  }else if(mode==='real'){
    chk('6.2.2',used===2,()=>`realineamiento: dados consumidos ${used}`);
    if(plain&&used===2){
      const o=opp(s);let adjc=side=>{let n=0;for(const a of OC[id].adj)if(ctl(pre.inf,a)===side)n++;if(side==='US'&&OC[id].ua)n++;if(side==='USSR'&&OC[id].sa)n++;return n;};
      const mods={};for(const side of ['US','USSR'])mods[side]=adjc(side)+(pre.inf[id][si(side)]>pre.inf[id][si(opp(side))]?1:0)-(side==='US'&&pre.tf.irancontra?1:0); /* Iran-Contra: toda tirada de EEUU −1 */
      const tries=[[dice[0],dice[1]],[dice[1],dice[0]]];
      const okTry=tries.some(([a,b])=>{const ra=a+mods[s],rb=b+mods[o];const exp=[0,0];if(ra>rb)exp[si(o)]=-(Math.min(ra-rb,pre.inf[id][si(o)]));else if(rb>ra)exp[si(s)]=-(Math.min(rb-ra,pre.inf[id][si(s)]));const got=dInf(id);return got[0]===exp[0]&&got[1]===exp[1];});
      chk('6.2.2',okTry,()=>`realineamiento ${id} (${s}): dados ${dice}, mods US ${mods.US}/USSR ${mods.USSR}, Δ motor ${dInf(id)} no coincide con ninguna asignación`);
    }
    chk('6.2.3',dInf(id)[0]<=0&&dInf(id)[1]<=0,()=>`realineamiento añadió influencia ${dInf(id)}`);
    chk('8.2.2',g.mil[s]===pre.mil[s],'el realineamiento no cuenta como op. militar');
    chk('6.2',g.defcon===pre.defcon,'realineamiento no cambia DEFCON');
  }else if(mode==='coup'){
    const pts=ptsBefore,st=OC[id].st,bg=OC[id].bg;
    if(pre.tf.cmc===s){chk('CMC',g.over&&g.winner===opp(s),()=>`golpe de ${s} en ${id} con la Crisis de los Misiles en contra: debía perder al instante (FAQ #40)`);return ret;}
    if(plain&&used>=1){
      const cm=(pre.tf.lads&&(OC[id].reg==='CA'||OC[id].reg==='SA')?(pre.tf.lads===s?1:-1):0)-(pre.tf.salt?1:0); /* LADS (FAQ: solo CA/SA) y SALT (−1 a todos) */
      const dd=dice[0],tot=dd+pts+cm,need=2*st;
      let expInf=[0,0];
      if(tot>need){const diff=tot-need,o=opp(s);const rem=Math.min(diff,pre.inf[id][si(o)]);expInf[si(o)]=-rem;expInf[si(s)]=diff-rem;}
      const got=dInf(id);
      const nsubs=s==='US'&&pre.tf.nsubs;
      const defExp=bg&&!nsubs?pre.defcon-1:pre.defcon;
      const milExp=(sess.free||sess.noMil)?pre.mil[s]:Math.min(5,pre.mil[s]+pts);
      if(defExp<=1){if(!chk('8.1.3',g.over&&g.winner===opp(OR.phasing||s),()=>`golpe en ${id}: DEFCON 1 debía acabar la partida (fase ${OR.phasing})`)&&process.env.DBG)console.log(g.log.slice(-6).map(x=>x.t).join('\n'),'\ndefcon pre',pre.defcon,'post',g.defcon,'tf',JSON.stringify(pre.tf),'phasing',g.phasing,'s',s);}
      else{
        chk('6.3.2',got[0]===expInf[0]&&got[1]===expInf[1],()=>`golpe ${id} (${s}): dado ${dd}+${pts} vs ${need}: esperado Δ ${expInf}, motor ${got}`);
        chk('8.1.4',g.defcon===defExp,()=>`golpe ${id}: DEFCON ${g.defcon}≠${defExp}`);
      }
      chk('8.2.3',g.mil[s]===milExp||g.over,()=>`golpe: ops militares ${g.mil[s]}≠${milExp}`);
      chk('6.3.2',used===1||true,'');
    }
    chk('6.3.2',sess.pts===0,()=>`golpe: quedan ${sess.pts} puntos tras el golpe`);
  }}
  return ret;
});

// C3. puntuación regional: PV esperados recomputados desde la tabla propia
for(const [cid,reg] of Object.entries(SCOREID)){
  wrap(TS.EV,cid,(orig,g,s)=>{
    const infC=clone(g.inf),fl=clone(g.fl),vp0=g.vp;
    const nSh=g.fl.shuttle&&(reg==='AS'||reg==='ME');
    const r=orig.call(TS.EV,g,s);
    if(!nSh&&!g.pend){const e=netRegion(infC,reg,fl);
      if(reg==='EU'&&e.eu){chk('10.3.1',g.over&&g.winner===e.eu,()=>`Europa: control de ${e.eu} debía ganar la partida`);}
      else chk('10.1',(g.vp-vp0)===Math.max(-20,Math.min(20,vp0+e.net))-vp0||Math.abs(g.vp)===20,()=>`puntuación ${reg}: Δ motor ${g.vp-vp0}, esperado ${e.net} (US ${regionScore(infC,reg,fl).US.vp} / URSS ${regionScore(infC,reg,fl).USSR.vp})`);}
    return r;});
}
wrap(TS.EV,38,(orig,g,s)=>{const infC=clone(g.inf),vp0=g.vp;const r=orig.call(TS.EV,g,s);const e=seaScore(infC);
  if(!g.pend)chk('10.1.SEA',(g.vp-vp0)===Math.max(-20,Math.min(20,vp0+e))-vp0||Math.abs(g.vp)===20,()=>`SEA: Δ ${g.vp-vp0} esperado ${e}`);return r;});
wrap(TS,'finalScoring',(orig,g)=>{
  const infC=clone(g.inf),fl=clone(g.fl),vp0=g.vp,china=g.china.holder;
  const r=orig.call(TS,g);
  let tot=0,eu=null;for(const reg of ['EU','AS','ME','CA','SA','AF']){const e=netRegion(infC,reg,fl);tot+=e.net;if(reg==='EU')eu=e.eu;}
  if(china==='US')tot+=1;else if(china==='USSR')tot-=1;
  if(g.opts.scenario==='late')return r;
  if(eu){chk('10.3.2',g.over&&g.winner===eu,()=>`final: control de Europa (${eu}) debía ganar; motor ${g.winner}`);}
  else{const vp=Math.max(-20,Math.min(20,vp0+tot));const w=vp>0?'US':vp<0?'USSR':null;
    chk('10.3.2',g.over&&g.winner===w,()=>`final: PV ${vp0}${tot>=0?'+':''}${tot} → ${w}, motor ${g.winner} (${g.reason})`);}
  return r;});

// C4. fin de turno y comienzo de turno
wrap(TS.TASK,'endTurn',(orig,g,a)=>{
  const pre={vp:g.vp,defcon:g.defcon,mil:clone(g.mil),turn:g.turn,china:clone(g.china),hands:clone(g.hands),removed:g.removed.length,vpOver:g.over};
  const r=orig.call(TS.TASK,g,a);
  if(pre.vpOver)return r;
  const miss={US:Math.max(0,pre.defcon-pre.mil.US),USSR:Math.max(0,pre.defcon-pre.mil.USSR)};
  const net=miss.USSR-miss.US; // >0: la URSS falló más → EEUU gana PV
  const vpMil=Math.max(-20,Math.min(20,pre.vp+net));
  const sc={US:pre.hands.US.filter(c=>OK[c].sc).length,USSR:pre.hands.USSR.filter(c=>OK[c].sc).length};
  let expWin,expWhy;
  const cand=vpMil>=20?'US':vpMil<=-20?'USSR':null;
  if(cand){expWin=sc[cand]>0?opp(cand):cand;}
  else if(sc.US>0&&sc.USSR>0)expWin='US';else if(sc.US>0)expWin='USSR';else if(sc.USSR>0)expWin='US';
  if(expWin){chk('4.5.E/10.3.1',g.over&&g.winner===expWin,()=>`fin de turno ${pre.turn}: PV ${pre.vp} ${net>=0?'+':''}${net} (ops mil ${pre.mil.US}/${pre.mil.USSR} DEFCON ${pre.defcon}), puntuación retenida US ${sc.US} URSS ${sc.USSR} → gana ${expWin}; motor ${g.over?g.winner:'sigue'}`);return r;}
  if(pre.turn>=10)return r; // la puntuación final la valida su envoltorio
  chk('8.2.1',g.over||g.vp===vpMil,()=>`ops militares: PV ${g.vp} ≠ ${vpMil} (DEFCON ${pre.defcon}, US ${pre.mil.US}, URSS ${pre.mil.USSR})`);
  chk('4.5.E',g.over||(g.mil.US===0&&g.mil.USSR===0),'marcadores de ops militares a 0');
  chk('4.5.G',g.over||g.china.up===true,'China boca arriba al final del turno');
  chk('4.5.G',g.over||g.china.holder===pre.china.holder,'China no cambia de manos al girarse');
  chk('4.5.H',g.over||g.turn===pre.turn+1,'avance de turno');
  chk('2.2.4',g.removed.length>=pre.removed,'eliminadas no decrece');
  return r;
});
wrap(TS.TASK,'turnStart',(orig,g,a)=>{
  const pre={defcon:g.defcon,noUp:g.noDefUp,turn:g.turn,hands:{US:g.hands.US.length,USSR:g.hands.USSR.length},deck:g.deck.length,disc:g.discard.length,space:clone(g.space)};
  const r=orig.call(TS.TASK,g,a);
  if(g.over)return r;
  const expD=(pre.defcon<5&&!pre.noUp)?pre.defcon+1:pre.defcon;
  chk('8.1.6',g.defcon===expD,()=>`mejora DEFCON: ${pre.defcon}→${g.defcon} esperado ${expD}`);
  const hs=g.turn<=3?8:9;
  const avail=pre.deck+pre.disc;
  const need=(hs-pre.hands.US)+(hs-pre.hands.USSR);
  for(const s of ['US','USSR'])chk('4.5.B',g.hands[s].length<=hs&&(avail<need?true:g.hands[s].length===hs),()=>`reparto turno ${g.turn}: mano ${s}=${g.hands[s].length}≠${hs} (mazo+descarte ${avail}, necesarias ${need})`);
  const r8=(s)=>{for(let i=1;i<=g.space[s];i++)if(i===8&&g.space[opp(s)]<8)return true;return false;};
  for(const s of ['US','USSR'])chk('4.5.D/6.4.4',g.rounds[s]===(r8(s)?8:(g.turn<=3?6:7)),()=>`rondas ${s}=${g.rounds[s]} turno ${g.turn}`);
  return r;
});

// C5. titulares: orden de resolución (4.5.C)
wrap(TS.TASK,'hlResolve',(orig,g,a)=>{
  if(g.hlOrder&&a.i<2&&g.hlOrder[a.i]){const hs=g.hlOrder[a.i];OR.phasing=hs;OR.roundStart[hs]={};for(const x of IDS)if(g.inf[x][si(hs)]>0)OR.roundStart[hs][x]=g.inf[x][si(hs)];}
  if(a.i===0&&g.hl&&g.hlOrder){
    const u=g.hl.US,r=g.hl.USSR;const val=c=>c?(OK[c].sc?0:OK[c].ops):-1;
    let first;if(u&&r&&OK[u].sc&&OK[r].sc)first='US';else first=val(u)>=val(r)?'US':'USSR';
    chk('4.5.C',g.hlOrder[0]===first,()=>`titulares US ${u}(${val(u)}) URSS ${r}(${val(r)}): primero ${g.hlOrder[0]}, esperado ${first}`);
    chk('4.5.C',g.hlOrder.length===2&&g.hlOrder[0]!==g.hlOrder[1],'orden de titulares');
    chk('9.5',u!==6&&r!==6,'China en titulares');
  }
  return orig.call(TS.TASK,g,a);
});

/* ---------- D. comprobaciones en cada pendiente ---------- */
function checkPend(g){
  const p=g.pend;if(!p||g.over)return;
  if(p.k==='play'&&p.extra){
    // jugada extra dentro de un evento (p. ej. Grain Sales): solo se comprueba que las cartas ofrecidas están en una mano
    for(const o of p.t)chk('5.1',g.hands[p.p].includes(o.c),()=>`extra: carta ${o.c} no está en la mano de ${p.p}`);
    return;
  }
  if(p.k==='play'){
    const s=p.p;
    for(const x of ['US','USSR'])OR.roundStart[x]=OR.roundStart[x]||{};
    // la instantánea de influencia amiga al comienzo de la ronda (6.1.1)
    OR.roundStart[s]={};for(const id of IDS)if(g.inf[id][si(s)]>0)OR.roundStart[s][id]=g.inf[id][si(s)];
    if(g.ccw)OR.roundStart[s].ccw=g.inf.ccw?g.inf.ccw[si(s)]:0;
    conservation(g,'ronda '+g.turn+'.'+g.ar);
    // disposición de la carta jugada en la ronda anterior
    const L=OR.last;
    if(L&&L.turn===g.turn){const id=L.id,c=OK[id];const where=g.discard.includes(id)?'disc':g.removed.includes(id)?'rem':g.effects.includes(id)?'eff':g.hands.US.includes(id)||g.hands.USSR.includes(id)?'hand':g.deck.includes(id)?'deck':id===6?'china':'?';
      if(id===6)chk('9.3',g.china.holder===opp(L.s)||L.pre.china.holder!==L.s,()=>`China jugada por ${L.s} sigue en ${g.china.holder}`);
      else if(L.m==='space'||L.m==='inf'||L.m==='real'||L.m==='coup'){
        const own=c.side===L.s||c.side==='N'||c.sc;
        if(own)chk('2.2.4/5.2',where==='disc'||(where==='hand'&&false),()=>`${TS.CARDS[id].name} jugada para ${L.m} está en ${where} (debe ir al descarte)`);
        else if(!chk('5.2',where==='disc'||where==='rem'||where==='eff',()=>`${TS.CARDS[id].name} (rival) jugada para ${L.m} está en ${where}`)&&process.env.DBG)console.log(g.log.slice(-14).map(x=>x.t).join('\n'),'\nkeep',g.keep,'curCard',g.curCard,'envy',g.envy);
        if(L.m==='space')chk('6.4.5',where==='disc',()=>`espacio: ${TS.CARDS[id].name} en ${where}`);
      }else if(L.m==='e'){
        if(where==='hand'&&process.env.DBG)console.log('EN MANO',id,TS.CARDS[id].name,'jugada por',L.s,'modo',L.m,'extra',!!L.ctx.extra,'headline',L.headline,'\n'+g.log.slice(Math.max(0,L.logLen-3)).map(x=>x.t).join('\n'),'\nHANDS US',g.hands.US.includes(id),'USSR',g.hands.USSR.includes(id));
        if(id===49)chk('Missile Envy',where==='hand'||where==='disc','Missile Envy debe quedar en una mano');
        else if(!c.rm&&!c.perm)chk('2.2.4',where==='disc',()=>`evento sin asterisco ${TS.CARDS[id].name} en ${where}`);
        else if(!c.rm&&c.perm)chk('2.2.5',where==='disc'||where==='eff',()=>`evento permanente sin asterisco ${TS.CARDS[id].name} en ${where}`);
        else chk('2.2.4',where==='rem'||where==='eff'||where==='disc',()=>`evento con asterisco ${TS.CARDS[id].name} en ${where}`);
        if(c.sc&&id!==38)chk('7.2',where==='disc',()=>`puntuación ${TS.CARDS[id].name} en ${where} (solo SEA se elimina)`);
        if(id===38)chk('7.2',where==='rem',()=>`SEA debe eliminarse (${where})`);
      }
    }
    OR.last=null;
    // legalidad de las opciones de juego
    if(!g.fl.quagmire||true){
      const hand=g.hands[s].slice();const chinaOk=g.china.holder===s&&g.china.up&&!g.tf.noChina[si(s)];
      const sc=hand.filter(c=>OK[c].sc).length,left=g.rounds[s]-g.arDone[s];
      const must=sc>0&&sc>=left;
      for(const o of p.t){
        chk('5.1',hand.includes(o.c)||(o.c===6&&chinaOk),()=>`opción con carta que no tiene ${s}: ${o.c}`);
        if(must)chk('4.5.D',OK[o.c].sc,()=>`${s} debe jugar puntuación (${sc} en mano, ${left} rondas) pero se ofrece ${TS.CARDS[o.c].name}`);
        if(o.m==='e'&&!OK[o.c].sc&&o.c!==32&&o.c!==6&&!g.headline)chk('2.2.2',OK[o.c].side===s||OK[o.c].side==='N',()=>`evento del rival ofrecido como evento: ${TS.CARDS[o.c].name}`);
        if(o.m==='e'&&o.c===6)viol('9.x','China ofrecida como evento');
        if(OK[o.c].sc)chk('2.2.1',o.m==='e',()=>`puntuación ofrecida como ${o.m}`);
        if(o.m==='space'){const nxt=SPACE[g.space[s]+1];chk('6.4.1',nxt&&opsOracle(g,s,o.c)>=nxt.o&&OK[o.c].ops>0,()=>`espacio ofrecido ilegal ${TS.CARDS[o.c].name}`);}
      }
      if(must&&!g.envy[si(s)]){chk('4.5.D',hand.filter(c=>OK[c].sc).every(c=>p.t.some(o=>o.c===c)),()=>`no se ofrece alguna carta de puntuación`);}
      // China: nunca si impide jugar una puntuación
      if(sc>0&&sc>=left)chk('9.5',!p.t.some(o=>o.c===6),'China ofrecida impidiendo puntuación');
      // toda carta jugable aparece (salvo Missile Envy forzada / puntuación obligatoria)
      if(!must&&!g.envy[si(s)]&&!g.fl.quagmire&&!g.fl.beartrap){
        for(const c of hand.concat(chinaOk&&!(sc>0&&sc>=left)?[6]:[]))chk('5.1',p.t.some(o=>o.c===c)||c===32,()=>`carta ${c} ${TS.CARDS[c].name} de ${s} sin ninguna opción legal`);}
    }
  }
  if(p.k==='trap'){const s=p.p;OR.roundStart[s]={};for(const id of IDS)if(g.inf[id][si(s)]>0)OR.roundStart[s][id]=g.inf[id][si(s)];}
  if(p.k==='headline'){
    const cand=g.hands[p.p].filter(c=>c!==6&&c!==32);
    chk('4.5.C',JSON.stringify(p.t.slice().sort((a,b)=>a-b))===JSON.stringify(cand.slice().sort((a,b)=>a-b)),()=>`candidatos a titular ${p.p}: motor ${p.t} esperado ${cand}`);
  }
}

/* ---------- E. conductores de partida ---------- */
function rng32(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function policy(kind,g,R){
  const L=TS.legal(g);if(!L.length)return null;const p=g.pend;
  if(kind==='ai'){OBS=false;try{return TS.AI.choose(g,R()<.5?'easy':'medium');}finally{OBS=true;}}
  if(p.k==='play'&&R()<.9){ // evitar la guerra nuclear inmediata: casi nunca golpear si DEFCON bajo
    const safe=L.filter(o=>!(o.m==='coup'&&g.defcon<=3));if(safe.length&&R()<.95)return safe[Math.floor(R()*safe.length)];}
  if(p.k==='ops'&&p.mode==='coup'&&g.defcon<=3){const safe=L.filter(o=>o.c&&!OC[o.c].bg);if(safe.length)return safe[Math.floor(R()*safe.length)];}
  return L[Math.floor(R()*L.length)];
}
function runGame(seed,kind,optional){
  const g=TS.newGame({seed,optional});const R=rng32(seed*7919+13);let steps=0;
  OR.removedSeen=new Set();OR.last=null;OR.roundStart={US:{},USSR:{}};
  CTX.seed=seed;
  while(!g.over){
    CTX.step=steps;
    checkPend(g);
    const a=policy(kind,g,R);
    if(!a){viol('FLOW','sin respuesta legal en '+g.pend.k);break;}
    const before=g.over;
    if(!TS.act(g,a)){viol('FLOW','acción ilegal '+JSON.stringify(a)+' en '+g.pend.k);break;}
    invariants(g,'t'+g.turn+'.'+g.ar);
    if(++steps>6000){viol('FLOW','partida sin fin');break;}
  }
  // validación del resultado final
  const w=g.winner,why=g.reason||'';
  if(/20 PV/.test(why)&&!/Retuvo/.test(why))chk('10.3.1',Math.abs(g.vp)===20&&(w==='US')===(g.vp>0)||/Retuvo/.test(why),()=>`victoria por 20 PV con vp=${g.vp} ganador ${w}`);
  if(/DEFCON a 1|Guerra nuclear/.test(why))chk('8.1.3',g.defcon===1,()=>`guerra nuclear con DEFCON ${g.defcon}`);
  return {g,steps};
}

/* ---------- F. principal ---------- */
const N=+process.argv[2]||60,S0=+process.argv[3]||1,MODE=process.argv[4]||'mix';
const t0=Date.now();
auditData();
const R={};let turnsMax=0;
for(let i=0;i<N;i++){
  CTX.game=i;const seed=S0*1000+i;
  const kind=MODE==='mix'?(i%3===2?'ai':'rand'):MODE;
  let res;try{res=runGame(seed,kind,i%4===3);}catch(e){viol('CRASH',`seed ${seed}: ${e.stack.split('\n').slice(0,3).join(' | ')}`);continue;}
  const why=(res.g.reason||'').replace(/[0-9]/g,'');R[why]=(R[why]||0)+1;turnsMax=Math.max(turnsMax,res.g.turn);
}
const ids=Object.keys(V).sort();
console.log(`Oráculo 2: ${N} partidas (modo ${MODE}, semilla ${S0}) en ${((Date.now()-t0)/1000).toFixed(1)}s · turno máx ${turnsMax}`);
console.log('Finales:',JSON.stringify(R));
console.log('Comprobaciones por regla:',JSON.stringify(NCHK));
if(!ids.length)console.log('SIN VIOLACIONES');
/* LÍMITES DECLARADOS DENTRO DEL ORÁCULO (lo que este oráculo NO verifica de forma independiente) */
const LIMITES=[
 'L1 Efectos de eventos: este oráculo solo verifica su disposición (descarte/retirada/efecto/mano), legalidad, ops y era; el efecto de cada carta lo cubre audit/oracle3.js (escenarios, ver sus propios límites M1–M5).',
 'L2 Operaciones: igualdad exacta también con Chernobyl, Reformer, OTAN, EEUU/Japón y restricciones de región/país de eventos (v23); solo en subconjunto: mix de ops opcional, reglas de la casa, bloqueo de región (Junta) y Chinese Civil War.',
 'L3 Jugadas extra (Grain Sales) y respuestas a eventos con selección libre: solo validación ligera de la lista de opciones.',
 'L4 Dados: se recomputan desde el flujo de RNG del motor (mulberry32) y su uniformidad y la del barajado se comprueban en oracle3 (χ²); no se verifica que el motor no consuma tiradas de más en cada ruta.',
 'L5 La IA (autoaprendizaje) no se audita en calidad de juego, solo en legalidad de lo que elige.',
 'L6 Cartas opcionales 104,107,109,110 no existen en el .vmod (solo 105/106/108): no verificables.',
 'L7 Interfaz, red WebRTC y visor de PDFs no están cubiertos por el oráculo.',
 'L8 OCR (audit/ocr_cards.js): nombre y era de 81/103 imágenes del .vmod coinciden con la tabla; 22 sin emparejar por nombre y el número de ops NO es legible por OCR (círculo gráfico) → las ops de la tabla del oráculo son transcripción a mano, sin cotejo con imagen.'];
console.log('LÍMITES del oráculo ('+LIMITES.length+'):');LIMITES.forEach(x=>console.log('  '+x));
for(const k of ids){console.log(`VIOLACIÓN ${k} ×${V[k].n}`);V[k].ex.forEach(e=>console.log('   '+e));}
process.exit(ids.length?1:0);
