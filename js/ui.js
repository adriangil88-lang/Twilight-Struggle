/* Twilight Struggle — interfaz (responsive, PWA) */
(function(){
'use strict';
const TS=window.TS,C=TS.C,CARDS=TS.CARDS,opp=TS.opp,AI=TS.AI;
const $=s=>document.querySelector(s);
const SN=s=>s==='US'?'EEUU':'URSS';
const si=s=>s==='US'?0:1;
const MODE={e:'Evento',inf:'Influencia',real:'Realineamiento',coup:'Golpe de Estado',space:'Carrera Espacial'};
const MODEH={e:'Activa el texto de la carta',inf:'Añade influencia (1 Op = 1, o 2 si controla el rival)',real:'Tira dados para eliminar influencia rival',coup:'Tira dado: elimina influencia rival; baja DEFCON si es país clave',space:'Descarta para avanzar en la carrera (necesita Ops mínimas)'};
const REGN={EU:'Europa',AS:'Asia',ME:'Oriente M.',CA:'C. América',SA:'S. América',AF:'África'};
const REGCOL={EU:'#5c7fa8',AS:'#c9a24a',ME:'#5da05d',CA:'#b86b7a',SA:'#8a62b8',AF:'#b0763f'};
const MAPW=3268,MAPH=2110;
const SPD=()=>cfg&&cfg.speed==='fast'?0:(cfg&&cfg.speed==='slow'?2:1);
const SPDN={slow:'½×',normal:'×1',fast:'⚡'};
let confirmOn=false,hideTok=false,paused=false,prevInf=null,gFly=null,lastTap={id:null,t:0};
let G=null,cfg=null,busy=false,trace=null,lastViewer=null,curtainFor=null,sel=null,tapQueue=null;
const LS={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}},del(k){try{localStorage.removeItem(k);}catch(e){}}};
confirmOn=(function(){try{return localStorage.getItem('ts_confirm')==='1';}catch(e){return false;}})();
const A=p=>(window.TS_ASSETS&&window.TS_ASSETS[p])||p;
const cardName=id=>CARDS[id]?CARDS[id].name:('#'+id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function toast(t,ms){const e=$('#toast');e.textContent=t;try{const pr=$('#prompt');const r=pr&&pr.getBoundingClientRect();e.style.setProperty('--toast-b',(r&&r.height?innerHeight-r.top+8:90)+'px');}catch(_){}e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),ms||1800);}

/* ================= IA: pesos ================= */
function initAI(){
  let saved=null;
  try{const s=LS.get('ts_ai_w');if(s)saved=JSON.parse(s);}catch(e){}
  AI.init(saved||TS.AI_PRETRAINED||null);
}
function saveAI(){LS.set('ts_ai_w',JSON.stringify(AI.exportW()));}

/* ================= mapa ================= */
const NS='http://www.w3.org/2000/svg';
const NODE={};let svg,gLines,gTrk,gNodes,gHi,vb={x:0,y:0,w:MAPW,h:MAPH},dragMoved=false;
function el(n,a,p){const e=document.createElementNS(NS,n);if(a)for(const k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);return e;}
function buildMap(){
  svg=$('#map');svg.innerHTML='';
  el('image',{href:A('assets/orig/board.webp'),x:0,y:0,width:MAPW,height:MAPH,preserveAspectRatio:'none'},svg);
  TS.FX.defs(svg);
  gLines=el('g',{},svg);gTrk=el('g',{},svg);gNodes=el('g',{},svg);gHi=el('g',{},svg);gFly=el('g',{},svg);
  for(const c of TS.COUNTRIES.concat([C.ccw])){
    const g=el('g',{class:'cn'+(c.bg?' bgc':''),transform:`translate(${c.x},${c.y})`,'data-id':c.id},gNodes);
    el('rect',{class:'bg',x:-71,y:-48,width:142,height:96,rx:6},g);
    if(c.ccw)g.style.display='none';
    const ctl=el('image',{class:'mk ctl',x:-76,y:-54,width:152,height:108,display:'none'},g);
    if(!c.ccw)el('image',{class:'box',href:A('assets/orig/c-'+c.id+'.webp'),x:-66.5,y:-44.5,width:133,height:89},g);
    const twb=c.id==='taiwan'?el('image',{class:'twb',href:A('assets/orig/tw-bg.webp'),x:-66.5,y:-44.5,width:133,height:23,display:'none'},g):null;
    const dUS=el('image',{class:'mk dUS',x:-66.5,y:-44.5,width:133,height:89,display:'none'},g);
    const dSU=el('image',{class:'mk dSU',x:-66.5,y:-44.5,width:133,height:89,display:'none'},g);
    el('rect',{class:'veil',x:-66.5,y:-44.5,width:133,height:89,rx:2},g);
    const tUS=null,tSU=null;
    NODE[c.id]={g,dUS,dSU,tUS,tSU,ctl,twb,iu:0,is:0,ck:''};
    let lp=null,lpF=false;
    g.addEventListener('pointerdown',()=>{lpF=false;clearTimeout(lp);lp=setTimeout(()=>{if(!dragMoved){lpF=true;showCountry(c.id);}},600);});
    ['pointerup','pointerleave','pointercancel'].forEach(ev=>g.addEventListener(ev,()=>clearTimeout(lp)));
    g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',c.es);
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onCountry(c.id,true);}});
    g.addEventListener('click',()=>{if(dragMoved||lpF)return;onCountry(c.id);});
  }
  applyVB();
}
function cont(){const r=$('#mapwrap').getBoundingClientRect();return {w:r.width||1,h:r.height||1};}
function applyVB(){
  const r=cont();const asp=r.w/r.h;
  let w=Math.max(380,Math.min(vb.w,MAPW*1.15)),h=w/asp;
  if(h>MAPH){h=MAPH;w=h*asp;} // contenedor alto: el mapa llena la altura (sin banda vacía)
  vb.w=w;vb.h=h;
  vb.x=Math.min(Math.max(vb.x,-w*0.15),MAPW-w*0.85);vb.y=Math.min(Math.max(vb.y,-h*0.15),MAPH-h*0.85);
  svg.setAttribute('viewBox',`${vb.x} ${vb.y} ${w} ${h}`);
  svg.classList.add('moving');clearTimeout(applyVB.t);applyVB.t=setTimeout(()=>svg.classList.remove('moving'),160);
}
function fitTarget(){
  const r=cont();const asp=r.w/r.h;
  if(asp<1.1){const b1=regionBox('EU'),b2=regionBox('ME');const t=boxVB(b1[0]-100,b1[1],b2[2]+100,b2[3]+200,asp);
    if(t.h>MAPH){const cx=t.x+t.w/2;const h=MAPH,w=h*asp;return {x:cx-w/2,y:0,w:w,h:h};} // tableta vertical: sin franjas vacías
    t.y=Math.max(0,Math.min(t.y,MAPH-t.h));return t;}
  let w=MAPW,h=MAPH;if(w/h<asp)w=h*asp;else h=w/asp;
  return {x:(MAPW-w)/2,y:(MAPH-h)/2,w:w,h:h};
}
function boxVB(x0,y0,x1,y1,asp,pad){
  pad=pad===undefined?120:pad;let w=x1-x0+pad*2,h=y1-y0+pad*2;
  if(w/h<asp)w=h*asp;else h=w/asp;
  if(h>MAPH){h=MAPH;w=h*asp;} // contenedor alto: nunca mostrar franjas vacías sobre/bajo el mapa
  if(w>MAPW){w=MAPW;h=w/asp;}
  let x=(x0+x1)/2-w/2,y=(y0+y1)/2-h/2;
  x=Math.max(0,Math.min(x,MAPW-w));y=Math.max(0,Math.min(y,MAPH-h));
  return {x:x,y:y,w:w,h:h};
}
let userMoved=false;
function fitAll(){userMoved=false;vb=fitTarget();applyVB();}
function zoomTo(x0,y0,x1,y1,pad){const r=cont();animVB(boxVB(x0,y0,x1,y1,r.w/r.h,pad||160));}
let anim=null;
function animVB(t){
  cancelAnimationFrame(anim);const s={...vb},t0=performance.now();
  const step=now=>{const k=Math.min(1,(now-t0)/320),e=1-Math.pow(1-k,3);
    vb={x:s.x+(t.x-s.x)*e,y:s.y+(t.y-s.y)*e,w:s.w+(t.w-s.w)*e,h:s.h+(t.h-s.h)*e};applyVB();if(k<1)anim=requestAnimationFrame(step);};
  anim=requestAnimationFrame(step);
}
function regionBox(reg){
  let a=1e9,b=1e9,c=-1e9,d=-1e9;
  for(const x of TS.COUNTRIES){if(x.reg!==reg)continue;a=Math.min(a,x.x);b=Math.min(b,x.y);c=Math.max(c,x.x);d=Math.max(d,x.y);}
  return [a,b,c,d];
}
function zoomBy(f,cx,cy){
  userMoved=true;
  const r=cont();const nx=cx===undefined?vb.x+vb.w/2:cx,ny=cy===undefined?vb.y+vb.h/2:cy;
  const nw=Math.max(380,Math.min(MAPW*1.1,vb.w*f));const k=nw/vb.w;
  vb={x:nx-(nx-vb.x)*k,y:ny-(ny-vb.y)*k,w:nw,h:vb.h*k};applyVB();
}
function setupGestures(){
  const wrap=$('#mapwrap');const pts=new Map();let last=null,pd=0;
  const toMap=(cx,cy)=>{const r=svg.getBoundingClientRect();return [vb.x+(cx-r.left)/r.width*vb.w,vb.y+(cy-r.top)/r.height*vb.h];};
  wrap.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;pts.set(e.pointerId,[e.clientX,e.clientY]);dragMoved=false;last=null;pd=0;cancelAnimationFrame(anim);});
  window.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId))return;const o=pts.get(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);
    const r=svg.getBoundingClientRect();
    if(pts.size===1){const dx=e.clientX-o[0],dy=e.clientY-o[1];
      if(!dragMoved&&Math.hypot(dx,dy)<5)return;
      if(!dragMoved){dragMoved=true;userMoved=true;}
      vb.x-=dx/r.width*vb.w;vb.y-=dy/r.height*vb.h;applyVB();}
    else if(pts.size===2){dragMoved=true;
      const a=[...pts.values()];const d=Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]);
      const mx=(a[0][0]+a[1][0])/2,my=(a[0][1]+a[1][1])/2;
      if(pd>0){const [cx,cy]=toMap(mx,my);zoomBy(pd/d,cx,cy);}
      pd=d;}
  });
  const up=e=>{pts.delete(e.pointerId);pd=0;if(pts.size===0)setTimeout(()=>{dragMoved=false;},30);};
  window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  wrap.addEventListener('wheel',e=>{e.preventDefault();const [cx,cy]=toMap(e.clientX,e.clientY);zoomBy(e.deltaY>0?1.15:1/1.15,cx,cy);},{passive:false});
  $('#zVid').onclick=()=>replayRival();
  $('#zEye').onclick=()=>{hideTok=!hideTok;svg.classList.toggle('notokens',hideTok);$('#zEye').style.opacity=hideTok?.5:1;if(G)renderMap();toast(hideTok?'Mapa sin fichas':'Fichas visibles',1200);};
  $('#zIn').onclick=()=>zoomBy(1/1.4);$('#zOut').onclick=()=>zoomBy(1.4);$('#zFit').onclick=()=>{animVB(fitTarget());userMoved=false;};
  wrap.addEventListener('click',e=>{ // tap en el mapa sin tocar país: elegir el más cercano (≤28 px)
    if(dragMoved||e.target.closest('.cn,button,select,#banner'))return;
    const r=svg.getBoundingClientRect(),k=r.width/vb.w;let best=null,bd=28;
    for(const c of TS.COUNTRIES){if(c.ccw)continue;const px=r.left+(c.x-vb.x)*k,py=r.top+(c.y-vb.y)*k;const d=Math.hypot(px-e.clientX,py-e.clientY);if(d<bd){bd=d;best=c.id;}}
    if(best)onCountry(best);});
  try{new ResizeObserver(()=>{if(!userMoved&&G){vb=fitTarget();applyVB();}}).observe($('#mapwrap'));}catch(_){}
  let lastAsp=cont().w/cont().h;
  window.addEventListener('resize',()=>{const c=cont(),a=c.w/c.h;if(Math.abs(a-lastAsp)/lastAsp>0.3){lastAsp=a;vb=fitTarget();}applyVB();});
  window.addEventListener('orientationchange',()=>setTimeout(()=>{const c=cont();lastAsp=c.w/c.h;vb=fitTarget();applyVB();},350));
  const rb=$('#regbar');rb.innerHTML='';
  for(const r of ['EU','AS','ME','CA','SA','AF']){const b=document.createElement('button');b.textContent=REGN[r];b.onclick=()=>{userMoved=true;const bx=regionBox(r);zoomTo(bx[0],bx[1],bx[2],bx[3]);};rb.appendChild(b);}
}

