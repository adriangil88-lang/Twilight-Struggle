/* Twilight Struggle — IA con autoaprendizaje
   · Función de valor V_X(s) lineal+tanh sobre rasgos públicos (+ mano propia), entrenada por TD(λ) en autojuego.
   · Cada decisión se evalúa simulando la acción y completándola con una política "micro" voraz sobre V.
   · Niveles: fácil / medio / difícil (ruido, poda y búsqueda con determinización de la mano rival). */
(function(TS){
'use strict';
const C=TS.C,CARDS=TS.CARDS,opp=TS.opp,IDS=TS.IDS,H=TS.helpers,si=H.si;
const REGS=['EU','AS','ME','CA','SA','AF'];
const REGMAX={EU:12,AS:15,ME:12,CA:8,SA:10,AF:10};
const BGS=IDS.filter(id=>C[id].bg);
const CARDIDX={};let nci=0;Object.keys(CARDS).map(Number).sort((a,b)=>a-b).forEach(id=>{CARDIDX[id]=nci++;});
const SCOREREG={1:'AS',2:'EU',3:'ME',37:'CA',79:'AF',81:'SA'};
const REGCARD={AS:1,EU:2,ME:3,CA:37,AF:79,SA:81};
// disposición de rasgos
const L={};let D=0;
function alloc(name,n){L[name]=D;D+=n;}
alloc('glob',16);alloc('reg',6*10);alloc('bgc',BGS.length*2);alloc('rinf',6);alloc('hand',nci);alloc('hstat',8);
TS.AI_DIM=D;
const buf=new Float64Array(D);

function sideUnseen(g,X){ // cartas no vistas por X (para probabilidades de la mano rival)
  const known={};
  for(const id of g.hands[X])known[id]=1;
  for(const id of g.discard)known[id]=1;for(const id of g.removed)known[id]=1;for(const id of g.effects)known[id]=1;
  const pool=[];
  for(const k of Object.keys(CARDS)){const id=+k;if(id===6||known[id])continue;const c=CARDS[id];
    if(c.opt&&!g.opts.optional)continue;
    // solo cartas de eras ya incorporadas (o por incorporar al mazo en turnos previos)
    if(c.era==='M'&&g.turn<4&&!c.opt)continue;if(c.era==='L'&&g.turn<8)continue;
    pool.push(id);}
  return pool;
}

function features(g,X){
  const f=buf;f.fill(0);const O=opp(X),sg=X==='US'?1:-1,xi=si(X);
  let k=L.glob;
  const vp=sg*g.vp/20;
  f[k++]=vp;f[k++]=vp*Math.abs(vp);f[k++]=vp*g.turn/10;
  f[k++]=g.defcon===2?1:0;f[k++]=g.defcon===3?1:0;
  f[k++]=(g.mil[X]-g.mil[O])/5;
  f[k++]=-((Math.max(0,g.defcon-g.mil[X]))-(Math.max(0,g.defcon-g.mil[O])))/5;
  f[k++]=(g.space[X]-g.space[O])/8;
  f[k++]=(g.china.holder===X?1:-1)*(g.china.up?1:0.6);
  f[k++]=(g.china.holder===X?1:-1)*g.turn/10;
  f[k++]=g.turn/10;
  f[k++]=(g.phasing===X?1:-1)*(g.defcon<=2?1:0);
  f[k++]=g.fl[X==='US'?'quagmire':'beartrap']?-1:0;
  f[k++]=g.fl[X==='US'?'beartrap':'quagmire']?1:0;
  f[k++]=(g.tf.cmc===X)?-1:(g.tf.cmc===O?1:0);
  f[k++]=1; // sesgo
  // hand
  const hand=g.hands[X];
  let scor=0,opsSum=0,lib=0,own=0,big=0;
  for(const id of hand){const c=CARDS[id];f[L.hand+CARDIDX[id]]=1;
    if(c.scoring)scor++;opsSum+=c.ops;if(c.side===O&&!c.scoring)lib++;else if(c.side===X)own++;if(c.ops>=4)big++;}
  const hs=hand.length||1;
  const unseen=sideUnseen(g,X);
  const oh=g.hands[O].length;
  let oppScore=0;
  if(unseen.length>0){let sc=0;for(const id of unseen)if(CARDS[id].scoring)sc++;oppScore=oh*sc/unseen.length;}
  k=L.hstat;
  f[k++]=scor/3;f[k++]=opsSum/(4*hs);f[k++]=lib/5;f[k++]=own/5;f[k++]=hand.length/9;f[k++]=big/3;f[k++]=oppScore/2;f[k++]=0;
  // regiones
  const myHold={},myHoldScore={};
  for(const r of REGS){myHold[r]=hand.indexOf(REGCARD[r])>=0?1:0;}
  const live={EU:1,AS:1,ME:1,CA:g.turn>=3?1:0,SA:g.turn>=3?1:0,AF:g.turn>=3?1:0};
  for(let ri=0;ri<6;ri++){
    const r=REGS[ri];const st=TS.regionStatus(g,r);
    const A=st[X],B=st[O];
    const net=(A.vp-B.vp)/REGMAX[r];
    const rb=L.reg+ri*10;
    const pOpp=unseen.length&&unseen.indexOf(REGCARD[r])>=0?(oh/unseen.length):0;
    f[rb]=net;f[rb+1]=A.lvl/3;f[rb+2]=B.lvl/3;
    f[rb+3]=st.bgTotal?(A.bg-B.bg)/st.bgTotal:0;f[rb+4]=(A.n-B.n)/8;
    f[rb+5]=net*live[r];f[rb+6]=net*myHold[r];f[rb+7]=net*pOpp;f[rb+8]=myHold[r]*live[r];f[rb+9]=pOpp*live[r];
    if(r==='EU'){ if(A.lvl===3)f[rb+1]=3; if(B.lvl===3)f[rb+2]=3; }
  }
  // países de batalla + influencia por región
  const rinf=[0,0,0,0,0,0];
  for(let i=0;i<IDS.length;i++){
    const id=IDS[i],c=C[id],inf=g.inf[id];
    const mi=inf[xi],ti=inf[1-xi];
    const ri=REGS.indexOf(c.reg);rinf[ri]+=(mi-ti);
  }
  for(let ri=0;ri<6;ri++)f[L.rinf+ri]=rinf[ri]/25;
  for(let i=0;i<BGS.length;i++){
    const id=BGS[i],c=C[id],inf=g.inf[id];const mi=inf[xi],ti=inf[1-xi];
    const x=TS.ctl(g,id);
    f[L.bgc+i*2]=x===X?1:(x===O?-1:0);
    let m=(mi-ti)/(2*c.st);if(m>1)m=1;if(m<-1)m=-1;
    f[L.bgc+i*2+1]=x?0:m;
  }
  return f;
}

/* ---------- pesos a priori (diseñados a mano) ---------- */
function priorWeights(X){
  const w=new Float64Array(D);
  let k=L.glob;
  w[k++]=2.2;w[k++]=0.6;w[k++]=0.8;w[k++]=-1.6;w[k++]=-0.4;w[k++]=0.12;w[k++]=0.25;w[k++]=0.25;w[k++]=0.12;w[k++]=0.15;w[k++]=0;w[k++]=-0.1;w[k++]=-0.2;w[k++]=0.15;w[k++]=0.2;w[k++]=0;
  for(let ri=0;ri<6;ri++){
    const b=L.reg+ri*10;
    w[b]=0.4;w[b+1]=0.12;w[b+2]=-0.12;w[b+3]=0.3;w[b+4]=0.15;w[b+5]=0.7;w[b+6]=0.35;w[b+7]=-0.3;w[b+8]=0.02;w[b+9]=-0.02;
    if(REGS[ri]==='EU'){w[b+1]=0.3;w[b+2]=-0.3;}
  }
  for(let i=0;i<BGS.length;i++){w[L.bgc+i*2]=0.1;w[L.bgc+i*2+1]=0.05;}
  for(let ri=0;ri<6;ri++)w[L.rinf+ri]=0.18;
  // mano
  for(const k2 of Object.keys(CARDS)){const id=+k2,c=CARDS[id];let v=0;
    if(c.scoring)v=-0.05;
    else if(c.side===X)v=0.03;else if(c.side===opp(X))v=-0.06;
    v+=c.ops*0.01;
    w[L.hand+CARDIDX[id]]=v;}
  k=L.hstat;
  w[k++]=-0.05;w[k++]=0.15;w[k++]=-0.1;w[k++]=0.05;w[k++]=0.05;w[k++]=0.05;w[k++]=0.0;w[k++]=0;
  return w;
}
const DP=24; // rasgos de la política de decisiones opcionales (objetivo, modo, terminar, rango)
const AI=TS.AI={W:{US:null,USSR:null},PI:{US:null,USSR:null},lr:0.004,lambda:0.7,lrPol:0.03};
AI.init=function(saved){
  for(const X of ['US','USSR']){
    AI.W[X]=priorWeights(X);AI.P=AI.P||{};AI.P[X]=Float64Array.from(AI.W[X]);
    if(saved&&saved[X]&&saved[X].length===D)AI.W[X]=Float64Array.from(saved[X]);
    AI.PI[X]=new Float64Array(DP);
    if(saved&&saved.PI&&saved.PI[X]&&saved.PI[X].length===DP)AI.PI[X]=Float64Array.from(saved.PI[X]);
  }
};
AI.exportW=function(){return {US:Array.from(AI.W.US),USSR:Array.from(AI.W.USSR),PI:{US:Array.from(AI.PI.US),USSR:Array.from(AI.PI.USSR)}};};
AI.init();
function dot(w,f){let s=0;for(let i=0;i<D;i++)s+=w[i]*f[i];return s;}
function V(g,X){
  if(g.over)return g.winner===X?1:(g.winner===null?0:-1);
  const f=features(g,X);return Math.tanh(dot(AI.W[X],f));
}
AI.value=V;AI.features=features;AI.isTop=isTop;

/* ---------- utilidades de simulación ---------- */
function cloneLite(g){const lg=g.log,mv=g.moves;g.log=[];g.moves=[];const c=JSON.parse(JSON.stringify(g));g.log=lg;g.moves=mv;return c;}
AI.cloneLite=cloneLite;
function isTop(p){return (p.k==='play'&&!p.extra)||p.k==='headline'||p.k==='trap';}
function hscore(g,id,X){ // prefiltro heurístico de objetivos
  const c=C[id],O=opp(X);const inf=g.inf[id];
  const w=(c.bg?2.5:1)*(c.reg==='EU'?1.3:c.reg==='ME'||c.reg==='AS'?1.15:1);
  const my=inf[si(X)],th=inf[si(O)];
  let v=w;
  const x=TS.ctl(g,id);
  if(x===X)v*=0.3;
  else if(!x)v*=1.0+0.4*Math.min(2,th);
  else v*=1.1+0.3*Math.min(3,th);
  if(my>0)v*=1.15;
  v+=Math.min(th,c.st*2)*0.12;
  return v;
}
function topK(arr,k,fn){
  if(arr.length<=k)return arr;
  const sc=arr.map(x=>[fn(x),x]);sc.sort((a,b)=>b[0]-a[0]);return sc.slice(0,k).map(a=>a[1]);
}
const rnd=()=>Math.random();

/* expectativa tras golpe / realineamiento (evaluación en sitio) */
function dieDist(){return [1,2,3,4,5,6];}
function trialCoup(g,X,id,pts){
  const c=C[id],O=opp(X);const need=c.st*2;let mod=0;
  if(g.tf.lads){mod+=(g.tf.lads===X?1:-1)*((c.reg==='CA'||c.reg==='SA')?1:0);}
  if(g.tf.salt)mod-=1;
  const oi=g.inf[id],xi=si(X),oi_=1-xi;const b0=oi[xi],b1=oi[oi_];
  const mil0=g.mil[X],def0=g.defcon;
  let tot=0;
  for(let d=1;d<=6;d++){
    const t=d+pts+mod;
    if(t>need){const diff=t-need;const rem=Math.min(diff,b1);oi[oi_]=b1-rem;oi[xi]=b0+(diff-rem);}
    else{oi[xi]=b0;oi[oi_]=b1;}
    g.mil[X]=Math.min(5,mil0+pts);
    let v;
    if(c.bg&&!(X==='US'&&g.tf.nsubs)){
      if(def0-1<=1)v=-1;else{g.defcon=def0-1;v=V(g,X);g.defcon=def0;}
    }else v=V(g,X);
    tot+=v;
  }
  oi[xi]=b0;oi[oi_]=b1;g.mil[X]=mil0;g.defcon=def0;
  return tot/6;
}
function realignDist(g,X,id){
  const O=opp(X);
  let ma=H.adjCtl(g,id,X)+(g.inf[id][si(X)]>g.inf[id][si(O)]?1:0);
  let mb=H.adjCtl(g,id,O)+(g.inf[id][si(O)]>g.inf[id][si(X)]?1:0);
  if(X==='US'&&g.tf.irancontra)ma--;if(O==='US'&&g.tf.irancontra)mb--;
  const dist={};
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){const d=(a+ma)-(b+mb);dist[d]=(dist[d]||0)+1/36;}
  return dist;
}
function trialRealign(g,X,id){
  const O=opp(X),xi=si(X),oi_=si(O);const inf=g.inf[id];const bx=inf[xi],bo=inf[oi_];
  const dist=realignDist(g,X,id);let tot=0;
  for(const k of Object.keys(dist)){
    const d=+k,p=dist[k];
    if(d>0){inf[oi_]=Math.max(0,bo-d);inf[xi]=bx;}else if(d<0){inf[xi]=Math.max(0,bx+d);inf[oi_]=bo;}else{inf[xi]=bx;inf[oi_]=bo;}
    tot+=p*V(g,X);
  }
  inf[xi]=bx;inf[oi_]=bo;return tot;
}

/* ---------- política aprendida de decisiones opcionales ----------
   logit(opción) = valor_simulado/T + θ·φ(opción). θ se aprende por gradiente de política (REINFORCE con línea
   base V) a partir del resultado de cada partida; la IA MUESTREA de esa distribución (no repite siempre lo mismo).
   El prefiltro de objetivos también usa θ (empieza igual que la heurística y se desplaza con el aprendizaje). */
const MICRO_T={easy:0.12,medium:0.05,hard:0.025,train:0.06};
const MODEIDX={inf:16,coup:17,real:18};
function tgtFeat(g,X,id,mode){
  const f=new Float64Array(DP),c=C[id],O=opp(X);
  if(!c){f[23]=1;return f;}
  f[0]=hscore(g,id,X)/3;f[1]=c.bg?1:0;const ri=REGS.indexOf(c.reg);if(ri>=0)f[2+ri]=1;
  const inf=g.inf[id];f[8]=inf[si(X)]>0?1:0;f[9]=Math.min(3,inf[si(O)])/3;
  const x=TS.ctl(g,id);f[10]=x===X?1:0;f[11]=x===O?1:0;f[12]=c.st/4;
  f[mode==='coup'?13:mode==='real'?14:15]=1;
  return f;
}
function preScore(g,X,id,mode,pi){ // prefiltro: heurística + corrección aprendida
  const f=tgtFeat(g,X,id,mode);let s=0;for(let i=0;i<20;i++)s+=pi[i]*f[i];
  return hscore(g,id,X)+4*s;
}
function polPick(g,X,items,level,tr,sample){
  if(items.length===1)return items[0].a;
  const T=MICRO_T[level]||0.05,th=AI.PI[X];
  const order=items.map((_,i)=>i).sort((i,j)=>items[j].v-items[i].v);
  order.forEach((i,r)=>{items[i].r=r;});
  const lg=items.map(it=>{const f=it.f;f[20]=it.r===0?1:0;f[21]=it.r===1?1:0;f[22]=it.r>=2?1:0;let z=it.v/T;for(let i=0;i<DP;i++)z+=th[i]*f[i];return z;});
  let mx=-1e9;for(const z of lg)if(z>mx)mx=z;
  const ex=lg.map(z=>Math.exp(z-mx));let S=0;for(const e of ex)S+=e;
  let ch=0;
  if(sample){let r=rnd()*S;for(let i=0;i<ex.length;i++){r-=ex[i];if(r<=0){ch=i;break;}ch=i;}}
  else{for(let i=1;i<lg.length;i++)if(lg[i]>lg[ch])ch=i;}
  if(tr&&sample){
    const E=new Float64Array(DP);for(let i=0;i<items.length;i++){const p=ex[i]/S,f=items[i].f;for(let k=0;k<DP;k++)E[k]+=p*f[k];}
    const d=new Float64Array(DP),fc=items[ch].f;for(let k=0;k<DP;k++)d[k]=fc[k]-E[k];
    tr.pol.push({X:X,delta:d,base:V(g,X)});
  }
  return items[ch].a;
}

/* ---------- política micro (decisiones dentro de una acción) ---------- */
/* La IA no elige un golpe suicida (Crisis de los Misiles) salvo que no tenga otra opción; el motor sí lo permite al humano (FAQ v5 #40). */
function LG(g){const L=TS.legal(g),p=g.pend;if(p&&p.k==='opsmode'&&g.tf.cmc===p.p){const f=L.filter(a=>a.m!=='coup');if(f.length)return f;}return L;}
function microChoose(g,level,noise,tr,sample){
  const p=g.pend,X=p.p;
  const L0=LG(g);
  if(L0.length===1)return L0[0];
  const rr=noise||0;
  if(rr>0&&g.defcon>3&&rnd()<rr)return L0[Math.floor(rnd()*L0.length)];
  const items=[];
  const k=p.k;
  if(k==='ops'||k==='place'){
    const mode=k==='ops'?p.mode:(p.st.mode==='add'?'inf':'rem');
    let tl=L0.filter(a=>a.c!==undefined);
    if(k==='ops'&&mode==='coup'&&g.defcon<=2){const safe=tl.filter(a=>!C[a.c].bg||(X==='US'&&g.tf.nsubs));if(safe.length)tl=safe;}
    const fx=k==='place'?p.st.side:X;
    const cap=(k==='ops'&&mode==='coup')?7:(mode==='real'?7:11);
    let cand;
    const pm=k==='ops'?mode:'inf',pi=AI.PI[X];
    if(k==='place'&&p.st.mode==='add'&&p.st.side!==X){ // colocar influencia del rival (raro): voraz sobre V del que decide
      cand=topK(tl,cap,a=>hscore(g,a.c,p.st.side));
    }else if(k==='place'&&p.st.mode==='rem'){
      cand=topK(tl,cap,a=>hscore(g,a.c,X)*(1+0.3*g.inf[a.c][si(p.st.side)])+4*preScore(g,X,a.c,pm,pi)-4*hscore(g,a.c,X));
    }else cand=topK(tl.filter(a=>a.c!=='ccw'),cap,a=>preScore(g,X,a.c,pm,pi));
    {const cc=tl.find(a=>a.c==='ccw');if(cc)cand.push(cc);}
    for(const a of cand){
      let v;const id=a.c;
      if(id==='ccw'){items.push({a:a,v:V(g,X)+0.05*(1+g.inf.ccw[1]),f:tgtFeat(g,X,'ccw','inf')});continue;}
      if(k==='ops'&&mode==='coup')v=trialCoup(g,X,id,Math.max(1,g.ops.pts+(g.ops.bonus&&!g.ops.bonus.broken?g.ops.bonus.pts:0)));
      else if(k==='ops'&&mode==='real')v=trialRealign(g,X,id);
      else{
        const side=k==='place'?p.st.side:X;const idx=si(side);
        const add=(k==='place'?p.st.mode==='add':true);
        const amt=k==='place'?p.st.amt:1;const old=g.inf[id][idx];
        if(add)g.inf[id][idx]=old+amt;else g.inf[id][idx]=Math.max(0,old-(p.st.all?99:amt));
        v=V(g,X);g.inf[id][idx]=old;
      }
      items.push({a:a,v:v,f:tgtFeat(g,X,id,pm)});
    }
    // «terminar»: opción más, con su propio rasgo aprendido
    const dn=L0.find(a=>a.done);
    if(dn){const f=new Float64Array(DP);f[19]=1;items.push({a:dn,v:V(g,X),f:f});}
    if(!items.length)return L0[0];
    return polPick(g,X,items,level,tr,sample);
  }
  if(k==='opsmode'){
    for(const a of L0){
      const sess=g.ops;const old=sess.mode;sess.mode=a.m;
      const t=TS.opsTargets(g,sess);let b=-9;
      let t2=t;if(a.m==='coup'&&g.defcon<=2){const sf=t.filter(id=>!C[id].bg);if(sf.length)t2=sf;}const cand=topK(t2,5,id=>hscore(g,id,X));
      for(const id of cand){
        let v;
        if(a.m==='coup')v=trialCoup(g,X,id,Math.max(1,sess.pts+(sess.bonus&&!sess.bonus.broken?sess.bonus.pts:0)));
        else if(a.m==='real')v=trialRealign(g,X,id);
        else{const idx=si(X);const o=g.inf[id][idx];g.inf[id][idx]=o+Math.max(1,Math.min(sess.pts,2));v=V(g,X);g.inf[id][idx]=o;}
        if(v>b)b=v;
      }
      sess.mode=old;{const f=new Float64Array(DP);f[MODEIDX[a.m]||15]=1;items.push({a:a,v:b,f:f});}
    }
    return items.length?polPick(g,X,items,level,tr,sample):L0[0];
  }
  // genérico: clonar y aplicar
  const cands=L0.length>14?topK(L0,14,a=>rnd()):L0;
  for(const a of cands){
    const c=cloneLite(g);
    try{TS.act(c,a,true);}catch(e){continue;}
    items.push({a:a,v:V(c,X),f:new Float64Array(DP)});
  }
  return items.length?polPick(g,X,items,level,tr,sample):L0[0];
}
function finishSim(c,level,noise){
  let guard=0;
  while(!c.over&&c.pend&&!isTop(c.pend)&&guard++<120){
    const a=microChoose(c,level,noise,null,false);
    if(!TS.act(c,a,true))break;
  }
  return c;
}

/* ---------- decisiones de nivel superior ---------- */
function optionList(g,X){return LG(g);}
function evalOption(g,X,ans,level,noise){
  const c=cloneLite(g);
  TS.act(c,ans,true);
  finishSim(c,level,noise);
  return c;
}
function sampleUnseen(g,X){ // determinización: mano del rival a partir de cartas no vistas
  const c=cloneLite(g);const O=opp(X);
  const pool=sideUnseen(g,X);
  const n=c.hands[O].length;
  TS.shuffle(c,pool);
  const hand=pool.slice(0,n);
  const rest=pool.slice(n);
  c.hands[O]=hand;
  // el mazo = resto (solo cartas no vistas) ; mantiene tamaño aproximado
  c.deck=rest.slice();
  TS.shuffle(c,c.deck);
  return c;
}
function softmaxPick(items,vals,T){
  if(T<=0){let bi=0;for(let i=1;i<vals.length;i++)if(vals[i]>vals[bi])bi=i;return items[bi];}
  let mx=-9;for(const v of vals)if(v>mx)mx=v;
  const ex=vals.map(v=>Math.exp((v-mx)/T));let s=0;for(const e of ex)s+=e;
  let r=rnd()*s;for(let i=0;i<ex.length;i++){r-=ex[i];if(r<=0)return items[i];}
  return items[items.length-1];
}
const LEVELS={
  easy:{T:0.22,noise:0.18,rand:0.18,look:0,cands:6},
  medium:{T:0.05,noise:0.03,rand:0.0,look:0,cands:10},
  hard:{T:0.02,noise:0,rand:0,look:1,cands:14},
  train:{T:0.07,noise:0.04,rand:0,look:0,cands:10}
};
AI.LEVELS=LEVELS;

function chooseTop(g,level){
  const p=g.pend,X=p.p,cfg=LEVELS[level]||LEVELS.medium;
  let L0=LG(g);
  if(L0.length===1)return L0[0];
  if(cfg.rand&&g.defcon>3&&rnd()<cfg.rand){
    // jugada aleatoria pero sensata: evita golpes en DEFCON 2 etc. (la validez la garantiza el motor)
    return L0[Math.floor(rnd()*L0.length)];
  }
  // poda de opciones por heurística barata
  let items=L0;
  if(p.k==='play'&&items.length>cfg.cands*1.5&&g.defcon>3){
    const pre=items.map(a=>{
      if(a.k==='cmc')return [0.3,a];
      const c=CARDS[a.c];let s=0;
      if(a.m==='e'){s=c.scoring?(0.5):(c.side===X||c.side==='N'?0.55:0.2);if(c.scoring){const st=TS.regionStatus(g,SCOREREG[a.c]||'EU');}}
      else if(a.m==='space')s=0.25+(c.side===opp(X)?0.5:0);
      else s=0.3+0.04*c.ops+(c.side===opp(X)?0.15:0);
      return [s+rnd()*0.05,a];
    });
    pre.sort((a,b)=>b[0]-a[0]);
    // garantiza diversidad: al menos mejores del prefiltro
    items=pre.slice(0,Math.max(cfg.cands,8)).map(x=>x[1]);
    // añade siempre las cartas de puntuación y la carta de China si existen
    for(const a of L0){if(items.indexOf(a)<0&&(CARDS[a.c]&&CARDS[a.c].scoring))items.push(a);}
  }
  const vals=[];
  const sims=[];
  for(const a of items){
    const c=evalOption(g,X,a,level,cfg.noise);
    sims.push(c);vals.push(V(c,X));
  }
  // búsqueda con respuesta del rival (difícil)
  if(cfg.look&&p.k==='play'&&items.length>1){
    const order=vals.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]).slice(0,3).map(x=>x[1]);
    for(const i of order){
      const c=sims[i];
      if(c.over||!c.pend||c.pend.p===X||!isTop(c.pend)){continue;}
      // determinización: sustituye la mano rival
      const d=sampleUnseen(c,X);
      // la mano del propio X se conserva en c
      if(d.over||!d.pend||!isTop(d.pend))continue;
      let tot=0,n=0;
      const reply=chooseOpp(d,X);
      if(reply){vals[i]=0.5*vals[i]+0.5*V(reply,X);}
    }
  }
  return softmaxPick(items,vals,cfg.T);
}
function chooseOpp(d,X){ // mejor respuesta voraz del rival en el estado d (determinizado)
  const O=d.pend.p;const L0=LG(d);
  let items=L0;
  if(items.length>8){
    items=topK(L0,8,a=>{const c=CARDS[a.c];if(!c)return 0;let s=0.3+0.05*c.ops;if(a.m==='e')s+=c.side===O?0.3:0;if(c.scoring)s+=0.2;return s+rnd()*0.05;});
  }
  let bv=-9,bc=null;
  for(const a of items){
    const c=evalOption(d,O,a,'medium',0);
    const v=V(c,O);if(v>bv){bv=v;bc=c;}
  }
  return bc;
}

