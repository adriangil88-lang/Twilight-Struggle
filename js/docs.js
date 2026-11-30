/* Visor de PDFs del proyecto: desplegable + buscador con resaltado. Páginas = imágenes del PDF; texto buscable extraído del PDF. */
(function(){
const A=p=>(window.TS_ASSETS&&window.TS_ASSETS[p])||p;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\p{L}\p{N}]+/gu,'');
let st={d:0,q:'',hits:[],cur:-1,zoom:1};
function build(){let el=document.getElementById('docv');if(el)return el;
  el=document.createElement('div');el.id='docv';el.className='hidden';
  el.innerHTML=`<div class="dv-bar"><button id="dvX" aria-label="Cerrar">✕</button><select id="dvSel" aria-label="Documento"></select>
  <div class="dv-s"><input id="dvQ" type="search" placeholder="Buscar palabra o frase…" enterkeyhint="search" autocomplete="off"><button id="dvP" aria-label="Anterior">▲</button><button id="dvN" aria-label="Siguiente">▼</button><span id="dvC"></span></div>
  <div class="dv-t"><button id="dvZm">−</button><span id="dvZ">100%</span><button id="dvZp">+</button><label>Pág. <input id="dvG" type="number" min="1" inputmode="numeric"></label><a id="dvO" target="_blank" rel="noopener">PDF original</a></div></div>
  <div id="dvBody"></div>`;
  document.body.appendChild(el);return el;}
function matches(doc,toks){const res=[];if(!toks.length)return res;
  doc.p.forEach((pg,pi)=>{const w=pg.w,n=w.map(x=>norm(x[0]));
    for(let i=0;i<w.length;i++){
      if(toks.length===1){if(n[i].includes(toks[0]))res.push({p:pi,i,l:1});continue;}
      let ok=true,j=i;for(let t=0;t<toks.length&&ok;t++){while(j<w.length&&!n[j])j++;if(j>=w.length||!(t===0?n[j].endsWith(toks[t])||n[j]===toks[t]:(t===toks.length-1?n[j].startsWith(toks[t]):n[j]===toks[t])))ok=false;else j++;}
      if(ok)res.push({p:pi,i,l:j-i});}});
  return res;}