/* ================= decisiones ================= */
function ctrl(side){
  if(cfg.mode==='host'||cfg.mode==='guest')return side===cfg.human?'human':'remote';
  if(cfg.mode==='hot')return 'human';
  if(cfg.mode==='aivai')return 'ai';
  return side===cfg.human?'human':'ai';
}
function viewer(){
  if(cfg.mode==='hot')return G.pend?G.pend.p:(lastViewer||'US');
  if(cfg.mode==='aivai')return 'US';
  return cfg.human;
}
function recordIfTop(){
  if(!G.pend||!AI.isTop(G.pend))return;
  if(!trace)trace=AI.newTrace();
  AI.record(G,trace);
}
let waitingRemote=false;
function describeAns(a){
  const p=G.pend,cn=id=>C[id]?C[id].es:id;if(!p)return 'Ejecutar acción';
  if(a.done)return 'Terminar esta acción';
  if(a.k==='cmc')return 'Retirar los misiles de Cuba';
  switch(p.k){
    case 'play':return `Jugar <b>${esc(cardName(a.c))}</b> como <b>${MODE[a.m]}</b>`;
    case 'headline':return `Elegir <b>${esc(cardName(a.c))}</b> como titular`;
    case 'trap':return `Descartar <b>${esc(cardName(a.c))}</b>`;
    case 'opsmode':return `Usar las Ops para <b>${MODE[a.m]}</b>`;
    case 'ops':return `${p.mode==='inf'?'Añadir influencia en':p.mode==='real'?'Realinear':'Dar un golpe de Estado en'} <b>${esc(cn(a.c))}</b>`;
    case 'place':return `${p.st.mode==='add'?'Colocar':'Quitar'} influencia ${SN(p.st.side)} en <b>${esc(cn(a.c))}</b>`;
    case 'country':return a.c?`Elegir <b>${esc(cn(a.c))}</b>`:'No elegir ningún país';
    case 'card':case 'cards':return a.c?`Elegir la carta <b>${esc(cardName(a.c))}</b>`:'No elegir ninguna carta';
    case 'choice':{const o=p.o.find(x=>x.i===a.i);return `Elegir: <b>${esc(o&&o.l||'opción')}</b>`;}
  }
  return 'Ejecutar acción';
}
function showConfirm(a){
  const m=$('#modal');m.classList.remove('hidden');
  const p=G.pend;
  m.firstElementChild.innerHTML=`<h2>¿Confirmar acción?</h2><p style="font-size:16px">${describeAns(a)}</p>${(a.c&&C[a.c]&&previewText(a.c))?'<p style="color:var(--gold);font-size:13px">'+esc(previewText(a.c))+'</p>':''}
  <div class="row"><button id="cNo">Cancelar</button><button id="cHelp">❓ Reglas</button><button class="pri" id="cOk">Confirmar</button></div>`;
  $('#cNo').onclick=()=>{closeModal();sel=null;renderHand();renderPrompt();};
  $('#cHelp').onclick=()=>showHelpFor(a.c||G.curCard,a.m?[a.m]:(p.mode?[p.mode]:[]),()=>showConfirm(a));
  $('#cOk').onclick=()=>{closeModal();doActNow(a);};
}
function doAct(ans){
  if(busy)return false;
  if(confirmOn&&G&&G.pend&&!(G.over)){showConfirm(ans);return true;}
  return doActNow(ans);
}
function doActNow(ans){
  if(busy)return false;
  if(cfg.mode==='guest'){TS.Net.send({t:'ans',ans:ans});waitingRemote=true;sel=null;renderPrompt();return true;}
  recordIfTop();
  const ok=TS.act(G,ans);
  if(!ok){toast('Acción no válida');return false;}
  afterAct();return true;
}
function afterAct(){
  sel=null;save();
  loop();
}
function getSaves(){try{return JSON.parse(LS.get('ts_saves')||'[]');}catch(e){return [];}}
function putSaves(a){
  a.sort((x,y)=>y.t-x.t);a=a.slice(0,6);
  while(a.length){try{LS.set('ts_saves',JSON.stringify(a));return;}catch(e){a.pop();}}
}
function saveName(){
  const md={ai:'Vs IA '+({easy:'fácil',medium:'media',hard:'difícil'}[cfg.level]||''),hot:'2 jugadores',aivai:'IA vs IA'}[cfg.mode]||cfg.mode;
  return md+(cfg.mode==='ai'?' · tú '+SN(cfg.human):'')+' · Turno '+G.turn+' · PV '+(G.vp>0?'EEUU +'+G.vp:G.vp<0?'URSS +'+(-G.vp):'0');
}
function save(){
  if(!G||!cfg||cfg.mode==='host'||cfg.mode==='guest')return;
  if(!cfg.slotId)cfg.slotId='s'+Date.now();
  const a=getSaves().filter(x=>x.id!==cfg.slotId);
  a.push({id:cfg.slotId,name:saveName(),t:Date.now(),cfg:cfg,g:Object.assign({},G,{log:G.log.slice(-250)}),hist:hist.slice(-60)});
  putSaves(a);
}
function delSave(id){putSaves(getSaves().filter(x=>x.id!==id));}
function broadcast(){if(cfg.mode==='host')TS.Net.send({t:'state',guestSide:opp(cfg.human),g:TS.viewFor(G,opp(cfg.human))});}
function loop(){
  cfg.minDef=Math.min(cfg.minDef||5,G.defcon);
  if(cfg.mode==='host')broadcast();
  pushHist();
  render();
  if(G.over){return onOver();}
  const p=G.pend;if(!p)return;
  if(cfg.mode==='guest'){renderPrompt();if(ctrl(p.p)==='human')autoFocus();return;}
  if(ctrl(p.p)==='remote'){const one=forcedAction();if(one){setTimeout(()=>{if(viewing)return;if(TS.act(G,one)){save();loop();}else renderPrompt();},300);return;}renderPrompt();return;}
  if(ctrl(p.p)==='ai'){
    busy=true;
    const fast=SPD()===0,mult=SPD()||1;
    if(cfg.mode==='aivai'&&paused&&!loop.step){busy=false;renderPrompt();return;}
    loop.step=false;
    const delay=fast?10:(cfg.mode==='aivai'?(AI.isTop(p)?1400:500):(AI.isTop(p)?900:520))*mult;
    setTimeout(()=>{
      if(viewing){busy=false;resumeAfterView=true;return;}
      if(!trace)trace=AI.newTrace();let a;try{a=AI.choose(G,cfg.level,trace);}catch(e){console.error(e);a=TS.legal(G)[0];}
      recordIfTop();
      busy=false;
      const lastMv=G.moves[G.moves.length-1];
      if(!TS.act(G,a)){console.warn('IA acción inválida',a);TS.act(G,TS.legal(G)[0]);}
      aiFollow(lastMv);
      save();loop();
    },delay);
  }else{
    const one=forcedAction();
    if(one&&!viewing){
      busy=true;autoSingle.n=(autoSingle.n||0)+1;
      setTimeout(()=>{busy=false;if(viewing){resumeAfterView=true;return;}
        recordIfTop();
        if(!TS.act(G,one)){autoSingle.n=99;renderPrompt();return;}
        save();loop();},SPD()===0?10:340*SPD());
      return;
    }
    autoSingle.n=0;
    if(cfg.mode==='hot'&&lastViewer!==p.p&&curtainFor!==G.pid){showCurtain(p.p);}
    lastViewer=p.p;
    onHumanTurn();
    renderPrompt();autoFocus();
  }
}
/* acciones sin decisión: si solo hay una jugada legal, la ejecuta el motor */
function autoSingle(){}
function forcedAction(){
  if(LS.get('ts_auto')==='0'||(autoSingle.n||0)>80||!G||!G.pend||G.over)return null;
  let L;try{L=TS.legal(G);}catch(e){return null;}
  return L&&L.length===1?L[0]:null;
}
/* velocidad de la IA y cámara guiada */
function spdSeg(){return `<div class="seg spd" id="spdSeg" aria-label="Velocidad de la IA">${['slow','normal','fast'].map(v=>`<button data-v="${v}" class="${(cfg.speed||'normal')===v?'on':''}">${SPDN[v]}</button>`).join('')}</div>`;}
function wireSpd(){const sg=$('#spdSeg');if(!sg)return;sg.querySelectorAll('button').forEach(b=>b.onclick=()=>{cfg.speed=b.dataset.v;save();sg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));});}
function movesSince(last){const a=G.moves;if(!last)return a.slice(-6);const i=a.lastIndexOf(last);return i>=0?a.slice(i+1):a.slice(-6);}
function camTo(ms){
  const pts=[];let reg=null;
  for(const m of ms){if(m.c&&C[m.c])pts.push(C[m.c]);else if(m.k==='score'&&m.reg&&m.reg!=='SEA')reg=m.reg;}
  if(pts.length){
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const c of pts){x0=Math.min(x0,c.x);y0=Math.min(y0,c.y);x1=Math.max(x1,c.x);y1=Math.max(y1,c.y);}
    zoomTo(x0,y0,x1,y1,pts.length===1?430:260);return true;
  }
  if(reg){const b=regionBox(reg);zoomTo(b[0],b[1],b[2],b[3]);return true;}
  return false;
}
function aiCaption(ms,hold){
  const items=ms.map(describeMove).filter(Boolean).slice(0,3);if(!items.length)return;
  let b=$('#aicap');if(!b){b=document.createElement('div');b.id='aicap';$('#mapwrap').appendChild(b);}
  const play=ms.find(m=>m.k==='play');
  b.innerHTML=(play?`<img alt="" src="${A('assets/cards/'+play.card+'.webp')}">`:'')+`<div>${items.map(i=>`<div class="${i.s||''}">${i.t}</div>`).join('')}</div>`;
  b.style.display='flex';clearTimeout(aiCaption.t);aiCaption.t=setTimeout(()=>{b.style.display='none';},hold||1800*(SPD()||1));
}
function aiFollow(last){
  if(SPD()===0||viewing||!G||G.over)return;
  const ms=movesSince(last);if(!ms.length)return;
  if(cfg.mode!=='aivai'&&LS.get('ts_cam')!=='0')camTo(ms);
  aiCaption(ms);
}
let lastFocus=null;
function autoFocus(){
  const t=targetSet();if(!t||!t.size)return;
  const regs=new Set();for(const id of t)regs.add(C[id].reg);
  if(regs.size!==1)return;const r=[...regs][0];
  if(lastFocus===r+G.turn+G.ar)return;lastFocus=r+G.turn+G.ar;
  const b=regionBox(r);zoomTo(b[0],b[1],b[2],b[3]);
}
function showCurtain(side){
  curtainFor=G.pid;
  const c=$('#curtain');c.classList.remove('hidden');
  c.innerHTML=`<div><h1>Turno de ${SN(side)}</h1><p>Pasa el dispositivo al jugador de ${SN(side)}.<br>Nadie más debe mirar la pantalla.</p><button class="pri" style="font-size:18px;padding:14px 26px">Soy ${SN(side)} — continuar</button></div>`;
  c.querySelector('button').onclick=()=>{c.classList.add('hidden');renderHand();renderPrompt();};
}
function onOver(){
  if(cfg.mode!=='aivai'&&trace&&cfg.mode==='ai'){
    try{AI.learn(trace,G.winner,{lr:0.0025});saveAI();}catch(e){console.error(e);}
  }
  trace=null;if(cfg.slotId)delSave(cfg.slotId);
  const w=G.winner;
  try{TS.Extras.record({mode:cfg.mode==='host'||cfg.mode==='guest'?'online':cfg.mode,online:cfg.mode==='host'||cfg.mode==='guest',level:cfg.level,human:cfg.human,winner:w,reason:G.reason,turn:G.turn,vp:G.vp,scenario:(G.opts&&G.opts.scenario)||'',minDef:cfg.minDef||5});}catch(e){console.error(e);}
  TS.FX.sound(/DEFCON/.test(G.reason||'')?'nuke':(cfg.mode==='ai'&&w!==cfg.human?'lose':'win'));
  const mine=(cfg.mode==='ai'||cfg.mode==='host'||cfg.mode==='guest')?(w===cfg.human):null;
  const m=$('#modal');m.classList.remove('hidden');
  $('#modalBox').innerHTML=`<h2>${w?(mine===true?'🏆 ¡Victoria!':mine===false?'Derrota':'Victoria de '+SN(w)):'Empate'}</h2>
  <p><b>${w?SN(w)+' gana':'Empate'}.</b> ${esc(G.reason||'')}</p>
  <p>Turno ${G.turn} · PV ${G.vp>0?'EEUU +'+G.vp:G.vp<0?'URSS +'+(-G.vp):'0'} · DEFCON ${G.defcon}</p>
  ${cfg.mode==='ai'?'<p style="color:var(--mut)">La IA ha aprendido de esta partida (se guarda en este dispositivo).</p>':''}
  <div class="row"><button class="pri" id="mNew">Nueva partida</button><button id="mRep">▶ Repetición</button><button id="mLog">Ver registro</button></div>`;
  $('#mNew').onclick=()=>{m.classList.add('hidden');showSetup();};
  $('#mRep').onclick=()=>{m.classList.add('hidden');showHistory(true);};
  $('#mLog').onclick=()=>{m.classList.add('hidden');$('#side').classList.add('open');};
}

/* ================= abandonar / tablas / emotes / reconexión ================= */
function doResign(side){
  if(cfg.mode==='guest'){TS.Net.send({t:'resign'});return;}
  if(cfg.mode==='aivai'){return;}
  const w=opp(side);
  TS.endGame(G,w,SN(side)+' abandona la partida');
  save();loop();
}
function offerDraw(){
  if(cfg.mode==='guest'){TS.Net.send({t:'draw'});}else{TS.Net.send({t:'drawask'});}
  toast('Propuesta de tablas enviada');
}
function askDraw(){
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML='<h2>Tablas</h2><p>Tu rival propone terminar la partida en tablas.</p><div class="row"><button class="pri" id="dOk">Aceptar</button><button id="dNo">Rechazar</button></div>';
  $('#dOk').onclick=()=>{closeModal();if(cfg.mode==='host'){TS.endGame(G,null,'Tablas acordadas');loop();}else TS.Net.send({t:'drawok'});};
  $('#dNo').onclick=()=>{closeModal();TS.Net.send({t:'drawno'});};
}
function netMsgCommon(msg){
  if(msg.t==='emote'){TS.Extras.showEmote(msg.e,'Rival');return true;}
  if(msg.t==='drawask'||msg.t==='draw'){askDraw();return true;}
  if(msg.t==='drawno'){toast('El rival rechaza las tablas');return true;}
  if(msg.t==='drawok'&&cfg.mode==='host'){TS.endGame(G,null,'Tablas acordadas');loop();return true;}
  if(msg.t==='resign'&&cfg.mode==='host'){doResign(opp(cfg.human));return true;}
  return false;
}
function lostConn(){
  if(!cfg||G&&G.over)return;
  const m=$('#modal');m.classList.remove('hidden');
  const host=cfg.mode==='host';
  m.firstElementChild.innerHTML=`<h2>Conexión perdida</h2><p>Se ha cortado la conexión con tu rival. ${host?'Puedes generar un nuevo código para que vuelva a entrar: la partida continúa donde se quedó.':'Pide al anfitrión un nuevo código y pégalo para reanudar la partida.'}</p>
  <div class="row"><button class="pri" id="rcGo">Reconectar</button><button id="rcX">Seguir sin conexión</button></div>`;
  $('#rcX').onclick=closeModal;
  $('#rcGo').onclick=()=>{if(host)startHostFlow({human:cfg.human,optional:cfg.optional,scenario:cfg.scenario,house:cfg.house},true);else startJoinFlow();};
}

