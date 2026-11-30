/* Efectos: sonido (WebAudio sintetizado), dados, cartas jugadas, textos flotantes, banners */
(function(){
'use strict';
const TS=window.TS;
const FX=TS.FX={opts:{sound:true,anim:1,vib:true}};
try{const o=JSON.parse(localStorage.getItem('ts_fx')||'null');if(o)Object.assign(FX.opts,o);}catch(e){}
FX.save=function(){try{localStorage.setItem('ts_fx',JSON.stringify(FX.opts));}catch(e){}};
let ac=null;
function ctx(){if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)();}catch(e){ac=false;}}if(ac&&ac.state==='suspended')ac.resume();return ac;}
function tone(f,d,type,vol,t0,slide){
  const a=ctx();if(!a)return;const t=a.currentTime+(t0||0);
  const o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t+d);
  g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol||0.15,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+0.02);
}
function noise(d,vol,t0,hp){
  const a=ctx();if(!a)return;const n=Math.floor(a.sampleRate*d),b=a.createBuffer(1,n,a.sampleRate),ch=b.getChannelData(0);
  for(let i=0;i<n;i++)ch[i]=(Math.random()*2-1)*(1-i/n);
  const s=a.createBufferSource();s.buffer=b;const g=a.createGain();g.gain.value=vol||0.1;
  const f=a.createBiquadFilter();f.type='highpass';f.frequency.value=hp||800;
  s.connect(f);f.connect(g);g.connect(a.destination);s.start(a.currentTime+(t0||0));
}
const SND={
  click:()=>tone(520,.06,'triangle',.08),
  place:()=>{tone(180,.12,'sine',.18,0,90);noise(.04,.05,0,2000);},
  remove:()=>{tone(300,.18,'sawtooth',.07,0,80);},
  card:()=>{noise(.18,.08,0,1500);tone(700,.05,'triangle',.05,.1);},
  dice:()=>{for(let i=0;i<7;i++){noise(.03,.09,i*.07,1500);tone(900+Math.random()*500,.025,'square',.03,i*.07);}},
  alarm:()=>{for(let i=0;i<3;i++){tone(880,.14,'square',.08,i*.22);tone(660,.14,'square',.08,i*.22+.11);}},
  score:()=>{tone(523,.14,'triangle',.12);tone(659,.14,'triangle',.12,.12);tone(784,.22,'triangle',.12,.24);},
  win:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,.25,'triangle',.14,i*.16));},
  lose:()=>{[392,330,262,196].forEach((f,i)=>tone(f,.3,'sawtooth',.08,i*.2));},
  nuke:()=>{noise(1.4,.25,0,60);tone(70,1.2,'sawtooth',.2,0,25);}
};
FX.sound=function(n){if(!FX.opts.sound)return;try{SND[n]&&SND[n]();}catch(e){}};
FX.vibrate=function(p){if(!FX.opts.vib)return;if(navigator.vibrate){try{navigator.vibrate(p);}catch(e){}}else FX.tick();};
/* iOS Safari no tiene navigator.vibrate: un interruptor <input switch> da un toque háptico (iOS 17.4+) */
FX.tick=function(){
  if(!FX.opts.vib)return;
  if(navigator.vibrate){try{navigator.vibrate(12);}catch(e){}return;}
  try{let l=document.getElementById('hpt');if(!l){l=document.createElement('label');l.id='hpt';l.setAttribute('aria-hidden','true');l.style.cssText='position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none';const i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');l.appendChild(i);document.body.appendChild(l);}l.click();}catch(e){}
};
FX.unlock=function(){ctx();};
const dur=ms=>ms*FX.opts.anim;
function layer(){let l=document.getElementById('fxl');if(!l){l=document.createElement('div');l.id='fxl';document.body.appendChild(l);}return l;}
/* dados */
FX.dice=function(vals,label){
  if(!vals||!vals.length||FX.opts.anim===0)return;
  const l=layer();const box=document.createElement('div');box.className='fx-dice';
  const faces=vals.slice(0,4).map(v=>`<div class="die"><span class="dv">${v}</span></div>`).join('');
  box.innerHTML=faces+(label?`<div class="dl">${label}</div>`:'');
  l.appendChild(box);FX.sound('dice');FX.vibrate(30);
  const ds=[...box.querySelectorAll('.die')];
  let n=0;const iv=setInterval(()=>{ds.forEach(d=>d.querySelector('.dv').textContent=1+Math.floor(Math.random()*6));if(++n>7){clearInterval(iv);ds.forEach((d,i)=>{d.querySelector('.dv').textContent=vals[i];d.classList.add('set');});}},70);
  setTimeout(()=>{box.classList.add('out');setTimeout(()=>box.remove(),400);},dur(2300));
};
/* carta jugada */
FX.playedCard=function(id,html,side,imgSrc){
  if(FX.opts.anim===0)return;
  const l=layer();l.querySelectorAll('.fx-card').forEach(x=>x.remove());const b=document.createElement('div');b.className='fx-card '+(side||'');
  b.innerHTML=(imgSrc?`<img src="${imgSrc}" alt="">`:'')+`<div class="cap">${html}</div>`;
  l.appendChild(b);FX.sound('card');
  setTimeout(()=>b.classList.add('out'),dur(1900));setTimeout(()=>b.remove(),dur(2300));
};
FX.floatText=function(text,side,x,y){
  const l=layer();const b=document.createElement('div');b.className='fx-float '+(side||'');b.textContent=text;
  b.style.left=(x||window.innerWidth/2)+'px';b.style.top=(y||90)+'px';l.appendChild(b);setTimeout(()=>b.remove(),dur(1800));
};
FX.banner=function(html,cls){
  const l=layer();const b=document.createElement('div');b.className='fx-banner '+(cls||'');b.innerHTML=html;l.appendChild(b);
  setTimeout(()=>b.classList.add('out'),dur(2600));setTimeout(()=>b.remove(),dur(3000));
};
/* defs SVG: degradados y sombras de fichas/nodos */
FX.defs=function(svg){
  const NS='http://www.w3.org/2000/svg';const d=document.createElementNS(NS,'defs');
  d.innerHTML=`
  <radialGradient id="gUS" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#8fc4ff"/><stop offset=".45" stop-color="#2f7fd6"/><stop offset="1" stop-color="#12376b"/></radialGradient>
  <radialGradient id="gSU" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ff9a9a"/><stop offset=".45" stop-color="#d63b3b"/><stop offset="1" stop-color="#6e1414"/></radialGradient>
  <linearGradient id="gN" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf5"/><stop offset="1" stop-color="#e6dcc4"/></linearGradient>
  <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2bd"/><stop offset="1" stop-color="#e8c765"/></linearGradient>
  <filter id="sh" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity=".45"/></filter>
  <filter id="sh2" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity=".6"/></filter>`;
  svg.insertBefore(d,svg.firstChild);
};
})();