function toks(q){return q.split(/\s+/).map(norm).filter(Boolean);}
function renderDoc(){
  const doc=TS.DOCS[st.d],body=document.getElementById('dvBody');
  body.innerHTML='';const wrap=document.createElement('div');wrap.id='dvW';wrap.style.width=(st.zoom*100)+'%';
  doc.p.forEach((pg,i)=>{const d=document.createElement('div');d.className='dpg';d.dataset.p=i;d.style.aspectRatio='1/'+pg.r;
    const im=document.createElement('img');im.loading='lazy';im.alt='Página '+(i+1);im.src=A('assets/docs/'+doc.id+'-'+(i+1)+'.webp');d.appendChild(im);
    const n=document.createElement('i');n.className='pn';n.textContent=(i+1)+'/'+doc.n;d.appendChild(n);wrap.appendChild(d);});
  body.appendChild(wrap);document.getElementById('dvZ').textContent=Math.round(st.zoom*100)+'%';
  document.getElementById('dvG').max=doc.n;
  const o=document.getElementById('dvO');const pdf='assets/docs/'+doc.id+'.pdf';
  if(window.TS_ASSETS){o.style.display='none';}else{o.style.display='';o.href=pdf;}
  search(true);
}
function search(keep){
  const q=document.getElementById('dvQ').value.trim();st.q=q;const t=toks(q);
  const doc=TS.DOCS[st.d];
  // contadores por documento
  const sel=document.getElementById('dvSel');
  [...sel.options].forEach((o,i)=>{const dd=TS.DOCS[i];const c=t.length?matches(dd,t).length:0;o.textContent=dd.t+(t.length?` (${c})`:'');});
  st.hits=t.length?matches(doc,t):[];
  document.querySelectorAll('#dvW .hl').forEach(e=>e.remove());
  st.hits.forEach((h,k)=>{const pg=doc.p[h.p],host=document.querySelector(`#dvW .dpg[data-p="${h.p}"]`);if(!host)return;
    let j=h.i,left=h.l;while(left>0&&j<pg.w.length){const w=pg.w[j];j++;if(!norm(w[0]))continue;left--;
      const b=document.createElement('b');b.className='hl';b.dataset.k=k;b.style.cssText=`left:${w[1]/10}%;top:${w[2]/10}%;width:${w[3]/10}%;height:${w[4]/10}%`;host.appendChild(b);}});
  st.cur=st.hits.length?0:-1;
  const c=document.getElementById('dvC');
  if(!t.length)c.textContent='';
  else if(!st.hits.length){const other=TS.DOCS.map((d,i)=>[i,matches(d,t).length]).filter(x=>x[1]&&x[0]!==st.d);c.textContent='0 aquí'+(other.length?' · hay en otro documento':'');}
  else go(0,!keep||true);
}
function go(k,scroll){
  if(!st.hits.length)return;st.cur=(k+st.hits.length)%st.hits.length;
  document.querySelectorAll('#dvW .hl.cur').forEach(e=>e.classList.remove('cur'));
  const els=document.querySelectorAll(`#dvW .hl[data-k="${st.cur}"]`);els.forEach(e=>e.classList.add('cur'));
  document.getElementById('dvC').textContent=(st.cur+1)+' / '+st.hits.length;
  if(scroll&&els[0]){els[0].scrollIntoView({block:'center',inline:'nearest',behavior:'smooth'});}
}
function open(o){o=o||{};const el=build();
  const sel=document.getElementById('dvSel');
  if(!sel.options.length)sel.innerHTML=TS.DOCS.map((d,i)=>`<option value="${i}">${esc(d.t)}</option>`).join('');
  if(typeof o.doc==='number')st.d=o.doc;else if(typeof o.doc==='string'){const i=TS.DOCS.findIndex(d=>d.id===o.doc);if(i>=0)st.d=i;}
  sel.value=st.d;
  const q=document.getElementById('dvQ');if(o.q!=null)q.value=o.q;
  el.classList.remove('hidden');document.documentElement.classList.add('dv-open');
  if(!el._w){el._w=1;
    document.getElementById('dvX').onclick=close;
    sel.onchange=()=>{st.d=+sel.value;renderDoc();document.getElementById('dvBody').scrollTop=0;};
    let tm;q.oninput=()=>{clearTimeout(tm);tm=setTimeout(()=>search(false),250);};
    q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(tm);if(st.q!==q.value.trim())search(false);else go(st.cur+(e.shiftKey?-1:1),true);}};
    document.getElementById('dvN').onclick=()=>go(st.cur+1,true);
    document.getElementById('dvP').onclick=()=>go(st.cur-1,true);
    const z=d=>{st.zoom=Math.max(.6,Math.min(3,Math.round((st.zoom+d)*100)/100));const cur=document.getElementById('dvBody');const r=cur.scrollTop/(cur.scrollHeight||1);document.getElementById('dvW').style.width=(st.zoom*100)+'%';document.getElementById('dvZ').textContent=Math.round(st.zoom*100)+'%';cur.scrollTop=r*cur.scrollHeight;};
    document.getElementById('dvZm').onclick=()=>z(-.2);document.getElementById('dvZp').onclick=()=>z(.2);
    document.getElementById('dvG').onchange=e=>{const n=Math.max(1,Math.min(TS.DOCS[st.d].n,+e.target.value||1));const pgEl=document.querySelector(`#dvW .dpg[data-p="${n-1}"]`);if(pgEl)pgEl.scrollIntoView({block:'start'});};
    document.addEventListener('keydown',e=>{if(!el.classList.contains('hidden')&&e.key==='Escape'){e.stopPropagation();close();}},true);
  }
  renderDoc();
  if(o.page){const pe=document.querySelector(`#dvW .dpg[data-p="${o.page-1}"]`);if(pe)pe.scrollIntoView({block:'start'});}
}
function close(){const el=document.getElementById('docv');if(el)el.classList.add('hidden');document.documentElement.classList.remove('dv-open');}
TS.showDocs=open;TS.closeDocs=close;
})();