/* ================= interacción ================= */
function legalList(){return G&&G.pend?TS.legal(G):[];}
function targetSet(){
  const p=G&&G.pend;if(!p||ctrl(p.p)!=='human')return null;
  if(p.k==='ops'||p.k==='place'||p.k==='country'){const s=new Set();for(const a of TS.legal(G))if(a.c)s.add(a.c);return s;}
  return null;
}
function tapZoomOn(){return LS.get('ts_tapzoom')!=='0'&&matchMedia('(pointer:coarse)').matches;}
function onCountry(id,force){
  const t=targetSet();
  if(!force&&tapZoomOn()&&vb.w>1500&&!viewing){
    const c0=C[id];zoomTo(c0.x-1,c0.y-1,c0.x+1,c0.y+1,480);TS.FX.vibrate&&TS.FX.tick();
    toast(c0.es+' · toca de nuevo para '+(t&&t.has(id)?'elegirlo':'ver datos'),1400);return;
  }
  if(t&&t.has(id)){TS.FX.tick();doAct({c:id});return;}
  const now=Date.now();
  if(lastTap.id===id&&now-lastTap.t<420){lastTap={id:null,t:0};showCountry(id);return;}
  lastTap={id:id,t:now};
  const c=C[id],inf=G.inf[id],x=TS.ctl(G,id);
  toast(`${c.es}${c.bg?' ★':''} · EEUU ${inf[0]} · URSS ${inf[1]} · estab. ${c.st}${x?' · controla '+SN(x):''}  (toca dos veces para el detalle)`,2200);
}
function pips(n,cls){let h='';for(let i=0;i<n;i++)h+=`<i class="pip ${cls}"></i>`;return h||'<span style="color:var(--mut)">—</span>';}
function showCountry(id){
  const c=C[id],inf=G.inf[id],x=TS.ctl(G,id);
  const adj=c.adj.map(a=>{const d=C[a],i=G.inf[a];return `${esc(d.es)} <small>(${i[0]}/${i[1]})</small>`;}).join(' · ');
  const need=SNneed(c,inf);
  const lines=G.log.filter(e=>e.t&&e.t.indexOf(c.es)>=0).slice(-6).map(e=>`<div class="lg ${e.p||''}">${esc(e.t)}</div>`).join('');
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<h2>${esc(c.es)} ${c.bg?'★':''}</h2>
  <p>${REGN[c.reg]||c.reg} · Estabilidad <b>${c.st}</b>${c.bg?' · País clave':''}${c.usAdj?' · Adyacente a EEUU':''}${c.suAdj?' · Adyacente a la URSS':''}</p>
  <h3>Fichas de influencia</h3>
  <div class="pipsrow"><b style="color:#7cc0ff">EEUU ${inf[0]}</b><div>${pips(inf[0],'us')}</div></div>
  <div class="pipsrow"><b style="color:#ff8a8a">URSS ${inf[1]}</b><div>${pips(inf[1],'su')}</div></div>
  <p>${x?'<b>Controla '+SN(x)+'</b>':'Sin control'} · ${esc(need)}</p>
  ${previewText(id)?'<p style="color:var(--gold)">'+esc(previewText(id))+'</p>':''}
  <h3>Países vecinos (EEUU/URSS)</h3><p style="font-size:13px">${adj}</p>
  ${lines?'<h3>Historial reciente</h3>'+lines:''}
  <div class="row"><button id="mc" class="pri">Cerrar</button></div>`;
  $('#mc').onclick=()=>m.classList.add('hidden');
}
function SNneed(c,inf){
  const nu=Math.max(0,c.st-inf[0]+Math.max(0,inf[1]-inf[0]>0?0:0)),
        needUS=Math.max(c.st,inf[1]+c.st)-inf[0],needSU=Math.max(c.st,inf[0]+c.st)-inf[1];
  return `Para controlar: EEUU necesita ${Math.max(0,needUS)} más · URSS necesita ${Math.max(0,needSU)} más`;
}
function closeModal(){ $('#modal').classList.add('hidden'); }
function cardImg(id,cls){
  const c=CARDS[id];
  if(!c)return '';
  if(id===6&&false)return '';
  return `<img loading="lazy" src="${A('assets/cards/'+id+'.webp')}" alt="${esc(c.name)}">`;
}
function cardEl(id,opts){
  opts=opts||{};const c=CARDS[id];
  const d=document.createElement('div');d.className='card'+(opts.cls?' '+opts.cls:'')+(id===6?' china':'');
  const hasImg=c&&c.img;
  if(hasImg){d.innerHTML=`<img loading="lazy" src="${A('assets/cards/'+id+'.webp')}" alt="${esc(c.name)}">`;}
  else{d.classList.add('noimg');d.innerHTML=`<b>${esc(c?c.name:'#'+id)}</b>${esc((c&&c.text||'').slice(0,90))}…`;}
  if(opts.ops&&c&&!c.scoring){const o=document.createElement('span');o.className='ops';o.textContent=opts.ops;d.appendChild(o);}
  d.onclick=()=>{
    const now=Date.now();
    if(d._t&&now-d._t<380){d._t=0;clearTimeout(d._to);closeModal();zoomCard(id);return;}
    d._t=now;
    if(opts.onclick){clearTimeout(d._to);d._to=setTimeout(()=>opts.onclick(),240);}
  };
  return d;
}
function zoomCard(id){
  const c=CARDS[id],z=$('#zoomv');z.classList.remove('hidden');
  z.innerHTML=c&&c.img?`<img loading="lazy" decoding="async" src="${A('assets/cards/'+id+'.webp')}" alt="">${DLX[id]?`<p class="dlx"><b>Deluxe / FAQ:</b> ${esc(DLX[id])}</p>`:''}<p>Toca para cerrar</p>`:`<div class="zt"><h2>${esc(c.name)}</h2><p>${esc(c.text||'')}</p><p>Toca para cerrar</p></div>`;
  z.onclick=()=>z.classList.add('hidden');
}
const DLX={11:'Ya no baja el DEFCON (la imagen del módulo es de la 1.ª edición).',13:'−1 a la tirada si EEUU controla Israel.',21:'Los países europeos controlados por EEUU tampoco pueden ser atacados con Brush War.',31:'Vale 4 Ops (no 2). Reduce cualquier uso de Ops, también en la Carrera Espacial; no afecta a las Ops de eventos.',32:'No se puede jugar en la fase de Titulares.',26:'Las Ops se realizan como si se jugara una carta de 1 Op (regla 7.4.3: sujetas a Contención, Miedo Rojo, etc.).',62:'Las Ops se realizan como si se jugara una carta de 1 Op (regla 7.4.3: sujetas a Contención, Miedo Rojo, etc.).',57:'Las Ops se realizan como si se jugara una carta de 4 Ops (regla 7.4.3).',90:'Si El Reformista está en vigor, la URSS puede colocar influencia o realinear como si jugara una carta de 4 Ops (regla 7.4.3).',40:'Hay que quitar 2 de influencia de Alemania Occidental o de Turquía (no 1 de cada una).',47:'Se colocan 2 puntos en un solo país de Centro o Sudamérica; después, golpe o realineamiento (en una región, no necesariamente la misma). El orden es ése.',70:'Los 2 puntos pueden repartirse entre Centroamérica y Sudamérica (uno en cada región).',35:'También cuenta en la puntuación final del turno 10.',73:'Solo afecta a la puntuación de Asia y Oriente Medio: no a Sudeste Asiático, Summit ni Kitchen Debates, ni a la puntuación final del turno 10.',50:'Sin Intervención de la ONU, la URSS gana 3 PV antes de cualquier PV de EEUU (prevalece sobre 10.2.3 y 10.3.1).',36:'Las superpotencias cuentan como países adyacentes controlados (regla 2.1.5).',98:'En la Deluxe la sustituye «Aldrich Ames Remix»: «The US reveals their hand of cards, face-up, for the remainder of the turn and the USSR discards a card from the US hand». La imagen del módulo es la edición antigua.'};
function showCardModal(id,acts){
  const c=CARDS[id],v=viewer();
  const m=$('#modal');m.classList.remove('hidden');
  const mine=acts&&acts.length;
  const opsv=TS.opsOf?TS.opsOf(G,v,id):c.ops;
  let btns='';
  if(mine){
    for(const a of acts){
      const warn=(a.m&&a.m!=='e'&&a.m!=='space'&&c.side===opp(v)&&c.side!=='N'&&!c.scoring)?'<small>también activa el evento rival</small>':'';
      btns+=`<button class="opt ${a.m==='e'?'pri':''}" data-m="${a.m}"><span>${MODE[a.m]}${a.m!=='e'?' ('+opsv+')':''}</span><small>${a.m==='space'?'':''}${warn||esc(MODEH[a.m]||'')}</small></button>`;
    }
  }
  const side=c.side==='N'?'Neutral':c.side==='US'?'EEUU':'URSS';
  m.firstElementChild.innerHTML=`<div class="cardbig">${c.img?`<img loading="lazy" decoding="async" src="${A('assets/cards/'+id+'.webp')}" alt="">`:''}<div class="tx"><h2>${esc(c.name)}</h2>
  <p style="color:var(--mut)">${side} · ${c.scoring?'Puntuación':c.ops+' Ops'} · ${c.era==='E'?'Early':c.era==='M'?'Mid':'Late'} War${c.rm?' · ★ se elimina':''}</p><p>${esc(c.text||'')}</p>${DLX[id]?`<p class="dlx"><b>Edición Deluxe / FAQ:</b> ${esc(DLX[id])}</p>`:''}</div></div>
  <div class="row col">${btns}<div class="row" style="margin:0"><button id="mx">${mine?'Cancelar':'Cerrar'}</button><button id="mq">❓ Reglas / FAQ</button><button id="mz">🔍 Ampliar</button></div></div>`;
  $('#mx').onclick=()=>{closeModal();sel=null;renderHand();};
  $('#mq').onclick=()=>showHelpFor(id,mine?acts.map(a=>a.m).filter(Boolean):[],()=>showCardModal(id,acts));
  $('#mz').onclick=()=>{closeModal();zoomCard(id);};
  m.firstElementChild.querySelectorAll('button[data-m]').forEach(b=>b.onclick=()=>{closeModal();doAct({c:id,m:b.dataset.m});});
}
function pickCardModal(p,title,onPick,extra){
  const m=$('#modal');m.classList.remove('hidden');
  const L=TS.legal(G);
  m.firstElementChild.innerHTML=`<h2>${esc(title)}</h2><div class="pickgrid" id="pg"></div><div class="row" id="pb"></div>`;
  const pg=$('#pg');
  for(const a of L){if(!a.c)continue;pg.appendChild(cardEl(a.c,{ops:0,onclick:()=>onPick(a.c)}));}
  const pb=$('#pb');
  if(L.some(a=>a.c===null)){const b=document.createElement('button');b.textContent='Ninguna';b.onclick=()=>{closeModal();doAct({c:null});};pb.appendChild(b);}
  if(canUndo()){const u=document.createElement('button');u.textContent='↶ Deshacer';u.onclick=doUndo;pb.appendChild(u);}
  if(L.some(a=>a.done)){const b=document.createElement('button');b.className='pri';b.textContent='Terminado';b.onclick=()=>{closeModal();doAct({done:true});};pb.appendChild(b);}
}

/* ================= render ================= */
let fxLen=0,prevDef=null,prevVp=null;
function resetFx(){fxLen=G?G.moves.length:0;prevDef=G?G.defcon:null;prevVp=G?G.vp:null;if(G)G.dlog=[];}
function processFx(){
  const FX=TS.FX;if(!G)return;
  let from=fxLen;if(G.moves.length<fxLen)from=Math.max(0,G.moves.length-4);
  const nm=G.moves.slice(from);fxLen=G.moves.length;
  const last=G.log[G.log.length-1];
  for(const m of nm){
    if(m.k==='play'&&CARDS[m.card]){
      const c=CARDS[m.card];
      FX.playedCard(m.card,`${SN(m.side)}: <b>${esc(c.name)}</b> — ${(MODE[m.m]||m.m).toLowerCase()}`,m.side,c.img?A('assets/cards/'+m.card+'.webp'):'');
    }else if(m.k==='score'){FX.banner(`<b>Puntuación ${esc(REGN[m.reg]||m.reg)}</b><br>EEUU ${m.us} · URSS ${m.ussr}`);FX.sound('score');}
    else if(m.k==='vp'&&m.n){FX.floatText((m.n>0?'+':'')+m.n+' PV '+SN(m.side),m.side);}
    else if(m.k==='space'){FX.sound('score');}
    else if(m.k==='coup'){FX.vibrate(m.ok?[40,30,40]:25);}
  }
  if(G.dlog&&G.dlog.length){FX.dice(G.dlog.slice(),last?esc(last.t):'');G.dlog=[];}
  if(prevDef!==null&&G.defcon!==prevDef){if(G.defcon<prevDef){FX.sound(G.defcon<=2?'alarm':'click');FX.vibrate([60,40,60]);}prevDef=G.defcon;
    const e=document.querySelector('.defcon b.on');if(e)e.classList.add('pulse');}
  if(prevVp!==null&&G.vp!==prevVp){const e=document.querySelector('.vpbar i');if(e)e.classList.add('bump');prevVp=G.vp;}
}
function render(){
  renderTop();renderMap();renderHand();renderLog();renderRival();updEff();processFx();
}
function spr(side,n,h){return `<img class="spr" alt="${n}" height="${h}" src="${A('assets/orig/h'+(side==='US'?'u':'s')+n+'.webp')}">`;}
function opsChip(side,n){return n>0?spr(side,Math.min(15,n),26):`<span class="z0 ${side==='US'?'u':'s'}">0</span>`;}
function ensureTop(){
  const t=$('#tracks');if(t.dataset.ok)return;t.dataset.ok='1';
  t.innerHTML=`<div class="trk" id="tVP"></div><div class="trk" id="tDef"><small>DEFCON</small></div><div class="trk" id="tOps"></div><div class="trk" id="tSp"></div><div class="trk" id="tCh"></div>`;
  const NS='http://www.w3.org/2000/svg';
  const sv=document.createElementNS(NS,'svg');sv.setAttribute('viewBox','976 1917 640 145');sv.setAttribute('class','dcpanel');sv.setAttribute('role','img');
  const im=document.createElementNS(NS,'image');im.setAttribute('href',A('assets/orig/board.webp'));im.setAttribute('width',MAPW);im.setAttribute('height',MAPH);sv.appendChild(im);
  const ov=document.createElementNS(NS,'image');ov.setAttribute('x',976);ov.setAttribute('y',1916.5);ov.setAttribute('width',640);ov.setAttribute('height',145);ov.id='dcOv';sv.appendChild(ov);
  $('#tDef').appendChild(sv);
}
function renderTop(){
  const g=G;ensureTop();
  $('#turnInfo').innerHTML=`<b>Turno ${g.turn}/10</b><br>Ronda ${Math.max(1,g.ar)}${g.rounds?'/'+Math.max(g.rounds.US,g.rounds.USSR):''} · <span style="color:${g.phasing==='US'?'#7cc0ff':'#ff8a8a'}">${g.phasing?SN(g.phasing):'—'}</span>`;
  const vp=g.vp,av=Math.abs(vp);const left=(Math.max(-20,Math.min(20,vp))+20)/40*100;
  const mk=vp===0?`<i class="vp0" style="left:${left}%">0</i>`:av<=15?`<i class="vps" style="left:${left}%">${spr(vp>0?'US':'USSR',av,32)}</i>`:`<i style="left:${left}%">${av}</i>`;
  $('#tVP').innerHTML=`<small>Puntos de victoria</small><div class="vpbar"><span class="l">◄ URSS</span><span class="r">EEUU ►</span>${mk}</div>`;
  $('#dcOv').setAttribute('href',A('assets/orig/defcon'+(6-Math.max(1,Math.min(5,g.defcon)))+'.webp'));
  $('#tOps').innerHTML=`<small>Ops. mil. (req. ${g.defcon})</small><div class="pairs">${opsChip('US',g.mil.US)}${opsChip('USSR',g.mil.USSR)}</div>`;
  $('#tSp').innerHTML=`<small>Carrera espacial</small><div class="pairs">${opsChip('US',g.space.US)}${opsChip('USSR',g.space.USSR)}</div>`;
  $('#tCh').innerHTML=`<small>Carta de China</small><div class="pairs"><img class="chcard ${g.china.holder==='US'?'u':'s'}${g.china.up?'':' dn'}" alt="China" src="${A('assets/cards/6.webp')}"><span class="${g.china.holder==='US'?'u':'s'}">${g.china.holder?SN(g.china.holder):'Nadie'}${g.china.up?'':' ↓'}</span></div>`;
  /* el marcador de PV cuenta hasta el nuevo valor */
  const vi=document.querySelector('.vpbar i'),to=av,fr=renderTop.shown;renderTop.shown=to;
  if(vi&&fr!==undefined&&fr!==to&&!viewing&&TS.FX.opts.anim>0&&!vi.querySelector('img')){const t0=performance.now(),D=500*TS.FX.opts.anim;
    const st=n=>{const k=Math.min(1,(n-t0)/D);vi.textContent=Math.round(fr+(to-fr)*k);if(k<1)requestAnimationFrame(st);else vi.textContent=vp===0?'0':to;};requestAnimationFrame(st);}
}
/* hoja con las pistas impresas del tablero original */
function showTrackSheet(){
  if(!G)return;
  const names=trackNames(G);
  const panel=(title,vb)=>{
    const [x,y,w,h]=vb;
    let ov='';for(const t of TRK){const n=names[t.k];if(!n)continue;if(t.cx+t.w/2<x||t.cx-t.w/2>x+w||t.cy+t.h/2<y||t.cy-t.h/2>y+h)continue;ov+=`<image href="${A('assets/orig/'+n+'.webp')}" x="${t.cx-t.w/2}" y="${t.cy-t.h/2}" width="${t.w}" height="${t.h}"/>`;}
    return `<h3>${title}</h3><svg class="tpanel" viewBox="${vb.join(' ')}"><image href="${A('assets/orig/board.webp')}" width="${MAPW}" height="${MAPH}"/>${ov}</svg>`;
  };
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<h2>Pistas del tablero</h2>
  ${panel('Puntos de victoria',[1976,1591,801,470])}
  ${panel('Estado del DEFCON',[960,1880,670,200])}
  ${panel('Turno',[2005,20,890,390])}
  ${panel('Rondas de acción',[560,30,560,200])}
  ${panel('Carrera espacial',[2370,150,900,310])}
  ${panel('Ops. militares requeridas · EEUU',[20,1470,440,140])}
  ${panel('Ops. militares requeridas · URSS',[1790,130,460,150])}
  <div class="row"><button class="pri" id="mx">Cerrar</button></div>`;
  $('#mx').onclick=closeModal;
}
/* Eventos en vigor: franjas del módulo. Un efecto puede tener franja en ambos paneles (use-* EEUU, sove-* URSS), igual que en el módulo.
   Al terminar un efecto el módulo voltea su franja al nivel 2 («ha terminado»): se muestra así hasta el final del turno siguiente. */
