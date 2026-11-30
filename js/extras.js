/* Extras de producto: ajustes, accesibilidad, estadísticas, logros, copia de seguridad, aviso legal, pantalla de título, emotes */
(function(){
'use strict';
const TS=window.TS;const FX=TS.FX;
const E=TS.Extras={};
const LS={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $=s=>document.querySelector(s);
function toast(t){const e=$('#toast');if(!e)return;e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2400);}
E.toast=toast;

/* ---------- preferencias ---------- */
const PREF=E.prefs=Object.assign({theme:'dark',text:1,cb:false,sr:false,lang:'es'},(function(){try{return JSON.parse(LS.get('ts_prefs')||'{}');}catch(e){return {};}})());
function savePrefs(){LS.set('ts_prefs',JSON.stringify(PREF));}
E.apply=function(){
  const r=document.documentElement;
  r.setAttribute('data-theme',PREF.theme);
  r.classList.toggle('cb',!!PREF.cb);
  r.style.setProperty('--ts',PREF.text);
  r.classList.toggle('bigtext',PREF.text>1);
  const lv=$('#srlive');if(lv)lv.style.display=PREF.sr?'block':'none';
  FX.save();
};
/* región aria-live: anuncia el último evento del registro */
E.announce=function(t){
  let lv=$('#srlive');
  if(!lv){lv=document.createElement('div');lv.id='srlive';lv.setAttribute('role','status');lv.setAttribute('aria-live','polite');
    lv.style.cssText='position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden';document.body.appendChild(lv);}
  lv.textContent=t;
};

function modal(html){
  const m=$('#modal');m.classList.remove('hidden');
  const b=m.firstElementChild;b.innerHTML=html;return b;
}
function seg(id,opts,cur){return `<div class="seg" id="${id}" role="radiogroup">${opts.map(o=>`<button role="radio" aria-checked="${String(o[0]===cur)}" data-v="${o[0]}" class="${o[0]===cur?'on':''}">${o[1]}</button>`).join('')}</div>`;}
function wireSeg(id,fn){const s=$('#'+id);s.querySelectorAll('button').forEach(b=>b.onclick=()=>{s.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-checked',x===b);});fn(b.dataset.v);});}

E.settings=function(back){
  const b=modal(`<h2>Ajustes</h2>
  <h3>Sonido</h3>${seg('pSnd',[['1','Activado'],['0','Silenciado']],FX.opts.sound?'1':'0')}
  <h3>Vibración</h3>${seg('pVib',[['1','Activada'],['0','Desactivada']],FX.opts.vib?'1':'0')}
  <h3>Velocidad de animación</h3>${seg('pAnim',[['0','Sin animación'],['0.5','Rápida'],['1','Normal'],['1.6','Lenta']],String(FX.opts.anim))}
  <h3>Tema</h3>${seg('pTheme',[['dark','Oscuro'],['light','Claro'],['hc','Alto contraste']],PREF.theme)}
  <h3>Tamaño de letra</h3>${seg('pText',[['1','Normal'],['1.15','Grande'],['1.3','Muy grande']],String(PREF.text))}
  <h3>Modo daltónico</h3>${seg('pCb',[['0','No'],['1','Sí (azul y naranja)']],PREF.cb?'1':'0')}
  <h3>Lector de pantalla</h3>${seg('pSr',[['0','No'],['1','Anunciar eventos']],PREF.sr?'1':'0')}
  <h3>Idioma</h3>${seg('pLang',[['es','Español']],'es')}<p style="color:var(--mut);font-size:12px">La interfaz, el reglamento y las preguntas frecuentes están en español. Los nombres de las cartas se mantienen en inglés como en el juego original.</p>
  <div class="row"><button class="pri" id="pX">Listo</button></div>`);
  wireSeg('pSnd',v=>{FX.opts.sound=v==='1';FX.sound('card');E.apply();});
  wireSeg('pVib',v=>{FX.opts.vib=v==='1';E.apply();});
  wireSeg('pAnim',v=>{FX.opts.anim=+v;E.apply();});
  wireSeg('pTheme',v=>{PREF.theme=v;savePrefs();E.apply();});
  wireSeg('pText',v=>{PREF.text=+v;savePrefs();E.apply();});
  wireSeg('pCb',v=>{PREF.cb=v==='1';savePrefs();E.apply();});
  wireSeg('pSr',v=>{PREF.sr=v==='1';savePrefs();E.apply();});
  wireSeg('pLang',()=>{});
  $('#pX').onclick=()=>{$('#modal').classList.add('hidden');if(back)back();};
};

/* ---------- estadísticas y logros ---------- */
const ACH=[
 ['first','Primera partida','Termina una partida.',s=>s.games>=1],
 ['win1','Primera victoria','Gana una partida contra la IA.',s=>s.wins>=1],
 ['win10','Veterano','Gana 10 partidas contra la IA.',s=>s.wins>=10],
 ['hard','Estratega','Vence a la IA difícil.',s=>s.byLevel.hard&&s.byLevel.hard.w>=1],
 ['both','Dos caras de la moneda','Gana como EEUU y como URSS.',s=>s.asSide.US.w>=1&&s.asSide.USSR.w>=1],
 ['streak3','Racha','Encadena 3 victorias.',s=>s.best>=3],
 ['peace','Paz armada','Gana sin que nadie llegue a DEFCON 2.',(s,i)=>i&&i.win&&i.minDef>=3],
 ['euro','Telón de acero','Gana por control de Europa.',(s,i)=>i&&i.win&&/Europa/.test(i.reason||'')],
 ['full','Hasta el final','Juega hasta la puntuación final del turno 10.',(s,i)=>i&&i.turn>=10&&/puntuaci/i.test(i.reason||'')],
 ['late','Cuenta atrás','Gana el escenario Late War.',(s,i)=>i&&i.win&&i.scenario==='late'],
 ['online','Cara a cara','Termina una partida online.',(s,i)=>i&&i.online]
];
function getStats(){
  let s;try{s=JSON.parse(LS.get('ts_stats')||'null');}catch(e){}
  s=s||{};
  return Object.assign({games:0,wins:0,losses:0,draws:0,streak:0,best:0,byLevel:{},asSide:{US:{g:0,w:0},USSR:{g:0,w:0}},ach:{},nuke:0,hist:[]},s);
}
E.record=function(info){ // info: {mode,level,human,winner,reason,turn,vp,scenario,minDef,online}
  const s=getStats();
  if(info.mode==='aivai')return;
  s.games++;
  const vsAI=info.mode==='ai';
  const win=info.winner&&(info.mode==='ai'||info.online)?info.winner===info.human:false;
  info.win=win;
  if(!info.winner)s.draws++;
  else if(info.mode==='ai'||info.online){
    if(win){s.wins++;s.streak++;s.best=Math.max(s.best,s.streak);}else{s.losses++;s.streak=0;}
    if(vsAI){const L=s.byLevel[info.level]=s.byLevel[info.level]||{g:0,w:0};L.g++;if(win)L.w++;}
    const S=s.asSide[info.human];if(S){S.g++;if(win)S.w++;}
  }
  if(/DEFCON/.test(info.reason||''))s.nuke++;
  s.hist.unshift({t:Date.now(),mode:info.mode,level:info.level,human:info.human,winner:info.winner,turn:info.turn,vp:info.vp,scn:info.scenario||''});
  s.hist=s.hist.slice(0,30);
  const fresh=[];
  for(const a of ACH){if(!s.ach[a[0]]&&a[3](s,info)){s.ach[a[0]]=Date.now();fresh.push(a[1]);}}
  LS.set('ts_stats',JSON.stringify(s));
  if(fresh.length)setTimeout(()=>toast('🏅 Logro: '+fresh.join(', ')),1200);
  return fresh;
};
E.stats=function(back){
  const s=getStats();
  const pct=(w,g)=>g?Math.round(100*w/g)+'%':'—';
  const lv=['easy','medium','hard'].map(k=>[k,{easy:'Fácil',medium:'Media',hard:'Difícil'}[k]]);
  const b=modal(`<h2>Estadísticas</h2>
  <p>Partidas: <b>${s.games}</b> · Victorias: <b>${s.wins}</b> · Derrotas: <b>${s.losses}</b> · Tablas: <b>${s.draws}</b></p>
  <p>Racha actual: <b>${s.streak}</b> · Mejor racha: <b>${s.best}</b> · Guerras nucleares: <b>${s.nuke}</b></p>
  <h3>Contra la IA</h3>${lv.map(([k,n])=>{const x=s.byLevel[k]||{g:0,w:0};return `<div class="opt">${n}: ${x.w}/${x.g} (${pct(x.w,x.g)})</div>`;}).join('')}
  <h3>Por bando</h3><div class="opt">EEUU: ${s.asSide.US.w}/${s.asSide.US.g} (${pct(s.asSide.US.w,s.asSide.US.g)})</div><div class="opt">URSS: ${s.asSide.USSR.w}/${s.asSide.USSR.g} (${pct(s.asSide.USSR.w,s.asSide.USSR.g)})</div>
  <h3>Logros (${Object.keys(s.ach).length}/${ACH.length})</h3>${ACH.map(a=>`<div class="opt" style="opacity:${s.ach[a[0]]?1:.5}">${s.ach[a[0]]?'🏅':'🔒'} <b>${a[1]}</b> — ${a[2]}</div>`).join('')}
  <div class="row"><button id="stX" class="pri">Cerrar</button><button id="stR">Borrar estadísticas</button></div>`);
  $('#stX').onclick=()=>{$('#modal').classList.add('hidden');if(back)back();};
  $('#stR').onclick=()=>{if(confirm('¿Borrar todas las estadísticas y logros?')){LS.set('ts_stats','');E.stats(back);}};
};

/* ---------- copia de seguridad ---------- */
const KEYS=['ts_saves','ts_ai_w','ts_stats','ts_prefs','ts_fx','ts_cfg','ts_confirm','ts_tut'];
E.backup=function(back){
  const b=modal(`<h2>Copia de seguridad</h2>
  <p>Guarda en un archivo tus partidas guardadas, lo aprendido por la IA, estadísticas y ajustes. Si borras los datos del navegador, podrás recuperarlos importando el archivo.</p>
  <div class="row col"><button class="pri" id="bkEx">⬇ Exportar copia</button><button id="bkIm">⬆ Importar copia</button><input type="file" id="bkF" accept="application/json,.json" style="display:none"><button id="bkX">Cerrar</button></div>`);
  $('#bkEx').onclick=()=>{
    const o={app:'twilight-struggle-digital',v:1,t:Date.now(),data:{}};
    for(const k of KEYS){const v=LS.get(k);if(v!==null)o.data[k]=v;}
    const blob=new Blob([JSON.stringify(o)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='twilight-struggle-copia-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);toast('Copia exportada');
  };
  $('#bkIm').onclick=()=>$('#bkF').click();
  $('#bkF').onchange=e=>{
    const f=e.target.files[0];if(!f)return;const r=new FileReader();
    r.onload=()=>{try{const o=JSON.parse(r.result);if(o.app!=='twilight-struggle-digital')throw 0;for(const k of Object.keys(o.data))if(KEYS.indexOf(k)>=0)LS.set(k,o.data[k]);toast('Copia importada. Recargando…');setTimeout(()=>location.reload(),900);}catch(x){toast('Archivo no válido');}};
    r.readAsText(f);
  };
  $('#bkX').onclick=()=>{$('#modal').classList.add('hidden');if(back)back();};
};

/* ---------- acerca de / aviso legal ---------- */
E.about=function(back){
  modal(`<h2>Acerca de</h2>
  <p><b>Twilight Struggle — versión digital personal</b><br>Adaptación no oficial para uso personal y privado, sin ánimo de lucro, hecha a partir del reglamento 2015 y del módulo VASSAL del juego.</p>
  <p style="font-size:13px;color:var(--mut)">Twilight Struggle es un juego de mesa diseñado por Ananda Gupta y Jason Matthews. © GMT Games, LLC. Todos los derechos sobre el nombre, las reglas, el mapa, las cartas y las ilustraciones pertenecen a sus titulares. Esta aplicación no está afiliada, patrocinada ni aprobada por GMT Games ni por los autores, y no debe distribuirse ni comercializarse. Si quieres apoyar el juego, compra la edición física o la versión digital oficial.</p>
  <p style="font-size:13px;color:var(--mut)">La IA aprende solo en tu dispositivo. No se envía ningún dato a servidores; las partidas online son directas entre dos dispositivos.</p>
  <div class="row"><button class="pri" id="abX">Cerrar</button></div>`);
  $('#abX').onclick=()=>{$('#modal').classList.add('hidden');if(back)back();};
};

/* ---------- emotes online ---------- */
const EMO=['👍','😄','😮','😬','🤝','🔥','🕊️','☢️'];
E.emotes=function(send){
  const b=modal(`<h2>Emote</h2><div class="seg">${EMO.map(e=>`<button data-e="${e}" style="font-size:26px;min-width:56px">${e}</button>`).join('')}</div><div class="row"><button id="emX">Cerrar</button></div>`);
  b.querySelectorAll('[data-e]').forEach(x=>x.onclick=()=>{send(x.dataset.e);$('#modal').classList.add('hidden');E.showEmote(x.dataset.e,'Tú');});
  $('#emX').onclick=()=>$('#modal').classList.add('hidden');
};
E.showEmote=function(e,who){
  const d=document.createElement('div');d.className='emote';d.textContent=e;d.setAttribute('aria-label',who+' envía '+e);
  document.body.appendChild(d);setTimeout(()=>d.remove(),2200);toast(who+': '+e);
};

/* ---------- pantalla de título ---------- */
E.logo=function(){
  return `<svg viewBox="0 0 200 200" width="120" height="120" aria-hidden="true"><defs><linearGradient id="lgA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f7fd6"/><stop offset="1" stop-color="#1c4f8c"/></linearGradient><linearGradient id="lgB" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d63b3b"/><stop offset="1" stop-color="#8c1f1f"/></linearGradient></defs>
  <circle cx="100" cy="100" r="92" fill="#0e1722" stroke="#f2c14e" stroke-width="4"/>
  <path d="M100 100 L100 12 A88 88 0 0 0 12 100 Z" fill="url(#lgA)" opacity=".9"/><path d="M100 100 L188 100 A88 88 0 0 1 100 188 Z" fill="url(#lgB)" opacity=".9"/>
  <circle cx="100" cy="100" r="34" fill="#0e1722" stroke="#f2c14e" stroke-width="3"/><path d="M100 78 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2z" fill="#f2c14e"/></svg>`;
};
E.saves=function(){try{return JSON.parse(localStorage.getItem('ts_saves')||'[]');}catch(e){return [];}};
E.savesHtml=function(){
  const a=E.saves().slice(0,3);if(!a.length)return '';
  const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  return '<div class="tsaves"><small>Partidas guardadas</small>'+a.map(x=>`<button class="pri" data-sv="${x.id}">▶ ${esc(x.name)}<br><small>${new Date(x.t).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})}</small></button>`).join('')+'</div>';
};
E.title=function(go,resume){
  let t=$('#title');if(!t){t=document.createElement('div');t.id='title';document.body.appendChild(t);}
  t.classList.remove('hidden');
  t.innerHTML=`<img class="splash" alt="Twilight Struggle" src="${(window.TS_ASSETS&&window.TS_ASSETS['assets/orig/splash.webp'])||'assets/orig/splash.webp'}"><h1>TWILIGHT STRUGGLE</h1><p class="sub">LA GUERRA FRÍA · 1945–1989</p>
  <div class="tbtns">${E.savesHtml()}<button class="pri" id="tGo">Jugar</button><button id="tSet">Ajustes</button><button id="tSt">Estadísticas</button><button id="tBk">Copia de seguridad</button><button id="tAb">Acerca de</button></div>`;
  const back=()=>E.title(go,resume);
  t.querySelectorAll('[data-sv]').forEach(b=>b.onclick=()=>{const o=E.saves().find(x=>x.id===b.dataset.sv);if(o&&resume){t.classList.add('hidden');resume(o);}});
  $('#tGo').onclick=()=>{t.classList.add('hidden');go();};
  $('#tSet').onclick=()=>E.settings(back);$('#tSt').onclick=()=>E.stats(back);$('#tBk').onclick=()=>E.backup(back);$('#tAb').onclick=()=>E.about(back);
};
E.apply();
})();
