// Cada carta jugada como evento/ops por ambos bandos en estados de partida aleatorios.
global.TS={};for(const f of ['data_countries','data_cards','engine','events'])require('./js/'+f+'.js');
const R=+process.argv[2]||12;const bad={};const B=(k)=>{bad[k]=(bad[k]||0)+1;};
function zones(g){const z={};const add=(id,w)=>{if(id===6||!id)return;(z[id]=z[id]||[]).push(w);};
 g.deck.forEach(i=>add(i,'deck'));g.discard.forEach(i=>add(i,'disc'));g.removed.forEach(i=>add(i,'rem'));g.hands.US.forEach(i=>add(i,'hUS'));g.hands.USSR.forEach(i=>add(i,'hUSSR'));
 return z;}
for(let seed=0;seed<R;seed++){
 for(let id=1;id<=110;id++){if(!TS.CARDS[id])continue;
  for(const side of ['US','USSR']){
   let g=null;
   for(let att=0;att<6;att++){
    g=TS.newGame({seed:500+seed*7+id+att*1000,optional:true});
    let n=0,target=2+(seed*5+id+att)%30;
    while(!g.over&&n++<20000&&!(g.pend&&g.pend.k==='play'&&!g.headline&&n>target*3)){const L=TS.legal(g);if(!L.length)break;TS.act(g,L[Math.floor(TS.rnd(g)*L.length)%L.length]);}
    if(!g.over&&g.pend&&g.pend.k==='play'&&!g.headline)break;g=null;
   }
   if(!g){B('skip estado');continue;}
   const s=g.pend.s||g.phasing;
   // inyectar la carta en la mano del bando en fase (sacándola de donde esté)
   for(const arr of [g.deck,g.discard,g.removed,g.hands.US,g.hands.USSR]){const i=arr.indexOf(id);if(i>=0)arr.splice(i,1);}
   const e=g.effects.indexOf(id);if(e>=0){B('skip efecto');continue;} // ya en juego: saltar
   if(id!==6)g.hands[s].push(id);else g.china={holder:s,up:true};
   g.pend.t=TS.playOptions(g,s);
   let L=TS.legal(g);const mine=L.filter(a=>a.c===id);
   if(!mine.length){B('skip sin jugada');continue;}
   const a=mine[Math.floor(TS.rnd(g)*mine.length)%mine.length];
   try{
    if(!TS.act(g,a)){B('ilegal carta '+id);continue;}global.__n=(global.__n||0)+1;
    let k=0;while(!g.over&&k++<400&&g.pend&&!(g.pend.k==='play'||g.pend.k==='headline')){const LL=TS.legal(g);if(!LL.length){B('atasco carta '+id+' pend '+g.pend.k);break;}TS.act(g,LL[Math.floor(TS.rnd(g)*LL.length)%LL.length]);}
    if(k>=400)B('bucle carta '+id);
    const z=zones(g);for(const c in z)if(z[c].length>1)B('duplicada '+c+' '+z[c].join('/')+' tras '+id);
    for(const c in g.inf){const v=g.inf[c];if(v[0]<0||v[1]<0||!Number.isInteger(v[0])||!Number.isInteger(v[1]))B('influencia inválida tras '+id);}
    if(g.defcon<1||g.defcon>5)B('defcon '+g.defcon+' tras '+id);
    if(g.mil.US>5||g.mil.USSR>5||g.mil.US<0||g.mil.USSR<0)B('mil tras '+id);
   }catch(err){B('EXC carta '+id+': '+String(err.message).slice(0,80));}
  }}}
console.log('jugadas',global.__n);console.log(Object.keys(bad).length?JSON.stringify(bad,null,1):'fuzz de cartas sin fallos');