const FXE={ref:null,prev:[],ended:[]};
function effectStrips(g){
  const f=g.fl||{},t=g.tf||{},o=[];
  const sp=(s)=>s==='US'?'use-':'sove-';
  const E=(side,l,cond,es)=>{if(cond)o.push({id:side+l,side,img:sp(side)+l+'1',end:sp(side)+l+'2',es});};
  const X=(side,id,img,es)=>o.push({id:side+id,side,img,end:null,es});
  const ab=(s,a)=>{const my=g.space?g.space[s]:0,ot=g.space?g.space[s==='US'?'USSR':'US']:0;for(let i=1;i<=my;i++)if(TS.SPACE[i].ab===a&&ot<i)return true;return false;};
  const nc=t.noChina||[];
  const fp=!!f.flowerPower&&!f.evilEmpire;
  // panel EEUU
  E('US','a',t.containment,'Contención: Ops de EEUU +1 hasta fin de turno (máx. 4)');
  E('US','b',f.formosan,'Resolución de Formosa: Taiwán es país de batalla');
  E('US','c',f.marshall,'Plan Marshall en vigor: permite jugar la OTAN');
  E('US','d',f.nato,'OTAN: Europa controlada por EEUU inmune a golpes y realineamientos');
  E('US','e',t.redScare&&t.redScare[0],'Miedo Rojo: −1 a todas las Ops de EEUU hasta fin de turno');
  E('US','f',f.campDavid,'Camp David: la Guerra Árabe-Israelí no se puede jugar');
  E('US','g',t.cmc==='US',"Crisis de los Misiles: un golpe de EEUU provoca guerra nuclear");
  E('US','h',fp,'Poder Flower: +2 PV URSS por cada guerra que juegue EEUU');
  E('US','i',f.johnPaul,'Nuevo Papa polaco: se puede jugar Solidaridad');
  if(t.lads)X('US','j',t.lads==='US'?'use-j2':'use-j3','Escuadrones de la muerte: golpes en C/S América '+(t.lads==='US'?'+1':'−1')+' hasta fin de turno');
  E('US','k',t.nsubs,'Submarinos nucleares: las acciones de EEUU no alteran el DEFCON');
  E('US','l',f.quagmire,'Quagmire: carta de Ops >2 y tirada <5 lo cancela');
  E('US','m',t.salt,'Tratado SALT: todos los golpes −1 hasta fin de turno');
  E('US','n',f.shuttle,'Diplomacia de lanzadera: en la próxima puntuación de Oriente M. o Asia, −1 BG soviético');
  E('US','o',f.willy,'Willy Brandt: la OTAN no afecta a Alemania Occidental');
  E('US','p',nc[0],'No puede jugar la Carta China este turno');
  E('US','q',t.irancontra,'Irán-Contra: tiradas de realineamiento de EEUU −1 hasta fin de turno');
  E('US','r',f.hostage,'Crisis de los rehenes: efecto doble del Terrorismo hasta fin de turno');
  E('US','s',f.northSea,'Petróleo del Mar del Norte: puede jugar 8 rondas este turno');
  E('US','t',f.teardown,'Derribad este muro: cancela o impide Willy Brandt');
  E('US','u',f.degaulle,'De Gaulle: Francia sale de la OTAN');
  E('US','v',f.evilEmpire,'Imperio del Mal: Poder Flower cancelado / impedido');
  // panel URSS
  E('USSR','a',f.degaulle,'De Gaulle: la OTAN no afecta a Francia');
  E('USSR','b',f.nato,'OTAN: EEUU controla Europa — sin golpes ni realineamientos contra él');
  E('USSR','c',t.redScare&&t.redScare[1],'Purga Roja: −1 a todas las Ops de la URSS hasta fin de turno');
  E('USSR','d',f.usjapan,'Pacto EEUU-Japón: no se permiten golpes ni realineamientos en Japón');
  E('USSR','e',t.vietnam,'Revueltas en Vietnam: Ops URSS +1 en el Sudeste Asiático hasta fin de turno');
  E('USSR','f',f.warsaw,'Pacto de Varsovia: la OTAN ya se puede jugar');
  E('USSR','g',f.evilEmpire,'Imperio del Mal: Poder Flower ya no es efectivo');
  if(t.chernobyl){const i=['EU','AS','ME','CA','SA','AF'].indexOf(t.chernobyl);if(i>=0)X('USSR','h','sove-h'+(i+2),'Chernóbil: EEUU no puede usar Ops para colocar influencia en esa región');}
  E('USSR','i',f.northSea,'Petróleo del Mar del Norte: la OPEP ya no se puede jugar');
  E('USSR','j',f.teardown,'Derribad este muro: Willy Brandt deja de ser efectivo');
  E('USSR','k',f.ironLady,'Dama de Hierro: no se pueden jugar Gobiernos Socialistas');
  E('USSR','l',f.reformer,'Reformista: la URSS no puede hacer golpes en Europa');
  E('USSR','m',f.beartrap,'Trampa del oso: carta de Ops >2 y tirada <5 lo cancela');
  E('USSR','n',t.brezhnev,'Doctrina Brézhnev: Ops URSS +1 hasta fin de turno (máx. 4)');
  E('USSR','o',f.campDavid,'Camp David: la Guerra Árabe-Israelí no se puede jugar');
  E('USSR','p',t.cmc==='USSR','Crisis de los Misiles: un golpe de la URSS provoca guerra nuclear');
  E('USSR','q',fp,'Poder Flower: toda guerra jugada por EEUU da 2 PV a la URSS');
  if(t.lads)X('USSR','r',t.lads==='USSR'?'sove-r2':'sove-r3','Escuadrones de la muerte: golpes en C/S América '+(t.lads==='USSR'?'+1':'−1')+' hasta fin de turno');
  E('USSR','s',t.salt,'Tratado SALT: todos los golpes −1 hasta fin de turno');
  E('USSR','t',t.u2,'Incidente del U-2: +1 PV si EEUU juega Intervención de la ONU este turno');
  E('USSR','u',f.wwby,'Os enterraremos: +3 PV salvo que EEUU juegue Intervención de la ONU');
  E('USSR','v',f.willy,'Willy Brandt: la OTAN no afecta a Alemania Occidental');
  if(nc[1])X('USSR','pc','use-p1','No puede jugar la Carta China este turno');
  for(const s of ['US','USSR']){
    const used=(g.spaceUsed&&g.spaceUsed[s])||0,lim=ab(s,'cards2')?2:1;
    const q=(a,b)=>s==='US'?'use-'+a:'sove-'+b;
    if(used>=1)X(s,'sp1',used>=lim?(lim===2?q('n1-3','ss1-3'):q('n1-2','ss1-2')):q('n1-1','ss1-1'),'Carrera espacial: '+(lim===2&&used>=2?'2 intentos este turno':'intento realizado este turno'));
    if(ab(s,'cards2'))X(s,'sp2',used>=2?q('n2-2','ss2-2'):q('n2-1','ss2-1'),'Puede jugar 2 cartas en la Carrera Espacial');
    if(ab(s,'headline'))X(s,'sp3',q('n3-1','ss3-1'),'El rival revela primero su Titular');
    if(ab(s,'discard'))X(s,'sp4',q('n4-1','ss4-1'),'Puede descartar la carta que retiene');
    if(ab(s,'ar8'))X(s,'sp5',q('n5-1','ss5-1'),'Puede jugar 8 rondas por turno');
  }
  return o;
}
/* efectos terminados (nivel 2 del módulo): se detectan al desaparecer del estado */
function fxAll(){
  const live=effectStrips(G);
  if(FXE.ref!==G||(FXE.t!==undefined&&G.turn<FXE.t)){FXE.ref=G;FXE.prev=[];FXE.ended=[];}
  const ids=new Set(live.map(x=>x.id));
  for(const p of FXE.prev)if(!ids.has(p.id)&&p.end&&!FXE.ended.some(e=>e.id===p.id))FXE.ended.push({...p,ended:true,turn:G.turn});
  FXE.ended=FXE.ended.filter(e=>!ids.has(e.id)&&G.turn<=e.turn+1);
  FXE.prev=live;FXE.t=G.turn;
  return {live,ended:FXE.ended};
}
function updEff(){const b=$('#btnEff');if(!b||!G)return;const n=fxAll().live.length;b.querySelector('span').textContent=n?'Efectos ('+n+')':'Efectos';b.classList.toggle('has',n>0);}
function showEffects(){
  if(!G)return;
  const {live,ended}=fxAll(),L=live.concat(ended);
  const strip=x=>{const img=x.ended?x.end:x.img;return `<div class="evs2 ${x.side==='US'?'us':'su'}${x.ended?' end':''}" data-i="${A('assets/orig/ev-'+img+'.webp')}" role="button" title="${x.es}"><i style="background-image:url(${A('assets/orig/ev-'+img+'.webp')})"></i><b>${x.ended?'FIN · ':''}${x.es}</b></div>`;};
  const col=s=>{const r=L.filter(x=>x.side===s);return r.length?r.map(strip).join(''):'<p class="evn">Ninguno</p>';};
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<h2>Eventos en vigor</h2><p class="evh">Toca una franja para ver la original del módulo.</p><div class="evcols"><div class="evcol us"><h3>EEUU</h3>${col('US')}</div><div class="evcol su"><h3>URSS</h3>${col('USSR')}</div></div><div class="row"><button class="pri" id="mx">Cerrar</button></div>`;
  m.firstElementChild.querySelectorAll('.evs2').forEach(d=>{const h=d.innerHTML;d.onclick=()=>{if(d.classList.toggle('orig'))d.innerHTML=`<img src="${d.dataset.i}" alt="">`;else d.innerHTML=h;};});
  $('#mx').onclick=closeModal;
}
function rivalSide(){
  if(cfg.mode==='aivai'){const l=G.moves.length?G.moves[G.moves.length-1].side:'USSR';return l;}
  return opp(viewer());
}
function rivalMoves(){
  const o=rivalSide(),v=opp(o);
  let lastOwn=-1;
  for(const m of G.moves)if(m.side===v&&m.seq>lastOwn)lastOwn=m.seq;
  return G.moves.filter(m=>m.side===o&&m.seq>lastOwn);
}
const HOME={US:[354,700],USSR:[1920,420]};
function fly(from,to,color,ms){
  if(!gFly)return;
  const c=el('circle',{r:26,fill:color,stroke:'#fff','stroke-width':5,cx:from[0],cy:from[1]},gFly);
  const t0=performance.now(),D=ms||750;
  const step=n=>{const k=Math.min(1,(n-t0)/D),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
    c.setAttribute('cx',from[0]+(to[0]-from[0])*e);c.setAttribute('cy',from[1]+(to[1]-from[1])*e);
    c.setAttribute('opacity',k<.8?1:(1-k)/.2);if(k<1)requestAnimationFrame(step);else c.remove();};
  requestAnimationFrame(step);
}
function animateInfluence(){
  const cur={};for(const id in NODE){const q=G.inf[id]||[0,0];cur[id]=[q[0],q[1]];}
  if(prevInf&&!hideTok&&document.visibilityState!=='hidden'){
    let n=0;
    for(const id in cur){
      for(const s of [0,1]){
        const d=cur[id][s]-(prevInf[id]?prevInf[id][s]:0);if(!d||n>14)continue;
        const c=C[id],col=s?'#d63b3b':'#2f7fd6',h=HOME[s?'USSR':'US'];
        if(d>0){TS.FX.sound('place');TS.FX.tick();for(let k=0;k<Math.min(d,3);k++){setTimeout(()=>fly(h,[c.x+(s?33:-33),c.y+12],col,700+k*90),k*120);n++;}}
        else{TS.FX.sound('remove');TS.FX.vibrate(18);fly([c.x+(s?33:-33),c.y+12],[c.x+(s?33:-33),c.y-110],col,900);n++;}
      }
    }
  }
  prevInf=cur;
}
const TRK=[
  {k:'defcon',cx:1296,cy:1989,w:640,h:145},{k:'vp',cx:2377,cy:1826,w:801,h:470},{k:'turn',cx:2775,cy:145,w:990,h:80},
  {k:'round',cx:911,cy:119,w:616,h:75},{k:'opsU',cx:243,cy:1550,w:406,h:70},{k:'opsS',cx:2036,cy:218,w:406,h:70},
  {k:'srS',cx:2822,cy:375,w:882,h:130},{k:'srU',cx:2822,cy:375,w:882,h:130},
  {k:'zEU',cx:1507,cy:192,w:182,h:40},{k:'zAS',cx:2505,cy:800,w:182,h:40},{k:'zME',cx:2171,cy:1204,w:182,h:40},
  {k:'nato',cx:1070,cy:460,w:200,h:40},{k:'natoFr',cx:1190,cy:649,w:40,h:26},{k:'natoDe',cx:1362,cy:529,w:40,h:26},
  {k:'jp',cx:3248,cy:885,w:40,h:90}];
const TRKEL={};
function trackNames(g){
  const vp=g.vp,f=g.fl||{};
  return {
    defcon:'defcon'+(6-Math.max(1,Math.min(5,g.defcon))),
    vp:vp===0?'vp0':vp>0?(vp>=20?'vpUS':'vu'+vp):(vp<=-20?'vpSU':'vs'+(-vp)),
    turn:'t'+Math.max(1,Math.min(10,g.turn)),
    round:g.ar>=1?'r'+Math.min(8,g.ar)+'-'+(g.phasing==='USSR'?1:2):null,
    opsU:'opsU'+(Math.min(5,g.mil.US)+1),opsS:'opsS'+(Math.min(5,g.mil.USSR)+1),
    srS:'srS'+Math.min(8,g.space.USSR),srU:'srU'+Math.min(8,g.space.US),
    zEU:g.defcon<=4?'zone2':null,zAS:g.defcon<=3?'zone2':null,zME:g.defcon<=2?'zone2':null,
    nato:f.nato?'natoF':null,natoFr:f.degaulle?'natoC':null,natoDe:f.willy?'natoC':null,
    jp:f.usjapan?'jp':null};
}
function renderBoardTracks(){
  if(!gTrk||!G)return;
  const name=trackNames(G);
  for(const t of TRK){
    let e=TRKEL[t.k];
    if(!e){e=TRKEL[t.k]=el('image',{x:t.cx-t.w/2,y:t.cy-t.h/2,width:t.w,height:t.h,'pointer-events':'none'},gTrk);}
    const n=name[t.k];
    if(!n){e.setAttribute('display','none');continue;}
    e.removeAttribute('display');
    if(e._n!==n){e._n=n;e.setAttribute('href',A('assets/orig/'+n+'.webp'));}
  }
}
function renderMap(){
  renderBoardTracks();
  const t=targetSet();
  const rm=rivalMoves();const delta={};const hi={};
  for(const m of rm){
    if(m.c){hi[m.c]=m.side;}
    if(m.k==='inf'){const d=delta[m.c]||(delta[m.c]=[0,0]);d[0]+=m.d[0];d[1]+=m.d[1];}
  }
  for(const id in NODE){
    const n=NODE[id],c=C[id];
    if(c.ccw){n.g.style.display=(G.ccw&&!G.ccw.done)?'':'none';if(!G.ccw||G.ccw.done)continue;}
    const inf=G.inf[id],x=TS.ctl(G,id);
    const iu=Math.min(15,inf[0]),is=Math.min(15,inf[1]);
    if(n.iu!==iu){n.iu=iu;if(iu>0){n.dUS.setAttribute('href',A('assets/orig/u'+iu+'.webp'));n.dUS.removeAttribute('display');}else n.dUS.setAttribute('display','none');}
    if(n.is!==is){n.is=is;if(is>0){n.dSU.setAttribute('href',A('assets/orig/s'+is+'.webp'));n.dSU.removeAttribute('display');}else n.dSU.setAttribute('display','none');}
    if(n.ck!==(x||'')){n.ck=x||'';if(x){n.ctl.setAttribute('href',A('assets/orig/'+(x==='US'?'cb':'cr')+'.webp'));n.ctl.removeAttribute('display');}else n.ctl.setAttribute('display','none');}
    if(n.twb){if(G.fl.formosan)n.twb.removeAttribute('display');else n.twb.setAttribute('display','none');}
    const popped=n.lastInf&&(n.lastInf[0]!==inf[0]||n.lastInf[1]!==inf[1]);n.lastInf=[inf[0],inf[1]];
    n.g.setAttribute('class','cn'+(c.bg?' bgc':'')+(x?' c'+x:'')+(t?(t.has(id)?' tgt':' dimmed'):'')+(popped&&!hideTok?' pop':''));
    if(popped)n.g.style.setProperty('--tx',c.x+'px'),n.g.style.setProperty('--ty',c.y+'px');
    n.g.setAttribute('aria-label',`${c.es}${c.bg?', país clave':''}. EEUU ${inf[0]}, URSS ${inf[1]}, estabilidad ${c.st}${x?', controla '+SN(x):''}${t&&t.has(id)?'. Elegible':''}`);
  }
  gHi.innerHTML='';
  animateInfluence();
  // recorrido del rival: orden numerado y línea discontinua entre países
  const order=[];for(const m of rm)if(m.c&&order.indexOf(m.c)<0)order.push(m.c);
  const rs=rivalSide();
  if(order.length>1&&!hideTok){
    const pts=order.map(id=>C[id].x+','+C[id].y).join(' ');
    el('polyline',{points:pts,fill:'none',stroke:rs==='US'?'#2f7fd6':'#d63b3b','stroke-width':7,'stroke-dasharray':'4 16','stroke-linecap':'round',opacity:.85},gHi);
  }
  if(!hideTok)order.forEach((id,i)=>{const c=C[id];el('circle',{cx:c.x+62,cy:c.y+40,r:17,fill:'#ffd34d',stroke:'#000','stroke-width':3},gHi);const t=el('text',{x:c.x+62,y:c.y+47,'text-anchor':'middle','font-size':20,'font-weight':800,fill:'#000'},gHi);t.textContent=i+1;});
  if(!hideTok&&G.tf&&G.tf.cmc){for(const id of ['cuba','wgermany','turkey']){const c=C[id];if(c)el('image',{href:A('assets/orig/act-m.webp'),x:c.x-66.5,y:c.y-44.5,width:133,height:89,'pointer-events':'none',class:'cmcmk'},gHi);}}
  for(const id in hi){
    if(hideTok)break;
    const c=C[id];el('rect',{x:c.x-74,y:c.y-51,width:148,height:102,rx:18,class:'hilite '+hi[id]},gHi);
    for(const m of rm){if(m.c!==id)continue;const lab=m.k==='coup'?'act-c':m.k==='real'?'act-r':m.k==='war'?'act-b':null;if(lab)el('image',{href:A('assets/orig/'+lab+'.webp'),x:c.x-66.5,y:c.y-44.5,width:133,height:89,'pointer-events':'none'},gHi);}
    const d=delta[id];
    if(d){let k=0;for(const s of [0,1]){if(!d[s])continue;
      const tx=el('text',{x:c.x+(k?30:-30),y:c.y-58,class:'delta '+(s?'USSR':'US'),'text-anchor':'middle'},gHi);tx.textContent=(d[s]>0?'+':'−')+Math.abs(d[s]);k++;}}
  }
  opsBadges();
}
function renderHand(){
  const h=$('#hand');h.innerHTML='';
  const v=viewer();
  const hidden=(cfg.mode==='hot'&&!$('#curtain').classList.contains('hidden'));
  const p=G.pend,mineNow=p&&ctrl(p.p)==='human'&&p.p===v&&!hidden;
  const info=document.createElement('div');info.className='handinfo';
  const nO=G.hands[opp(v)].length,backs=Math.min(nO,6);
  let bk='';for(let i=0;i<backs;i++)bk+=`<img class="cbk" style="margin-left:${i?-14:0}px" alt="" src="${A('assets/orig/cardback.webp')}">`;
  info.innerHTML=`<img class="hico" alt="Mano ${SN(v)}" src="${A('assets/orig/hand'+(v==='US'?'US':'SU')+'.webp')}"><div>${G.hands[v].length+(G.china.holder===v?1:0)} cartas</div><div class="rbk" title="Cartas del rival">${bk}<span>${SN(opp(v))}: ${nO}</span></div>${(!G.hands[v].length&&G.phase==='setup')?'<div class="hnote">Las cartas se reparten al terminar la colocación inicial (8 cada uno).</div>':''}`;
  h.appendChild(info);
  if(hidden)return;
  const ids=G.hands[v].slice();if(G.china.holder===v)ids.push(6);
  let L=[];if(mineNow&&p.k==='play')L=TS.legal(G);
  let headT=(mineNow&&(p.k==='headline'||p.k==='trap'))?new Set(p.t.map(x=>x.c!==undefined?x.c:x)):null;
  const sets={};for(const a of L)if(a.c)(sets[a.c]=sets[a.c]||[]).push(a);
  for(const id of ids){
    let cls='';
    if(mineNow&&p.k==='play')cls=sets[id]?'glow':'dim';
    if(headT)cls=headT.has(id)?'glow':'dim';
    if(sel===id)cls+=' sel';
    h.appendChild(cardEl(id,{cls:cls,ops:(TS.opsOf&&TS.opsOf(G,v,id)!==CARDS[id].ops)?TS.opsOf(G,v,id):0,onclick:()=>{
      if(mineNow&&p.k==='play'&&sets[id]){sel=id;renderHand();showCardModal(id,sets[id]);}
      else if(headT&&headT.has(id)){showHeadlineConfirm(id,p.k);}
      else showCardModal(id,null);
    }}));
  }
}
function showHeadlineConfirm(id,kind){
  const c=CARDS[id];const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<div class="cardbig">${c.img?`<img loading="lazy" decoding="async" src="${A('assets/cards/'+id+'.webp')}" alt="">`:''}<div class="tx"><h2>${esc(c.name)}</h2><p>${esc(c.text||'')}</p></div></div>
  <div class="row"><button id="mx">Cancelar</button><button class="pri" id="mok">${kind==='trap'?'Descartar esta carta':'Elegir como titular'}</button></div>`;
  $('#mx').onclick=closeModal;$('#mok').onclick=()=>{closeModal();doAct({c:id});};
}
function logLine(e){
  if(e.k==='turn')return `<div class="lg t">${esc(e.t)}</div>`;
  return `<div class="lg ${e.p||''}">${esc(e.t)}</div>`;
}
let lastLogLen=0;
function renderLog(){
  const t=$('#tabLog');
  const L=G.log;
  if(L.length===lastLogLen&&t.childElementCount)return;
  const atEnd=t.scrollTop+t.clientHeight>=t.scrollHeight-40;
  t.innerHTML=L.slice(-400).map(logLine).join('');
  t.scrollTop=t.scrollHeight;
  const last=L[L.length-1];if(last&&L.length!==lastLogLen){const b=$('#banner');b.textContent=last.t;b.classList.add('on');clearTimeout(renderLog.t);renderLog.t=setTimeout(()=>b.classList.remove('on'),3200);}
  if(last&&L.length!==lastLogLen&&TS.Extras)TS.Extras.announce(last.t);
  lastLogLen=L.length;
}
function describeMove(m){
  const cn=id=>C[id]?C[id].es:id;
  switch(m.k){
    case 'play':return {t:`Jugó <b>${esc(cardName(m.card))}</b> como ${(MODE[m.m]||m.m).toLowerCase()}`,s:m.side};
    case 'inf':{const d=m.d;const parts=[];if(d[0])parts.push(`EEUU ${d[0]>0?'+':'−'}${Math.abs(d[0])}`);if(d[1])parts.push(`URSS ${d[1]>0?'+':'−'}${Math.abs(d[1])}`);return {t:`${esc(cn(m.c))}: ${parts.join(' · ')}`,s:m.side};}
    case 'coup':return {t:`Golpe en ${esc(cn(m.c))}: ${m.ok?'éxito':'fracaso'} (${m.t} vs ${m.need})`,s:m.side};
    case 'real':return {t:`Realineamiento en ${esc(cn(m.c))}`,s:m.side};
    case 'war':return {t:`Guerra en ${esc(cn(m.c))}: ${m.ok?'éxito':'fracaso'}`,s:m.side};
    case 'score':return {t:`Puntuación ${esc(REGN[m.reg]||m.reg)}: EEUU ${m.us} · URSS ${m.ussr}`,s:m.side};
    case 'vp':return {t:`${SN(m.side)} ${m.n>0?'+':''}${m.n} PV ${m.why?'('+esc(m.why)+')':''}`,s:m.side};
    case 'defcon':return {t:`DEFCON ${m.n>0?'+':''}${m.n}`,s:m.side};
    case 'space':return {t:`Carrera espacial: nivel ${m.n}`,s:m.side};
  }
  return null;
}
function renderRival(){
  const o=rivalSide();
  const rm=rivalMoves();
  let h=`<div class="rv"><h4>Última acción de ${SN(o)}</h4>`;
  const items=rm.map(describeMove).filter(Boolean);
  h+=items.length?items.map(i=>`<div class="it ${i.s||o}">${i.t}</div>`).join(''):'<div class="it" style="color:var(--mut)">Aún no ha actuado desde tu última jugada.</div>';
  h+=`<p style="color:var(--mut)">Los países que ha cambiado aparecen resaltados con borde discontinuo y la variación de influencia sobre el mapa.</p>`;
  h+=`<h4>Eventos en efecto</h4>`;
  const ef=G.effects.filter(id=>CARDS[id]);
  h+=ef.length?ef.map(id=>`<div class="it" data-card="${id}" style="cursor:pointer">${esc(cardName(id))}</div>`).join(''):'<div class="it" style="color:var(--mut)">Ninguno</div>';
  h+=`<h4>Mazos</h4><div class="it">Mazo ${G.deck.length} · Descartes ${G.discard.length} · Eliminadas ${G.removed.length}</div><div class="it"><button id="rvPiles" style="width:100%">🃏 Ver descarte y eliminadas</button></div></div>`;
  const t=$('#tabRival');t.innerHTML=h;
  t.querySelectorAll('[data-card]').forEach(e=>e.onclick=()=>showCardModal(+e.dataset.card,null));
  const rp=t.querySelector('#rvPiles');if(rp)rp.onclick=()=>showPiles('discard');
}
function renderHelp(){
  $('#tabHelp').innerHTML=`<div class="rv"><h4>Cómo se juega aquí</h4>
  <div class="it">Toca una <b>carta</b> de tu mano y elige cómo jugarla.</div>
  <div class="it">En operaciones, toca los <b>países resaltados en verde</b> para añadir influencia, realinear o dar un golpe.</div>
  <div class="it">Pellizca o usa la rueda para ampliar el mapa; los botones superiores saltan a cada región.</div>
  <div class="it">Borde azul/rojo = quién controla el país. ★ = país clave. Círculo azul = influencia de EEUU, rojo = URSS.</div>
  <div class="it">Los bordes discontinuos señalan lo que el rival acaba de cambiar.</div></div>`;
}
function renderPrompt(){
  const P=$('#prompt');const p=G.pend;
  if(!p){P.innerHTML='';return;}
  if(G.over){P.innerHTML='';return;}
  const hum=ctrl(p.p)==='human';
  const who=`<b>${SN(p.p)}</b>`;
  if(!hum){
    if(cfg.mode==='aivai'){P.innerHTML=`<div class="msg">${who} (IA) ${paused?'— en pausa':'juega…'}</div><div class="btns"><button id="bPause">${paused?'▶ Seguir':'⏸ Pausa'}</button>${paused?'<button id="bStep">⏭ Siguiente jugada</button>':''}</div>`;
      $('#bPause').onclick=()=>{paused=!paused;if(!paused&&!busy)loop();else renderPrompt();};
      const bs=$('#bStep');if(bs)bs.onclick=()=>{if(busy)return;loop.step=true;loop();};return;}
    P.innerHTML=`<div class="msg">Turno de ${who}… ${ctrl(p.p)==='remote'?'esperando al otro jugador.':'pensando.'}</div>${ctrl(p.p)==='ai'?spdSeg():''}`;wireSpd();fillActSel(null);return;}
  if(waitingRemote&&cfg.mode==='guest'){P.innerHTML=`<div class="msg">Enviado… esperando al anfitrión.</div>`;return;}
  if(cfg.mode==='hot'&&!$('#curtain').classList.contains('hidden'))return;
  const L=TS.legal(G);let msg='',btns='';
  const lbl=p.label||(p.st&&p.st.label)||'';
  switch(p.k){
    case 'play':
      msg=`${who}: elige una carta de tu mano.`+(G.fl&&G.fl[p.p==='US'?'quagmire':'beartrap']?' (Atrapado)':'');
      for(const a of L)if(a.k==='cmc')btns+=`<button id="bcmc" class="pri">Retirar misiles (Cuba)</button>`;
      break;
    case 'headline':msg=`${who}: elige tu <b>titular</b> (se juega como evento).`;break;
    case 'trap':msg=`${who}: ${esc(p.name)} — descarta una carta (≥2 Ops) y tira un dado.`;break;
    case 'opsmode':
      msg=`${who}: ¿cómo usar los puntos de Ops de <b>${esc(cardName(G.curCard))}</b>?`;
      for(const a of L)btns+=`<button data-m="${a.m}" class="pri">${MODE[a.m]}</button>`;break;
    case 'ops':{
      const s=G.ops;const rest=s?s.pts+(s.bonus&&!s.bonus.broken?s.bonus.pts:0):0;
      msg=`${who}: ${p.mode==='inf'?'añade influencia':p.mode==='real'?'realinea':'da un golpe de estado'}`+(p.mode!=='coup'?` — Ops restantes: <b>${rest}</b>`:` con <b>${s?s.pts+(s.bonus&&!s.bonus.broken?s.bonus.pts:0):0}</b> Ops`)+'. Toca un país verde.';
      if(L.some(a=>a.sw))btns+=`<button id="bsw">${p.sw==='real'?'Cambiar a realineamientos':'Cambiar a influencia'}</button>`;
      if(L.some(a=>a.done))btns+=`<button id="bdone" class="pri">Terminar</button>`;break;}
    case 'place':
      msg=`${who}: ${esc(lbl||'Coloca influencia')} — quedan <b>${p.st.n}</b>.`;
      if(L.some(a=>a.done))btns+=`<button id="bdone" class="pri">Terminar</button>`;break;
    case 'country':msg=`${who}: ${esc(lbl||'Elige un país')}`;if(L.some(a=>a.c===null))btns+=`<button id="bnone">Ninguno</button>`;break;
    case 'choice':msg=`${who}: ${esc(p.label||'Elige una opción')}`;break;
    case 'card':case 'cards':msg=`${who}: ${esc(lbl||'Elige una carta')}`;break;
  }
  btns+=`<button id="bFaq">❓ Reglas</button>`;
  if(canUndo())btns+=`<button id="bUndo">↶ Deshacer</button>`;
  P.innerHTML=`<div class="msg">${msg}</div><div class="btns">${btns}</div>`;
  $('#bFaq').onclick=()=>{const modes=p.k==='play'?[...new Set(L.map(a=>a.m).filter(Boolean))]:(p.mode?[p.mode]:(p.k==='opsmode'?p.o:[]));showHelpFor(p.k==='play'?null:G.curCard,modes,null);};
  const bu=$('#bUndo');if(bu)bu.onclick=doUndo;
  fillActSel(L);
  P.querySelectorAll('button[data-m]').forEach(b=>b.onclick=()=>doAct({m:b.dataset.m}));
  const bd=$('#bdone');if(bd)bd.onclick=()=>doAct({done:true});
  const bsw=$('#bsw');if(bsw)bsw.onclick=()=>doAct({sw:true});
  const bn=$('#bnone');if(bn)bn.onclick=()=>doAct({c:null});
  const bc=$('#bcmc');if(bc)bc.onclick=()=>doAct({k:'cmc'});
  // diálogos
  if(p.k==='choice')showChoice(p);
  else if(p.k==='card'||p.k==='cards')pickCardModal(p,lbl||'Elige una carta',id=>{closeModal();doAct({c:id});});
  else if(p.k==='trap')pickCardModal(p,p.name+': descarta una carta',id=>{closeModal();doAct({c:id});});
  else if(p.k==='headline')showHeadlineHint();
}
function fillActSel(L){
  const S=$('#actsel');if(!S)return;
  const p=G&&G.pend;
  if(!L||!p||ctrl(p.p)!=='human'){S.innerHTML='';S.style.visibility='hidden';return;}
  const lab=a=>{
    if(a.k==='cmc')return 'Retirar misiles (Cuba)';
    if(a.done)return 'Terminar';
    if(p.k==='choice'){const o=p.o.find(x=>x.i===a.i);return o?o.l:'Opción';}
    if(p.k==='opsmode')return MODE[a.m];
    if(p.k==='play')return cardName(a.c)+' — '+MODE[a.m]+(a.m!=='e'?' ('+TS.opsOf(G,p.p,a.c)+')':'');
    if(a.c===null)return 'Ninguno';
    if(a.c&&CARDS[a.c]&&(p.k==='headline'||p.k==='trap'||p.k==='card'||p.k==='cards'))return cardName(a.c);
    if(a.c)return (C[a.c]?C[a.c].es:a.c);
    return '…';
  };
  const hide=(p.k==='ops'||p.k==='place'||p.k==='country');
  S.style.visibility=(hide&&!L.some(a=>a.done||a.c===null))?'hidden':'visible';
  S.innerHTML='<option value="" selected disabled>▾ Elegir acción…</option>'+L.filter(a=>!hide||a.done||a.c===null).map((a,i)=>`<option value="${L.indexOf(a)}">${esc(lab(a))}</option>`).join('');
  S.onchange=()=>{const a=L[+S.value];S.value='';if(a)doAct(a);};
}
function showHeadlineHint(){ /* la mano se resalta; no se abre modal */ }
function showChoice(p){
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<h2>${esc(p.label||'Elige')}</h2><div class="row col">${p.o.map(o=>`<button class="opt" data-i="${o.i}"><span>${esc(o.l||('Opción '+o.i))}</span></button>`).join('')}</div>`;
  m.firstElementChild.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>{closeModal();doAct({i:+b.dataset.i});});
  if(canUndo()){const u=document.createElement('button');u.textContent='↶ Deshacer jugada';u.onclick=doUndo;m.firstElementChild.appendChild(u);}
}

/* ================= reglas y FAQ ================= */
const SUM={
 e:'<b>Evento (5.1–5.2, 7)</b>: se aplica el texto de la carta. Si el evento es del bando rival y la juegas por Ops, el evento ocurre igualmente (tú eliges si antes o después de las Ops). Los eventos con asterisco (*) se eliminan del juego tras usarse; los demás van al descarte. Una carta cuyo evento no puede ocurrir se juega solo por Ops.',
 inf:'<b>Influencia (6.1)</b>: cada Op coloca 1 marcador en un país donde ya tienes influencia, adyacente a uno donde la tienes, o adyacente a tu superpotencia. Si el rival controla el país cuesta 2 Ops por marcador. Puedes repartir los puntos entre varias regiones.',
 real:'<b>Realineamiento (6.2)</b>: cada Op permite una tirada. Ambos tiran un dado y suman +1 por cada país adyacente que controlan, +1 si tienen más influencia en el objetivo y +1 si tienen superpotencia adyacente. Quien saca más quita la diferencia en marcadores del rival. Restringido por el DEFCON (Europa ≤4, Asia ≤3, Oriente Medio ≤2).',
 coup:'<b>Golpe de Estado (6.3)</b>: tira un dado y suma las Ops de la carta; si supera el doble de la estabilidad del país, quitas influencia rival igual a la diferencia (y si no hay suficiente, añades la tuya). Los golpes suben tus Ops militares; en un país clave bajan el DEFCON 1 nivel. Restringido por el DEFCON como el realineamiento.',
 space:'<b>Carrera Espacial (6.4)</b>: descartas la carta (sin evento) y tiras un dado; si superas el requisito de Ops y obtienes el resultado necesario avanzas una casilla y puedes ganar PV o ventajas. Normalmente solo un intento por turno.',
 headline:'<b>Titulares (4.5)</b>: ambos eligen una carta en secreto y se juega solo su evento; primero la de más Ops (en empate, EEUU). Las cartas de puntuación no se pueden elegir.'
};
const SECOF={e:['5.0','7.0'],inf:['6.0'],real:['6.0','8.0'],coup:['6.0','8.0'],space:['6.0'],headline:['4.0']};
function ruleTextHtml(t,q){
  let h=esc(t);
  if(q){const re=new RegExp('('+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig');h=h.replace(re,'<mark>$1</mark>');}
  return h;
}
function showHelpFor(cardId,modes,back){
  const m=$('#modal');m.classList.remove('hidden');
  let h='<h2>Reglas aplicables</h2>';
  const mm=(modes&&modes.length)?modes:[];
  for(const k of mm)if(SUM[k])h+=`<p>${SUM[k]}</p>`;
  if(G&&G.pend&&G.pend.k==='headline'&&!mm.length)h+=`<p>${SUM.headline}</p>`;
  const c=cardId&&CARDS[cardId];
  let faq=[];
  if(c){
    h+=`<h3>${esc(c.name)}</h3><p style="font-size:13px">${esc(c.text||'')}</p>`;
    const nm=c.name.toLowerCase().replace(/[“”"*]/g,'').trim();
    faq=(TS.FAQ||[]).filter(b=>b.toLowerCase().replace(/[“”"*]/g,'').indexOf(nm)>=0).slice(0,8);
  }
  const es=(TS.FAQ_ES||[]).filter(x=>(x.c&&c&&x.c.indexOf(c.name)>=0)||(x.m&&x.m.length&&x.m.some(k=>mm.indexOf(k)>=0)));
  if(es.length){h+='<h3>Dictámenes clave (español)</h3>'+es.map(x=>`<div class="faq">${esc(x.t)}</div>`).join('');}
  h+=`<h3>FAQ oficial (original en inglés)${faq.length?'':' — sin entradas para esta carta'}</h3>`;
  h+=faq.map(b=>`<div class="faq">${esc(b).replace(/^Q\./,'<b>P.</b>').replace(/ A\. /,'<br><b>R.</b> ')}</div>`).join('');
  const secs=[...new Set(mm.flatMap(k=>SECOF[k]||[]))];
  h+=`<div class="row">${secs.map(n=>`<button data-sec="${n}">Reglamento ${n}</button>`).join('')}<button id="hAll">Todo el reglamento</button><button class="pri" id="hX">${back?'Volver':'Cerrar'}</button></div>`;
  m.firstElementChild.innerHTML=h;
  $('#hX').onclick=()=>{back?back():closeModal();};
  $('#hAll').onclick=()=>showRules(null,null,()=>showHelpFor(cardId,modes,back));
  m.firstElementChild.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>showRules(b.dataset.sec,null,()=>showHelpFor(cardId,modes,back)));
}
function showRules(sec,q,back){
  const m=$('#modal');m.classList.remove('hidden');
  const R=TS.RULES||[];
  let h=`<h2>Reglamento y FAQ</h2><input id="rq" type="search" placeholder="Buscar en reglas y FAQ…" value="${esc(q||'')}" style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--line);background:#0b121b;color:#fff;font-size:15px">
  <button id="rPdf" style="margin-top:8px;width:100%">📚 Abrir los PDF originales (desplegable + buscador)</button><div class="seg" style="margin-top:8px">${R.map(r=>`<button data-sec="${r.n}" class="${sec===r.n?'on':''}" style="min-width:60px;flex:none">${r.n.replace('.0','')}</button>`).join('')}<button data-sec="faq" class="${sec==='faq'?'on':''}" style="flex:none">FAQ</button></div>`;
  let body='';
  if(q&&q.length>=2){
    const ql=q.toLowerCase();
    for(const r of R){const x=r.x,xl=x.toLowerCase();let i=0,k=0;while((i=xl.indexOf(ql,i))>=0&&k<4){body+=`<div class="faq"><b>${r.n} ${esc(r.t)}</b><br>…${ruleTextHtml(x.slice(Math.max(0,i-120),i+200),q)}…</div>`;i+=ql.length+200;k++;}}
    for(const b of (TS.FAQ||[]))if(b.toLowerCase().indexOf(ql)>=0)body+=`<div class="faq"><b>FAQ</b> ${ruleTextHtml(b.slice(0,500),q)}</div>`;
    if(!body)body='<p>Sin resultados.</p>';
  }else if(sec==='faq'){body='<h3>Dictámenes clave (español)</h3>'+(TS.FAQ_ES||[]).map(x=>`<div class="faq">${esc(x.t)}</div>`).join('')+'<h3>FAQ v5 original (inglés)</h3>'+(TS.FAQ||[]).map(b=>`<div class="faq">${esc(b).replace(/^Q\./,'<b>P.</b>').replace(/ A\. /,'<br><b>R.</b> ')}</div>`).join('');}
  else if(sec){const r=R.find(x=>x.n===sec);const es=TS.RULES_ES&&TS.RULES_ES[sec];
    body=r?`<h3>${r.n} ${esc(r.t)}</h3>`+(es?`<div class="rulesx" style="max-height:none">${es}</div><details style="margin-top:8px"><summary style="cursor:pointer;color:var(--gold)">Texto original completo (inglés)</summary><div class="rulesx">${esc(r.x)}</div></details>`:`<div class="rulesx">${esc(r.x)}</div>`):'';}
  else body='<p style="color:var(--mut)">Resumen en español de cada capítulo del reglamento 2015 (con el texto original en inglés desplegable) y dictámenes clave del FAQ v5. Elige un capítulo o busca una palabra. Resúmenes en español de cada acción: botón ❓ al elegir una carta.</p>';
  m.firstElementChild.innerHTML=h+body+`<div class="row"><button class="pri" id="rX">${back?'Volver':'Cerrar'}</button></div>`;
  $('#rX').onclick=()=>{back?back():closeModal();};
  $('#rPdf').onclick=()=>{TS.showDocs({q:q||''});};
  m.firstElementChild.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>showRules(b.dataset.sec,null,back));
  const inp=$('#rq');inp.oninput=()=>{clearTimeout(inp._t);inp._t=setTimeout(()=>{showRules(null,inp.value,back);const n=$('#rq');n.focus();n.setSelectionRange(n.value.length,n.value.length);},350);};
}

/* ================= menús ================= */
function showSetup(){
  const saves=getSaves();
  const m=$('#modal');m.classList.remove('hidden');m.firstElementChild.classList.add('setup');
  const prev=JSON.parse(LS.get('ts_cfg')||'{"mode":"ai","human":"US","level":"medium","optional":false}');
  m.firstElementChild.innerHTML=`<h2>Nueva partida</h2><p style="color:var(--mut);margin-top:-4px;font-size:13px">Tablero y cartas originales del módulo (en inglés); ayudas y textos en español.</p>
  ${saves.length?'<h3>Partidas guardadas</h3><div class="row col" id="sSaves">'+saves.map(x=>`<div class="opt" style="background:var(--panel2);border-radius:10px;padding:8px 10px"><span style="font-size:13px">${esc(x.name)}<br><small>${new Date(x.t).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})}</small></span><span style="display:flex;gap:6px"><button class="pri" data-r="${x.id}">Continuar</button><button data-d="${x.id}">🗑</button></span></div>`).join('')+'</div>':''}
  <h3>Modo de juego</h3><div class="seg" id="sMode"><button data-v="ai">Contra la IA</button><button data-v="hot">2 jugadores<small>mismo dispositivo</small></button><button data-v="host">Online<small>crear partida</small></button><button data-v="aivai">Ver IA vs IA</button></div>
  <div id="sAIbox"><h3>Tu bando</h3><div class="seg" id="sSide"><button data-v="US">EEUU</button><button data-v="USSR">URSS</button></div>
  <h3>Dificultad de la IA</h3><div class="seg" id="sLevel"><button data-v="easy">Fácil</button><button data-v="medium">Media</button><button data-v="hard">Difícil</button></div></div>
  <h3>Escenario</h3><div class="seg" id="sScn"><button data-v="">Partida completa</button><button data-v="ccw">Guerra Civil China</button><button data-v="late">Late War (turno 8)</button></div>
  <h3>Puja de torneo (influencia extra al empezar)</h3><div class="seg" id="sBid"><button data-v="">Sin puja</button><button data-v="US2">EEUU +2</button><button data-v="US4">EEUU +4</button><button data-v="USSR2">URSS +2</button><button data-v="USSR4">URSS +4</button></div>
  <h3>Reglas de torneo y opcionales del diseñador</h3><div class="seg" id="sHouse" style="flex-wrap:wrap"><button data-v="tour">Torneo: revelar retenidas</button><button data-v="realFree">Realinear sin límite DEFCON</button><button data-v="realSafe">No pierdes al realinear</button><button data-v="mixOps">Mezclar influencia y realinear</button><button data-v="spaceDump">Espacio sin tirar dado</button></div>
  <h3>Opciones</h3><div class="seg" id="sOpt"><button data-v="0">Cartas opcionales: no</button><button data-v="1">Cartas opcionales: sí</button></div>
  <div class="row"><button class="pri" id="sGo">Empezar partida</button><button id="sJoin">Unirme a partida online</button></div>
  <div class="row"><button id="sSet">⚙ Ajustes</button><button id="sSt">📊 Estadísticas</button><button id="sBk">💾 Copia</button><button id="sAb">ℹ Acerca de</button></div>
  <p style="color:var(--mut);font-size:12px;margin-top:10px">La IA mejora con cada partida que juegas contra ella (aprendizaje por refuerzo guardado en tu dispositivo).</p>`;
  const S=Object.assign({},prev);
  const mark=()=>{
    for(const [id,key] of [['sMode','mode'],['sSide','human'],['sLevel','level']])$('#'+id).querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===S[key]));
    $('#sOpt').querySelectorAll('button').forEach(b=>b.classList.toggle('on',(b.dataset.v==='1')===!!S.optional));
    $('#sScn').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===(S.scenario||'')));
    $('#sBid').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===(S.bid||'')));
    $('#sHouse').querySelectorAll('button').forEach(b=>b.classList.toggle('on',(S.house||[]).indexOf(b.dataset.v)>=0));
    $('#sBid').style.display=S.scenario==='late'?'none':'';
    $('#sAIbox').style.display=S.mode==='hot'?'none':'';
    $('#sSide').style.display=S.mode==='aivai'?'none':'';
    $('#sLevel').style.display=(S.mode==='host')?'none':'';
  };
  for(const [id,key] of [['sMode','mode'],['sSide','human'],['sLevel','level']])$('#'+id).querySelectorAll('button').forEach(b=>b.onclick=()=>{S[key]=b.dataset.v;mark();});
  $('#sOpt').querySelectorAll('button').forEach(b=>b.onclick=()=>{S.optional=b.dataset.v==='1';mark();});
  $('#sScn').querySelectorAll('button').forEach(b=>b.onclick=()=>{S.scenario=b.dataset.v;mark();});
  $('#sBid').querySelectorAll('button').forEach(b=>b.onclick=()=>{S.bid=b.dataset.v;mark();});
  $('#sHouse').querySelectorAll('button').forEach(b=>b.onclick=()=>{const h=S.house=(S.house||[]).slice();const i=h.indexOf(b.dataset.v);if(i>=0)h.splice(i,1);else h.push(b.dataset.v);mark();});
  mark();
  $('#sGo').onclick=()=>{LS.set('ts_cfg',JSON.stringify(S));if(S.mode==='host'){startHostFlow(S);return;}closeModal();startGame(S);};
  $('#sJoin').onclick=()=>startJoinFlow();
  $('#sSet').onclick=()=>TS.Extras.settings(showSetup);$('#sSt').onclick=()=>TS.Extras.stats(showSetup);$('#sBk').onclick=()=>TS.Extras.backup(showSetup);$('#sAb').onclick=()=>TS.Extras.about(showSetup);
  m.firstElementChild.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const o=saves.find(x=>x.id===b.dataset.r);if(o){closeModal();resume(o);}});
  m.firstElementChild.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{delSave(b.dataset.d);showSetup();});
}
function showMenu(){
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<h2>Menú</h2><div class="row col">
  <button id="mnNew">Nueva partida</button>
  ${cfg.mode==='ai'?`<div class="seg" id="mnLv"><button data-v="easy">Fácil</button><button data-v="medium">Media</button><button data-v="hard">Difícil</button></div>`:''}
  <button id="mnSpd">Velocidad de la IA: ${cfg.speed==='fast'?'rápida (sin cámara)':cfg.speed==='slow'?'½× (lenta)':'×1 (normal)'}</button>
  <button id="mnCam">Cámara guiada en el turno de la IA: ${LS.get('ts_cam')==='0'?'desactivada':'activada'}</button>
  <button id="mnRst">Reiniciar el aprendizaje de la IA</button>
  <button id="mnSave">💾 Guardar partida ahora</button>
  <button id="mnRep">🎬 Repetir jugadas del rival</button>
  <button id="mnHist">🕘 Historial / repetición</button>
  <button id="mnTrk">📋 Pistas del tablero</button>
  <button id="mnPiles">🃏 Descarte y cartas eliminadas</button>
  <button id="mnTut">🎓 Tutorial</button>
  ${(cfg.mode==='host'||cfg.mode==='guest')?'<button id="mnDraw">🤝 Proponer tablas</button><button id="mnEmo">😀 Emote</button>':''}
  ${cfg.mode!=='aivai'?'<button id="mnRes">🏳 Abandonar partida</button>':''}
  <button id="mnSet">⚙ Ajustes</button><button id="mnSt">📊 Estadísticas y logros</button><button id="mnBk">💾 Copia de seguridad</button><button id="mnAb">ℹ Acerca de</button>
  <button id="mnAu">Acciones sin decisión: ${LS.get('ts_auto')==='0'?'las hago yo':'automáticas'}</button>
  <button id="mnTz">Zoom al tocar un país (móvil): ${LS.get('ts_tapzoom')==='0'?'desactivado':'activado'}</button>
  <button id="mnConf">Confirmar mis acciones: ${confirmOn?'activado':'desactivado'}</button>
  <button id="mnRules">📖 Reglamento y FAQ (resumen en español)</button>
  <button id="mnDocs">📚 Documentos PDF (reglamento, FAQ, cartas)</button>
  <button id="mnHelp">Ayuda de la interfaz</button>
  <button id="mnX">Cerrar</button></div>`;
  $('#mnX').onclick=closeModal;$('#mnNew').onclick=()=>{closeModal();showSetup();};
  $('#mnSpd').onclick=()=>{cfg.speed=cfg.speed==='slow'?'normal':cfg.speed==='fast'?'slow':'fast';save();showMenu();};
  $('#mnCam').onclick=()=>{LS.set('ts_cam',LS.get('ts_cam')==='0'?'1':'0');showMenu();};
  $('#mnRst').onclick=()=>{LS.del('ts_ai_w');initAI();toast('IA restablecida');};
  const lv=$('#mnLv');if(lv){lv.querySelectorAll('button').forEach(b=>{b.classList.toggle('on',b.dataset.v===cfg.level);b.onclick=()=>{cfg.level=b.dataset.v;save();lv.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));toast('Nivel: '+b.textContent);};});}
  $('#mnHist').onclick=()=>showHistory(false);
  $('#mnSave').onclick=()=>{saveNow();closeModal();};
  $('#mnRep').onclick=()=>{closeModal();replayRival();};
  $('#mnSet').onclick=()=>TS.Extras.settings(showMenu);$('#mnSt').onclick=()=>TS.Extras.stats(showMenu);$('#mnBk').onclick=()=>TS.Extras.backup(showMenu);$('#mnAb').onclick=()=>TS.Extras.about(showMenu);
  if($('#mnRes'))$('#mnRes').onclick=()=>{if(!confirm('¿Abandonar la partida? Contará como derrota.'))return;closeModal();doResign(cfg.mode==='hot'&&G.pend?G.pend.p:cfg.human);};
  if($('#mnDraw'))$('#mnDraw').onclick=()=>{closeModal();offerDraw();};
  if($('#mnEmo'))$('#mnEmo').onclick=()=>TS.Extras.emotes(e=>TS.Net.send({t:'emote',e:e}));
  $('#mnTrk').onclick=()=>{closeModal();showTrackSheet();};
  $('#mnPiles').onclick=()=>showPiles('discard');
  $('#mnTut').onclick=()=>{closeModal();startTutorial(0);};
  $('#mnAu').onclick=()=>{LS.set('ts_auto',LS.get('ts_auto')==='0'?'1':'0');showMenu();};
  $('#mnTz').onclick=()=>{LS.set('ts_tapzoom',LS.get('ts_tapzoom')==='0'?'1':'0');showMenu();};
  $('#mnConf').onclick=()=>{confirmOn=!confirmOn;LS.set('ts_confirm',confirmOn?'1':'0');showMenu();};
  $('#mnRules').onclick=()=>showRules(null,null,null);
  $('#mnDocs').onclick=()=>{closeModal();TS.showDocs();};
  $('#mnHelp').onclick=()=>{closeModal();$('#side').classList.add('open');setTab('help');};
}
function setTab(t){
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t===t));
  $('#tabLog').classList.toggle('hidden',t!=='log');$('#tabRival').classList.toggle('hidden',t!=='rival');$('#tabHelp').classList.toggle('hidden',t!=='help');
}