/* ---------- API principal ---------- */
AI.choose=function(g,level,tr){
  const p=g.pend;if(!p)return null;
  level=level||'medium';
  const cfg=LEVELS[level]||LEVELS.medium;
  if(isTop(p)||p.k==='play')return chooseTop(g,level,tr);
  const noise=cfg.noise*1.5;
  return microChoose(g,level,noise,tr||null,true);
};

/* ---------- aprendizaje por refuerzo (TD(λ)) ---------- */
AI.newTrace=function(){return {US:[],USSR:[],pol:[]};};
AI.record=function(g,tr){
  const p=g.pend;if(!p||!isTop(p))return;
  for(const X of ['US','USSR']){
    tr[X].push(Float64Array.from(features(g,X)));
  }
};
AI.learn=function(tr,winner,opts){
  opts=opts||{};
  const lr=opts.lr||AI.lr,lam=opts.lambda!==undefined?opts.lambda:AI.lambda;
  let total=0;
  for(const X of ['US','USSR']){
    const seq=tr[X];if(!seq.length)continue;
    const R=winner===X?1:(winner===null?0:-1);
    const w=AI.W[X];
    // V de cada estado
    const vs=seq.map(f=>Math.tanh(dot(w,f)));
    // λ-retornos hacia atrás
    let G=R;const T=seq.length;
    for(let t=T-1;t>=0;t--){
      const next=(t===T-1)?R:vs[t+1];
      G=(1-lam)*next+lam*G;
      if(t===T-1)G=R;
      const err=G-vs[t];
      const g1=err*(1-vs[t]*vs[t])*lr;
      const f=seq[t];
      for(let i=0;i<D;i++)w[i]+=g1*f[i];
      total+=Math.abs(err);
    }
    const pull=opts.pull!==undefined?opts.pull:0.01,P=AI.P[X];
    for(let i=0;i<D;i++)w[i]+=pull*(P[i]-w[i]);
  }
  // política de decisiones opcionales: REINFORCE con línea base V (ventaja = resultado − V del estado)
  if(tr.pol&&tr.pol.length){
    const lp=opts.lrPol!==undefined?opts.lrPol:AI.lrPol;
    for(const r of tr.pol){
      const R=winner===r.X?1:(winner===null?0:-1),adv=R-r.base,th=AI.PI[r.X];
      for(let k=0;k<DP;k++){let v=th[k]+lp*adv*r.delta[k];th[k]=v>3?3:v<-3?-3:v;}
    }
    for(const X of ['US','USSR']){const th=AI.PI[X];for(let k=0;k<DP;k++)th[k]*=0.9995;} // olvido suave
  }
  return total;
};
})(typeof window!=='undefined'?window.TS:globalThis.TS);