/* ================= historial, deshacer, resumen, previsión, pilas, tutorial ================= */
let viewing=false,resumeAfterView=false,hist=[],undoStack=[],lastSnapKey='',sumKey='';
function pushHist(){
  const p=G&&G.pend;if(!p||viewing)return;
  if(!AI.isTop(p)&&!G.over)return;
  const key=G.turn+'|'+G.ar+'|'+p.p+'|'+p.k+'|'+G.log.length;
  if(hist.length&&hist[hist.length-1].key===key)return;
  const lite=Object.assign({},G,{log:G.log.slice(-60),moves:G.moves.slice(-40),hist:undefined});
  hist.push({key:key,tn:G.turn,sq:G.seq,pl:p.p,label:`T${G.turn} R${G.ar} · ${SN(p.p)}`,n:G.log.length,s:JSON.stringify(lite)});
  if(hist.length>400)hist.shift();
}
function showHistory(auto,lo,title){
  lo=lo||0;
  if(!hist.length){toast('Aún no hay historial');return;}
  const real=G;viewing=true;
  let i=auto?lo:hist.length-1,timer=null;
  const bar=document.createElement('div');bar.id='histbar';
  bar.innerHTML=`<div class="hb"><b>${title||'Historial'}</b> <span id="hLab"></span></div><input id="hRange" type="range" min="${lo}" max="${hist.length-1}" value="${i}"><div class="row" style="margin:6px 0 0"><button id="hPrev">◀</button><button id="hPlay">▶ Reproducir</button><button id="hNext">▶|</button><button class="pri" id="hExit">Volver a la partida</button></div>`;
  document.body.appendChild(bar);
  const show=()=>{
    const h=hist[i];G=JSON.parse(h.s);G.dlog=[];
    prevInf=null;renderTop();renderMap();renderLog();$('#hLab').textContent=`${i-lo+1}/${hist.length-lo} · ${h.label}`;$('#hRange').value=i;
    const t=$('#tabLog');t.scrollTop=t.scrollHeight;
  };
  const stop=()=>{clearInterval(timer);timer=null;$('#hPlay').textContent='▶ Reproducir';};
  const play=()=>{if(timer)return stop();$('#hPlay').textContent='⏸ Pausa';if(i>=hist.length-1)i=lo;timer=setInterval(()=>{if(i>=hist.length-1){stop();return;}i++;show();},900);};
  $('#hRange').oninput=e=>{stop();i=+e.target.value;show();};
  $('#hPrev').onclick=()=>{stop();i=Math.max(lo,i-1);show();};
  $('#hNext').onclick=()=>{stop();i=Math.min(hist.length-1,i+1);show();};
  $('#hPlay').onclick=play;
  $('#hExit').onclick=()=>{stop();bar.remove();G=real;viewing=false;prevInf=null;lastLogLen=0;render();if(resumeAfterView){resumeAfterView=false;loop();}else if(!G.over)renderPrompt();};
  closeModal();$('#side').classList.remove('open');
  show();if(auto)play();
}
/* selector de país (hoja inferior con buscador) */
function showCountryPicker(){
  if(!G||viewing)return;
  const t=targetSet();
  const m=$('#modal');m.classList.remove('hidden');
  const all=TS.COUNTRIES.filter(c=>!c.ccw).slice().sort((a,b)=>(t&&t.has(b.id)?1:0)-(t&&t.has(a.id)?1:0)||a.es.localeCompare(b.es,'es'));
  m.firstElementChild.innerHTML=`<h2>Países</h2><input id="ctrysearch" type="search" inputmode="search" autocomplete="off" placeholder="Buscar país…" aria-label="Buscar país"><div class="clist" id="clist"></div><div class="row"><button id="mx">Cerrar</button></div>`;
  const L=$('#clist');
  const draw=q=>{
    q=(q||'').trim().toLowerCase();let h='',lastT=null;
    for(const c of all){
      if(q&&c.es.toLowerCase().indexOf(q)<0&&(REGN[c.reg]||'').toLowerCase().indexOf(q)<0)continue;
      const isT=!!(t&&t.has(c.id));
      if(isT!==lastT){h+=isT?'<h4>Elegibles ahora</h4>':(t?'<h4>Resto</h4>':'');lastT=isT;}
      const i=G.inf[c.id],x=TS.ctl(G,c.id);
      h+=`<button class="cit${isT?' t':''}" data-id="${c.id}"><span>${c.bg?'★ ':''}${esc(c.es)} <small>${esc(REGN[c.reg]||'')} · est. ${c.st}</small></span><span><b style="color:#7cc0ff">${i[0]}</b> / <b style="color:#ff8a8a">${i[1]}</b>${x?' · '+SN(x):''}</span></button>`;
    }
    L.innerHTML=h||'<p style="color:var(--mut)">Sin resultados</p>';
    L.querySelectorAll('.cit').forEach(b=>b.onclick=()=>{
      const id=b.dataset.id;closeModal();
      if(t&&t.has(id)){TS.FX.tick();doAct({c:id});return;}
      const c0=C[id];zoomTo(c0.x-1,c0.y-1,c0.x+1,c0.y+1,480);showCountry(id);
    });
  };
  draw('');$('#ctrysearch').oninput=e=>draw(e.target.value);$('#mx').onclick=closeModal;
}
/* hojas inferiores: arrastrar hacia abajo para cerrar, hacia arriba para ampliar */
function dismissSheet(){
  const b=[...$('#modalBox').querySelectorAll('button')].find(x=>/^(Cerrar|Cancelar|Listo|Volver|Entendido|Ninguna)/.test(x.textContent.trim())&&x.offsetParent);
  if(b){b.click();return true;}return false;
}
function setupSheets(){
  const box=$('#modalBox'),md=$('#modal');let y0=null,dy=0,drag=false;
  box.addEventListener('touchstart',e=>{if(innerWidth>600)return;const t=e.touches[0];const r=box.getBoundingClientRect();
    if(box.scrollTop<=0&&t.clientY-r.top<46){y0=t.clientY;dy=0;drag=true;box.style.transition='none';}else y0=null;},{passive:true});
  box.addEventListener('touchmove',e=>{if(y0===null)return;dy=e.touches[0].clientY-y0;if(dy>0)box.style.transform=`translateY(${dy}px)`;},{passive:true});
  box.addEventListener('touchend',()=>{if(y0===null)return;box.style.transition='';
    if(dy>90){if(!dismissSheet())box.style.transform='';else box.style.transform='';}
    else if(dy<-50){box.classList.add('tall');box.style.transform='';}
    else{box.style.transform='';if(Math.abs(dy)<6)box.classList.toggle('tall');}
    y0=null;dy=0;});
  md.addEventListener('click',e=>{if(e.target===md&&innerWidth<=600)dismissSheet();});
  new MutationObserver(()=>{if(md.classList.contains('hidden')){box.classList.remove('tall');box.style.transform='';}}).observe(md,{attributes:true,attributeFilter:['class']});
}
/* repetición de las jugadas del rival (turno anterior + lo que va de este) */
function applyMove(V,m){
  switch(m.k){
    case 'inf':if(V.inf[m.c]){V.inf[m.c][0]+=m.d[0];V.inf[m.c][1]+=m.d[1];}break;
    case 'vp':V.vp=Math.max(-20,Math.min(20,V.vp+(m.side==='US'?m.n:-m.n)));break;
    case 'defcon':V.defcon=Math.max(1,Math.min(5,V.defcon+m.n));break;
    case 'space':V.space[m.side]=m.n;break;
  }
}
function unapplyMove(V,m){
  switch(m.k){
    case 'inf':if(V.inf[m.c]){V.inf[m.c][0]-=m.d[0];V.inf[m.c][1]-=m.d[1];}break;
    case 'vp':V.vp-=(m.side==='US'?m.n:-m.n);break;
    case 'defcon':V.defcon-=m.n;break;
    case 'space':V.space[m.side]=Math.max(0,m.n-1);break;
  }
}
/* 🎬 vídeo: vuelve a ver, paso a paso y a ½× o ×1, lo que hizo el rival en su última jugada */
function replayRival(){
  if(viewing||!G||!cfg)return;
  const ms=rivalMoves();
  if(!ms.length){toast('El rival aún no ha jugado');return;}
  const rival=rivalSide(),real=G,first=ms[0];
  let V0=null;
  for(let j=hist.length-1;j>=0;j--){const h=hist[j];if(h.sq!==undefined&&h.tn===G.turn&&h.sq<=first.seq&&h.pl===rival){V0=JSON.parse(h.s);break;}}
  if(!V0){V0=JSON.parse(JSON.stringify(Object.assign({},real,{log:[],moves:[]})));for(let i=ms.length-1;i>=0;i--)unapplyMove(V0,ms[i]);}
  V0.dlog=[];
  const steps=[{t:'start'}].concat(ms.filter(m=>describeMove(m)),[{t:'end'}]);
  let i=0,timer=null,V=null,rate=LS.get('ts_vidspd')==='slow'?2:1;
  viewing=true;resumeAfterView=resumeAfterView||false;
  const bar=document.createElement('div');bar.id='histbar';bar.className='vid';
  bar.innerHTML=`<div class="hb"><b>🎬 ${SN(rival)}: su última jugada</b> <span id="hLab"></span></div><input id="hRange" type="range" min="0" max="${steps.length-1}" value="0"><div class="row" style="margin:6px 0 0"><button id="hPrev" aria-label="Paso atrás">◀</button><button id="hPlay">⏸ Pausa</button><button id="hNext" aria-label="Paso adelante">▶|</button><span class="seg spd" id="vSpd"><button data-v="slow">½×</button><button data-v="normal">×1</button></span><button class="pri" id="hExit">Volver</button></div>`;
  document.body.appendChild(bar);
  const mark=()=>bar.querySelectorAll('#vSpd button').forEach(x=>x.classList.toggle('on',(x.dataset.v==='slow')===(rate===2)));
  const show=(n)=>{ // reconstruye el estado hasta el paso n (así ◀ y la barra funcionan igual)
    i=n;V=JSON.parse(JSON.stringify(V0));let prev=null;
    for(let k=1;k<=n&&k<steps.length-1;k++){if(k===n)prev=JSON.parse(JSON.stringify(V.inf));applyMove(V,steps[k]);}
    G=(n>=steps.length-1)?real:V;
    prevInf=prev;renderTop();renderMap();
    const st=steps[n];let lab='Antes de su jugada';
    if(st.t==='end'){lab='Resultado final';aiCaption([],1);const cap=$('#aicap');if(cap)cap.style.display='none';}
    else if(st.t==='start'){const cap=$('#aicap');if(cap)cap.style.display='none';}
    else{lab=`Paso ${n}/${steps.length-2}`;aiCaption([st],(rate*1300)+400);camTo([st]);}
    $('#hLab').textContent=lab;$('#hRange').value=n;
  };
  const stop=()=>{clearInterval(timer);timer=null;$('#hPlay').textContent='▶ Reproducir';};
  const play=()=>{
    if(timer){stop();return;}
    $('#hPlay').textContent='⏸ Pausa';if(i>=steps.length-1)show(0);
    const tick=()=>{if(i>=steps.length-1){stop();return;}show(i+1);if(i>=steps.length-1)stop();else timer=setTimeout(tick,rate*1300);};
    timer=setTimeout(tick,rate*900);
  };
  const stopT=()=>{clearTimeout(timer);clearInterval(timer);timer=null;$('#hPlay').textContent='▶ Reproducir';};
  $('#hRange').oninput=e=>{stopT();show(+e.target.value);};
  $('#hPrev').onclick=()=>{stopT();show(Math.max(0,i-1));};
  $('#hNext').onclick=()=>{stopT();show(Math.min(steps.length-1,i+1));};
  $('#hPlay').onclick=()=>{if(timer){stopT();}else{play();}};
  bar.querySelectorAll('#vSpd button').forEach(b=>b.onclick=()=>{rate=b.dataset.v==='slow'?2:1;LS.set('ts_vidspd',b.dataset.v);mark();});
  $('#hExit').onclick=()=>{stopT();bar.remove();const cap=$('#aicap');if(cap)cap.style.display='none';G=real;viewing=false;prevInf=null;lastLogLen=0;render();if(resumeAfterView){resumeAfterView=false;loop();}else if(!G.over)renderPrompt();};
  closeModal();$('#side').classList.remove('open');
  mark();show(0);play();
}
function saveNow(){
  if(viewing){toast('Sal de la repetición para guardar');return;}
  if(!G||!cfg)return;
  if(cfg.mode==='host'||cfg.mode==='guest'){toast('En partidas online no se guarda en el dispositivo');return;}
  if(G.over){toast('La partida ha terminado');return;}
  save();toast('💾 Partida guardada',1800);
}
/* deshacer */
function onHumanTurn(){
  const p=G.pend;
  if(cfg.mode==='host'||cfg.mode==='guest')return;
  if(p.k==='play'||p.k==='headline'){
    const key=G.turn+'|'+G.ar+'|'+p.p+'|'+G.hands.US.join()+'|'+G.hands.USSR.join()+'|'+G.discard.length;
    if(key!==lastSnapKey){
      lastSnapKey=key;
      if(undoStack.length&&undoStack[undoStack.length-1].turn!==G.turn)undoStack=[];
      undoStack.push({k:p.k,s:JSON.stringify(G),turn:G.turn,ar:G.ar,pl:p.p,key:key,logLen:G.log.length,seq:G.seq,vp:G.vp,defcon:G.defcon,
        tl:trace?{US:trace.US.length,USSR:trace.USSR.length,pol:(trace.pol||[]).length}:null});
      if(undoStack.length>16)undoStack.shift();
    }
    if(p.k==='play')maybeSummary();
  }
}
/* puntos a los que se puede volver dentro de TU turno (el actual y las jugadas anteriores de este turno) */
function undoPoints(){
  if(!G||!G.pend||cfg.mode==='host'||cfg.mode==='guest'||cfg.mode==='aivai')return [];
  const p=G.pend,mid=!(p.k==='play'||p.k==='headline');
  let pts=undoStack.filter(e=>e.turn===G.turn&&e.pl===p.p);
  if(!mid){const cur=G.turn+'|'+G.ar+'|'+p.p+'|'+G.hands.US.join()+'|'+G.hands.USSR.join()+'|'+G.discard.length;pts=pts.filter(e=>e.key!==cur);}
  if(cfg.mode==='hot')pts=mid?pts.slice(-1):[]; // en el mismo dispositivo no se revela lo que hizo el otro jugador
  return pts.slice().reverse();
}
function canUndo(){return undoPoints().length>0;}
/* qué se deshace al volver a un punto: tus acciones, la respuesta del rival y las tiradas */
function undoReport(e){
  const me=e.pl,rv=opp(me),mv=G.moves.filter(m=>m.seq>=e.seq);
  const mine=mv.filter(m=>m.side===me&&m.k==='play').length;
  let rolls=0,rivalVP=0,rivalInf=0,rivalRolls=0;
  for(const m of mv){
    const roll=m.k==='coup'||m.k==='real'||m.k==='war'||(m.k==='space');
    if(roll){rolls++;if(m.side===rv)rivalRolls++;}
    if(m.side===rv&&m.k==='vp'&&m.n>0)rivalVP+=m.n;
    if(m.k==='inf'&&m.side===rv){const d=m.d[rv==='US'?0:1];if(d>0)rivalInf+=d;}
  }
  const dv=(G.vp-e.vp)*(rv==='US'?1:-1);
  return {mine,rolls,rivalRolls,rivalVP:Math.max(rivalVP,dv>0?dv:0),rivalInf,defcon:G.defcon-e.defcon,lines:G.log.length-e.logLen};
}
function showUndo(){
  const pts=undoPoints();if(!pts.length){toast('No hay nada que deshacer');return;}
  const p=G.pend,mid=!(p.k==='play'||p.k==='headline');
  const m=$('#modal');m.classList.remove('hidden');
  const rows=pts.map((e,i)=>{
    const r=undoReport(e);
    const bits=[];
    if(i===0&&mid)bits.push('Vuelves al inicio de la jugada que estás haciendo.');
    else bits.push(`Vuelves a antes de tu jugada de la ronda ${e.ar}.`);
    if(r.rivalVP)bits.push(`<b>El rival ganó ${r.rivalVP} PV</b> desde ese punto: se deshacen.`);
    if(r.rivalInf)bits.push(`El rival colocó ${r.rivalInf} de influencia: se deshace.`);
    if(r.defcon)bits.push(`DEFCON ${r.defcon>0?'+':''}${r.defcon}: se revierte.`);
    if(r.rolls)bits.push(`🎲 ${r.rolls} ${r.rolls===1?'tirada':'tiradas'} (${r.rivalRolls?r.rivalRolls+' del rival':'tuyas'}): <b>al rehacerlo los dados se vuelven a tirar y el resultado puede ser distinto</b>.`);
    return `<div class="urow"><div>${bits.join('<br>')}</div><button data-i="${i}" class="pri">Volver aquí</button></div>`;
  }).join('');
  m.firstElementChild.innerHTML=`<h2>↶ Deshacer</h2><p class="sub">Elige el punto de tu turno al que quieres volver. Las cartas y los PV vuelven a su estado de entonces; los resultados aleatorios no se conservan.</p>${rows}<div class="row"><button id="uX">Cancelar</button></div>`;
  $('#uX').onclick=closeModal;
  m.firstElementChild.querySelectorAll('button[data-i]').forEach(b=>b.onclick=()=>doUndoTo(pts[+b.dataset.i]));
}
function doUndoTo(e){
  closeModal();
  G=JSON.parse(e.s);G.rng=(Math.random()*4294967296)>>>0; // otra tirada
  G.dlog=[];
  const ix=undoStack.indexOf(e);if(ix>=0)undoStack.length=ix+1;
  lastSnapKey=e.key;
  if(trace&&e.tl){trace.US.length=Math.min(trace.US.length,e.tl.US);trace.USSR.length=Math.min(trace.USSR.length,e.tl.USSR);if(trace.pol)trace.pol.length=Math.min(trace.pol.length,e.tl.pol);}
  prevInf=null;resetFx();lastLogLen=0;
  while(hist.length&&hist[hist.length-1].n>G.log.length)hist.pop();
  sel=null;save();toast('Vuelves a ese punto de tu turno (los dados se vuelven a tirar)',2600);loop();
}
const doUndo=showUndo;
/* resumen al empezar tu turno */
function maybeSummary(){
  if(cfg.mode==='aivai'||cfg.mode==='hot')return;
  const rm=rivalMoves();if(!rm.length)return;
  const key=G.turn+'|'+G.ar+'|'+rm.length;if(key===sumKey)return;sumKey=key;
  const items=rm.map(describeMove).filter(Boolean).slice(0,7);if(!items.length)return;
  let b=$('#sumbox');if(!b){b=document.createElement('div');b.id='sumbox';$('#mapwrap').appendChild(b);}
  b.innerHTML=`<b>${SN(rivalSide())} acaba de…</b>${items.map(i=>`<div>${i.t}</div>`).join('')}<div class="sbtn"><button id="sumR">🎬 Repetir</button><button id="sumX">Entendido</button></div>`;
  b.style.display='block';$('#sumX').onclick=()=>{b.style.display='none';};
  $('#sumR').onclick=()=>{b.style.display='none';replayRival();};
  clearTimeout(maybeSummary.t);maybeSummary.t=setTimeout(()=>{b.style.display='none';},14000);
}
/* previsión de Ops */
function coupProb(id,pts){
  const X=G.pend.p,c=C[id];let mod=0;
  if(G.tf.lads)mod+=(G.tf.lads===X?1:-1)*((c.reg==='CA'||c.reg==='SA')?1:0);
  if(G.tf.salt)mod-=1;
  const need=c.st*2;let ok=0,exp=0;
  for(let d=1;d<=6;d++){const t=d+pts+mod;if(t>need){ok++;exp+=t-need;}}
  return {p:ok/6,exp:exp/6,need:need};
}
function realProb(id){
  const X=G.pend.p,O=opp(X),H=TS.helpers;
  let ma=H.adjCtl(G,id,X)+(G.inf[id][si(X)]>G.inf[id][si(O)]?1:0);
  let mb=H.adjCtl(G,id,O)+(G.inf[id][si(O)]>G.inf[id][si(X)]?1:0);
  if(X==='US'&&G.tf.irancontra)ma--;if(O==='US'&&G.tf.irancontra)mb--;
  let w=0,t=0,l=0;
  for(let a=1;a<=6;a++)for(let b=1;b<=6;b++){const d=a+ma-(b+mb);if(d>0)w++;else if(d<0)l++;else t++;}
  return {w:w/36,t:t/36,l:l/36};
}
function opsPts(){const s=G.ops;return s?Math.max(1,s.pts+(s.bonus&&!s.bonus.broken?s.bonus.pts:0)):1;}
function previewText(id,mode){
  mode=mode||(G.pend&&G.pend.mode);
  if(!G.pend||(G.pend.k!=='ops'&&G.pend.k!=='opsmode'))return '';
  const c=C[id];
  if(mode==='coup'){const r=coupProb(id,opsPts());
    return `Golpe: éxito ${Math.round(r.p*100)}% (necesitas superar ${r.need}; ~${r.exp.toFixed(1)} influencias de media)${c.bg?' · baja el DEFCON a '+(G.defcon-1):''}`;}
  if(mode==='real'){const r=realProb(id);return `Realineamiento: ganas ${Math.round(r.w*100)}% · empate ${Math.round(r.t*100)}% · pierdes ${Math.round(r.l*100)}%`;}
  if(mode==='inf'){const X=G.pend.p,O=opp(X),inf=G.inf[id];const cost=TS.ctl(G,id)===O?2:1;
    const after=inf[si(X)]+1;const wouldCtl=after>=c.st&&after-inf[si(O)]>=c.st;
    return `Influencia: coste ${cost} Op${cost>1?'s':''}${wouldCtl&&TS.ctl(G,id)!==X?' · con +1 ganarías el control':''}`;}
  return '';
}
function opsBadges(){
  const p=G.pend;if(!p||p.k!=='ops'||ctrl(p.p)!=='human'||hideTok)return;
  if(p.mode!=='coup'&&p.mode!=='real')return;
  const t=targetSet();if(!t)return;
  const pts=opsPts();
  for(const id of t){
    const c=C[id];let pr=p.mode==='coup'?coupProb(id,pts).p:realProb(id).w;
    const col=pr>=.6?'#4fc27a':pr>=.35?'#f2c14e':'#ff7a5c';
    el('rect',{x:c.x-36,y:c.y+26,width:72,height:30,rx:10,fill:'#0e1722',stroke:col,'stroke-width':4},gHi);
    const tx=el('text',{x:c.x,y:c.y+48,'text-anchor':'middle','font-size':22,'font-weight':800,fill:col},gHi);tx.textContent=Math.round(pr*100)+'%';
  }
}
/* pilas de cartas */
function showPiles(tab){
  tab=tab||'hand';
  const m=$('#modal');m.classList.remove('hidden');
  const v=viewer();
  const sets={hand:G.hands[v].concat(G.china.holder===v?[6]:[]),discard:G.discard.slice().reverse(),removed:G.removed.slice(),effects:G.effects.filter(id=>CARDS[id])};
  const names={hand:'Mi mano',discard:'Descarte',removed:'Eliminadas',effects:'En efecto'};
  if(G.tf&&G.tf.revealUS&&v==='USSR'){sets.rival=G.hands.US.slice();names.rival='Mano EEUU (revelada)';}
  m.firstElementChild.innerHTML=`<h2>Cartas</h2><div class="seg">${Object.keys(names).map(k=>`<button data-t="${k}" class="${k===tab?'on':''}">${names[k]} (${sets[k].length})</button>`).join('')}</div><p style="color:var(--mut);font-size:12px">Toca dos veces una carta para ampliarla.</p><div class="pickgrid" id="pg"></div><div class="row"><button class="pri" id="pX">Cerrar</button></div>`;
  const pg=$('#pg');sets[tab].forEach(id=>pg.appendChild(cardEl(id,{onclick:()=>showCardModal(id,null)})));
  if(!sets[tab].length)pg.innerHTML='<p style="color:var(--mut)">Vacío</p>';
  $('#pX').onclick=closeModal;
  m.firstElementChild.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>showPiles(b.dataset.t));
}
/* tutorial */
const TUT=[
 {sel:'#tracks .vpbar',t:'<b>Puntos de victoria.</b> Empiezas en 0. Gana EEUU al llegar a +20 y la URSS a −20. Se ganan con eventos, puntuaciones de región y la carrera espacial.'},
 {sel:'#tracks .defcon',t:'<b>DEFCON.</b> Mide la tensión nuclear. Baja con golpes en países clave y algunos eventos. ¡Si llega a 1, la guerra nuclear la pierde quien la provoque!'},
 {sel:'#mapwrap',t:'<b>El mapa.</b> Cada país muestra su estabilidad (círculo de la esquina), una ★ si es país clave y las fichas de influencia: azul EEUU, rojo URSS. El borde marca quién lo controla. Pellizca para ampliar; dos toques = detalle.'},
 {sel:'#hand',t:'<b>Tu mano.</b> Toca una carta para elegir cómo jugarla: <i>Evento</i> (su texto), <i>Operaciones</i> (influencia, realineamiento o golpe) o <i>Carrera espacial</i>. Dos toques = ampliar. Las cartas del rival jugadas por Ops también activan su evento.'},
 {sel:'#prompt',t:'<b>Barra de acción.</b> Te dice qué hacer ahora. El botón ❓ Reglas abre el reglamento y el FAQ de lo que vas a hacer, antes de ejecutarlo.'},
 {sel:'#zoombar',t:'<b>Herramientas del mapa.</b> El ojo oculta las fichas para ver el mapa limpio; + / − hacen zoom y el último botón encuadra el mapa. Arriba, los botones de región saltan a cada zona.'},
 {sel:'#btnMore',t:'<b>Más acciones (⋯).</b> Guardar, repetir las jugadas del rival, buscar país, eventos en vigor y pilas de descarte. Un punto dorado avisa de que hay eventos en vigor.'},
 {sel:'#btnLog',t:'<b>Registro y rival.</b> Aquí ves todo lo ocurrido y la pestaña Rival resume lo último que hizo tu adversario (también resaltado en el mapa con números de orden).'},
 {sel:'#btnMenu',t:'<b>Menú.</b> Guardar/continuar partidas, deshacer, confirmar acciones, historial con repetición, reglamento, ajustes y estadísticas.'}
];
function startTutorial(i){
  i=i||0;let ov=$('#tutov');
  if(!ov){ov=document.createElement('div');ov.id='tutov';document.body.appendChild(ov);}
  if(i>=TUT.length){ov.remove();LS.set('ts_tut','1');return;}
  const st=TUT[i];const target=document.querySelector(st.sel);
  const r=target?target.getBoundingClientRect():{left:20,top:80,width:200,height:60};
  const pad=6;
  ov.innerHTML=`<div class="tspot" style="left:${r.left-pad}px;top:${r.top-pad}px;width:${r.width+pad*2}px;height:${r.height+pad*2}px"></div>
   <div class="tbub" id="tbub">${st.t}<div class="row"><button id="tSkip">Saltar</button><button class="pri" id="tNext">${i===TUT.length-1?'Terminar':'Siguiente ('+(i+1)+'/'+TUT.length+')'}</button></div></div>`;
  const b=$('#tbub');const vh=window.innerHeight;
  const below=r.top+r.height/2<vh/2;
  b.style.top=below?Math.min(vh-190,r.top+r.height+16)+'px':'auto';b.style.bottom=below?'auto':Math.max(10,vh-r.top+16)+'px';
  $('#tNext').onclick=()=>startTutorial(i+1);$('#tSkip').onclick=()=>{ov.remove();LS.set('ts_tut','1');};
}

/* ================= online ================= */
function netCommon(){
  const N=TS.Net;
  N.onstate=st=>{if(st==='closed'&&cfg&&(cfg.mode==='host'||cfg.mode==='guest'))lostConn();};
}
async function startHostFlow(S,reconnect){
  const N=TS.Net;netCommon();
  const m=$('#modal');m.firstElementChild.innerHTML='<h2>Crear partida online</h2><p>Generando código…</p>';
  let code;try{code=await N.host();}catch(e){m.firstElementChild.innerHTML='<h2>Online no disponible</h2><p>Tu navegador no permite WebRTC.</p><div class="row"><button id="mx">Cerrar</button></div>';$('#mx').onclick=closeModal;return;}
  m.firstElementChild.innerHTML=`<h2>Crear partida online</h2>
  <p><b>1.</b> Envía este código a tu rival (WhatsApp, etc.):</p>
  <textarea id="oc" readonly style="width:100%;height:84px;font-size:11px;background:#0b121b;color:#fff;border-radius:8px;border:1px solid var(--line)">${code}</textarea>
  <div class="row"><button id="ocp">Copiar código</button></div>
  <p><b>2.</b> Pega aquí el código de respuesta que te devuelva:</p>
  <textarea id="oa" style="width:100%;height:84px;font-size:11px;background:#0b121b;color:#fff;border-radius:8px;border:1px solid var(--line)"></textarea>
  <div class="row"><button id="ox">Cancelar</button><button class="pri" id="ogo">Conectar</button></div>
  <p style="color:var(--mut);font-size:12px">Tú juegas con ${SN(S.human)}. Ambos dispositivos deben estar conectados a Internet.</p>`;
  $('#ocp').onclick=()=>{$('#oc').select();try{navigator.clipboard.writeText(code);}catch(e){document.execCommand('copy');}toast('Código copiado');};
  $('#ox').onclick=closeModal;
  N.onmsg=msg=>{
    if(netMsgCommon(msg))return;
    if(msg.t==='ans'&&cfg&&cfg.mode==='host'&&G&&G.pend&&G.pend.p!==cfg.human){
      if(TS.act(G,msg.ans)){save();loop();}else{toast('Acción remota no válida');broadcast();}
    }
  };
  N.onstate=st=>{
    if(st==='open'&&reconnect){closeModal();broadcast();toast('¡Rival reconectado!');return;}
    if(st==='open'){closeModal();
      cfg={mode:'host',human:S.human,level:'medium',optional:!!S.optional,scenario:S.scenario||'',bid:S.bid||'',house:S.house||[],speed:'normal'};
      G=TS.newGame({seed:(Math.random()*4e9)>>>0,optional:cfg.optional,scenario:cfg.scenario==='late'?'late':'',ccw:cfg.scenario==='ccw',bid:bidOf(cfg.bid),house:cfg.house||[]});trace=null;lastViewer=null;lastLogLen=0;
      $('#app').classList.remove('hidden');fitAll();loop();toast('¡Rival conectado!');
    }else if(st==='closed'&&cfg&&cfg.mode==='host')lostConn();
  };
  $('#ogo').onclick=async()=>{try{await N.acceptAnswer($('#oa').value);$('#ogo').textContent='Conectando…';}catch(e){toast('Código no válido');}};
}
async function startJoinFlow(){
  const N=TS.Net;netCommon();
  const m=$('#modal');m.classList.remove('hidden');
  m.firstElementChild.innerHTML=`<h2>Unirme a partida online</h2><p><b>1.</b> Pega el código que te envió el anfitrión:</p>
  <textarea id="oa" style="width:100%;height:84px;font-size:11px;background:#0b121b;color:#fff;border-radius:8px;border:1px solid var(--line)"></textarea>
  <div class="row"><button id="ox">Cancelar</button><button class="pri" id="ogo">Generar respuesta</button></div><div id="oout"></div>`;
  $('#ox').onclick=closeModal;
  N.onmsg=msg=>{
    if(netMsgCommon(msg))return;
    if(msg.t==='state'){
      if(!cfg||cfg.mode!=='guest'){cfg={mode:'guest',human:msg.guestSide,level:'medium',speed:'normal'};closeModal();$('#app').classList.remove('hidden');trace=null;lastLogLen=0;G=msg.g;resetFx();fitAll();}
      else{G=msg.g;closeModal();}
      waitingRemote=false;loop();
    }
  };
  N.onstate=st=>{if(st==='closed'&&cfg&&cfg.mode==='guest')lostConn();};
  $('#ogo').onclick=async()=>{
    try{const ans=await N.join($('#oa').value);
      $('#oout').innerHTML=`<p><b>2.</b> Devuelve este código al anfitrión y espera:</p><textarea id="oc" readonly style="width:100%;height:84px;font-size:11px;background:#0b121b;color:#fff;border-radius:8px;border:1px solid var(--line)">${ans}</textarea><div class="row"><button id="ocp">Copiar código</button></div>`;
      $('#ocp').onclick=()=>{$('#oc').select();try{navigator.clipboard.writeText(ans);}catch(e){document.execCommand('copy');}toast('Código copiado');};
    }catch(e){toast('Código no válido');}
  };
}

/* ================= arranque ================= */
function bidOf(v){const m=/^(US|USSR)(\d)$/.exec(v||'');return m?{side:m[1],n:+m[2]}:null;}
function startGame(S){
  cfg={mode:S.mode,human:S.human||'US',level:S.level||'medium',optional:!!S.optional,scenario:S.scenario||'',bid:S.bid||'',house:S.house||[],speed:'normal',slotId:'s'+Date.now()};
  G=TS.newGame({seed:(Math.random()*4e9)>>>0,optional:cfg.optional,scenario:cfg.scenario==='late'?'late':'',ccw:cfg.scenario==='ccw',bid:bidOf(cfg.bid),house:cfg.house||[]});
  trace=null;prevInf=null;lastViewer=null;curtainFor=null;lastLogLen=0;sel=null;resetFx();hist=[];undoStack=[];lastSnapKey='';sumKey='';viewing=false;
  $('#app').classList.remove('hidden');
  save();fitAll();loop();
  if(!LS.get('ts_tut')&&cfg.mode==='ai')setTimeout(()=>startTutorial(0),900);
}
function resume(o){
  cfg=o.cfg;G=o.g;prevInf=null;resetFx();trace=null;hist=o.hist||[];undoStack=[];lastSnapKey='';sumKey='';viewing=false;lastViewer=null;curtainFor=null;lastLogLen=0;
  $('#app').classList.remove('hidden');fitAll();loop();
}
function init(){
  document.addEventListener('pointerdown',()=>TS.FX.unlock(),{once:true});
  initAI();buildMap();setupGestures();renderHelp();
  $('#btnMenu').onclick=showMenu;
  $('#tracks').onclick=showTrackSheet;$('#btnSave').onclick=saveNow;$('#btnRep').onclick=replayRival;$('#btnCtry').onclick=showCountryPicker;$('#btnPiles').onclick=()=>showPiles('discard');$('#btnEff').onclick=showEffects;setupSheets();
  $('#btnLog').onclick=()=>$('#side').classList.toggle('open');
  {const dock=$('#dock'),mb=$('#btnMore');const setO=o=>{dock.classList.toggle('open',o);mb.setAttribute('aria-expanded',o?'true':'false');};
   mb.onclick=e=>{e.stopPropagation();setO(!dock.classList.contains('open'));};
   dock.addEventListener('click',e=>{if(e.target.closest('button'))setTimeout(()=>setO(false),0);});
   document.addEventListener('pointerdown',e=>{if(dock.classList.contains('open')&&!e.target.closest('#dock,#btnMore'))setO(false);},true);
   const sync=()=>mb.classList.toggle('dot',!!dock.querySelector('.has,.alert'));
   new MutationObserver(sync).observe(dock,{subtree:true,attributes:true,attributeFilter:['class']});sync();}
  document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.t));
  $('#modal').addEventListener('click',e=>{if(e.target.id==='modal'&&G&&G.pend&&G.pend.k!=='choice'&&G.pend.k!=='card'&&G.pend.k!=='cards'&&G.pend.k!=='trap')closeModal();});
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
  window.TSUI={get G(){return G;},start:startGame,act:doAct,get cfg(){return cfg;}};
  window.TSUI.setup=showSetup;
  TS.Extras.title(showSetup,resume);
}
window.addEventListener('load',()=>{window.TS.AI_PRETRAINED=window.TS.AI_PRETRAINED||null;init();});
TS._dbg={render:()=>render(),G:()=>G,ctrl:p=>ctrl(p),act:a=>doAct(a),busy:()=>busy};
})();
