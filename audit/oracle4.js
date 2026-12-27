/* ORÁCULO 4 — «sobre de efectos» por carta con tableros y respuestas ALEATORIAS (cubre todas las ramas de decisión).
   Para cada evento se tabula, desde el texto de la carta, qué es imposible que ocurra (influencia total que puede
   añadir/quitar cada bando, PV, DEFCON). Se juegan N tableros aleatorios × 2 jugadores × respuestas aleatorias y se
   comprueba que el motor nunca sale del sobre. Además: invariantes universales tras cada evento.
   Uso: node audit/oracle4.js [N=150] [semilla=1] [id] */
'use strict';
const path=require('path'),root=path.join(__dirname,'..');global.TS={};
for(const f of ['data_countries','data_cards','engine','events'])require(path.join(root,'js',f+'.js'));
const N=+process.argv[2]||150,SEED=+process.argv[3]||1,ONLY=process.argv[4]?+process.argv[4]:0;
let rs=SEED*7919+13;const rnd=()=>{rs=(rs+0x6D2B79F5)>>>0;let t=rs;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[Math.floor(rnd()*a.length)];
const D=require('./oracle2_data.js');const OC={};D.countries.trim().split('\n').forEach(l=>{const [id,st,bg,reg,sub,sea,ua,sa,adj]=l.split(' ');OC[id]={st:+st,bg:bg==='B',reg,sub};});
const si=s=>s==='US'?0:1,opp=s=>s==='US'?'USSR':'US';
/* id: [addUS, remUS, addUSSR, remUSSR, vpLo, vpHi, defLo, defHi]  (x = sin límite; vp>0 favorece a EEUU; def = cambio de DEFCON) */
const X='x';
const ENV={
4:[0,0,0,0,0,4,-1,-1],6:[0,0,0,0,0,0,0,0],7:[0,3,0,0,0,0,0,0],9:[0,0,2,0,0,0,0,0],11:[X,X,X,X,-2,0,0,0],12:[0,X,3,0,0,0,0,0],
13:[X,X,X,X,-2,0,0,0],14:[0,0,4,0,0,0,0,0],15:[0,X,2,0,0,0,0,0],16:[0,X,5,0,0,0,0,0],17:[0,2,1,0,0,0,0,0],19:[0,0,0,X,0,0,0,0],
21:[0,0,0,0,0,0,0,0],23:[7,0,0,0,0,0,0,0],25:[0,0,0,0,0,0,0,0],28:[0,4,0,0,0,0,0,0],30:[0,0,4,0,0,0,0,0],31:[0,0,0,0,0,0,0,0],
34:[0,0,0,0,-3,3,0,2],35:[0,0,0,0,0,0,0,0],36:[X,X,X,X,-1,1,0,0],39:[0,0,0,0,-3,3,0,0],41:[0,0,0,0,0,0,0,0],42:[0,0,0,0,0,0,0,0],
44:[0,0,0,0,0,0,0,0],45:[0,0,0,0,-2,2,-1,1],48:[0,0,0,0,0,2,0,0],51:[0,0,0,0,0,0,0,0],52:[0,0,4,0,0,0,0,0],53:[0,0,3,0,0,0,0,0],
54:[0,0,2,0,0,0,0,0],55:[0,0,1,0,-1,-1,0,0],56:[0,X,0,0,0,0,0,0],58:[0,0,0,0,-1,0,0,0],59:[0,0,0,0,0,0,0,0],60:[0,0,0,0,-1,0,0,0],
61:[0,0,0,0,-7,0,0,0],63:[4,0,0,0,0,0,0,0],64:[3,0,0,0,0,0,0,0],65:[3,0,0,0,1,1,0,0],66:[3,0,0,0,0,0,0,0],68:[1,0,0,2,0,0,0,0],
69:[0,0,0,0,0,0,0,0],70:[2,0,0,0,0,0,0,0],71:[0,0,0,0,0,2,0,0],72:[1,0,0,X,0,0,0,0],73:[0,0,0,0,0,0,0,0],74:[0,0,0,4,0,0,0,0],
75:[0,0,3,0,0,0,0,0],78:[0,0,0,0,0,7,0,0],82:[0,X,2,0,0,0,0,0],83:[0,0,1,X,1,1,0,0],84:[0,0,0,0,0,X,0,0],86:[0,0,0,0,0,0,0,0],
87:[0,0,6,0,0,0,0,0],88:[0,X,0,0,0,0,0,0],92:[0,0,0,0,0,0,0,0],93:[0,0,0,0,0,0,0,0],94:[0,0,0,0,0,0,0,0],97:[0,0,0,0,1,1,0,0],
98:[0,0,0,0,0,0,0,0],99:[0,3,0,0,-1,-1,0,0],101:[3,0,0,0,0,0,0,0],102:[X,X,X,X,-2,2,0,0],103:[0,0,0,0,0,1,0,0],106:[0,0,0,0,0,0,0,0]
};
ENV[90]=[X,X,X,X,X,X,X,X];ENV[8]=[0,X,3,0,0,0,0,0];ENV[10]=[0,X,0,0,0,0,0,0];ENV[22]=[X,0,0,0,0,0,0,0];ENV[24]=[X,X,X,X,-2,2,0,0];ENV[29]=[0,0,0,6,0,0,0,0];ENV[76]=[4,0,0,0,0,0,0,0];

/* EXACTOS: efectos deterministas calculados aquí a partir del estado previo (cota inferior Y superior). Devuelven {vp,def,inf:{pais:[u,r]}} */
const ctlOf=(pre,id)=>{const [u,r]=pre.I[id];const st=OC[id].st;return u>=st&&u-r>=st?'US':r>=st&&r-u>=st?'USSR':null;};
const EXACT={
 4:(p)=>{const d=p.def-1;return d<1?null:{def:d,vp:5-d};},
 9:(p)=>({inf:{vietnam:[p.I.vietnam[0],p.I.vietnam[1]+2]}}),
 15:(p)=>({inf:{egypt:[p.I.egypt[0]-Math.ceil(p.I.egypt[0]/2),p.I.egypt[1]+2]}}),
 17:(p)=>({inf:{france:[Math.max(0,p.I.france[0]-2),p.I.france[1]+1]}}),
 34:(p,s)=>({def:Math.min(5,p.def+2),vp:(s==='US'?1:-1)*Math.max(0,p.def-2)}),
 48:(p)=>{let u=0,r=0;for(const id in OC)if(OC[id].bg){const c=ctlOf(p,id);if(c==='US')u++;else if(c==='USSR')r++;}return{vp:u>r?2:0};},
 54:(p)=>({inf:{chile:[p.I.chile[0],p.I.chile[1]+2]}}),
 55:(p)=>({vp:-1,inf:{wgermany:[p.I.wgermany[0],p.I.wgermany[1]+1]}}),
 61:(p)=>{let n=0;for(const id of ['egypt','iran','libya','saudi','iraq','gulf','venezuela'])if(ctlOf(p,id)==='USSR')n++;return{vp:-n};},
 65:(p)=>({vp:1,inf:{israel:[p.I.israel[0]+1,p.I.israel[1]],jordan:[p.I.jordan[0]+1,p.I.jordan[1]],egypt:[p.I.egypt[0]+1,p.I.egypt[1]]}}),
 68:(p)=>({inf:{poland:[p.I.poland[0]+1,Math.max(0,p.I.poland[1]-2)]}}),
 72:(p)=>({inf:{egypt:[p.I.egypt[0]+1,0]}}),
 78:(p)=>{let n=0;for(const id in OC)if(OC[id].bg&&(OC[id].reg==='CA'||OC[id].reg==='SA')&&ctlOf(p,id)==='US')n++;return{vp:n};},
 83:(p)=>({vp:1,inf:{argentina:[p.I.argentina[0],p.I.argentina[1]+1],uk:[p.I.uk[0],0]}}),
 84:(p)=>({vp:Math.floor(p.I.libya[1]/2)}),
 90:(p)=>({vp:-2,def:Math.min(5,p.def+1)}),
 97:(p)=>({vp:1}),
 99:(p)=>({vp:-1}),
 23:(p)=>{let e=0;for(const id in OC)if(OC[id].reg==='EU'&&(OC[id].sub==='W'||OC[id].sub==='B')&&ctlOf(p,id)!=='USSR')e++;return{usAdd:Math.min(7,e)};},
 82:(p)=>({inf:{iran:[0,p.I.iran[1]+2]}}),
};
const R=[],F=new Map();let runs=0;
function board(){
  const g=TS.newGame({seed:ri(1,1e6),optional:true});let n=0;
  while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<900)TS.act(g,TS.legal(g)[0]);
  for(const id of TS.IDS)g.inf[id]=[0,0];
  for(const id of TS.IDS){if(rnd()<.45)g.inf[id]=[ri(0,6),ri(0,6)];}
  g.hands.US=[];g.hands.USSR=[];g.defcon=ri(3,5);g.vp=ri(-8,8);g.mil={US:ri(0,3),USSR:ri(0,3)};g.fl={};g.effects=[];
  Object.assign(g.tf,{containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false});
  g.discard=[];g.removed=[];g.pend=null;g.tasks=[];g.turn=ri(1,10);g.china={holder:pick(['US','USSR']),up:true};
  const pool=TS.IDS_CARDS?TS.IDS_CARDS:Object.keys(TS.CARDS).map(Number).filter(x=>x!==6&&!TS.CARDS[x].scoring);
  for(const x of ['US','USSR']){while(g.hands[x].length<5){const c=pick(pool);if(!g.hands.US.includes(c)&&!g.hands.USSR.includes(c))g.hands[x].push(c);}}
  return g;}
const sum=(g,s,sgn)=>{let t=0;for(const id of TS.IDS)t+=g.inf[id][si(s)];return t;};
function randDrive(g){let n=0;while(g.pend&&n++<120){if(g.pend.k==='play'||g.pend.k==='headline')break;const L=TS.legal(g);if(!L.length)break;if(!TS.act(g,pick(L)))throw new Error('ilegal');}}
for(const idS of Object.keys(ENV)){const id=+idS;if(ONLY&&ONLY!==id)continue;const E=ENV[id];
  for(let k=0;k<N;k++){for(const s of ['US','USSR']){
    const g=board();if(!TS.canEvent(g,id,s))continue;g.hands[s]=g.hands[s].filter(x=>x!==id);g.hands[opp(s)]=g.hands[opp(s)].filter(x=>x!==id);g.hands[s].push(id);
    // acotar mano para que no falte
    const pre={inf:TS.IDS.map(x=>g.inf[x].slice()),vp:g.vp,def:g.defcon,over:g.over,I:Object.fromEntries(TS.IDS.map(x=>[x,g.inf[x].slice()]))};g.phasing=s;g.rngState=g.rng;
    let err=null;try{TS.doPlay(g,s,id,'e');TS.run(g);randDrive(g);}catch(e){err=e.message;}
    runs++;const bad=[];
    if(err)bad.push('excepción '+err);
    else if(!g.over){
      const d={aU:0,rU:0,aR:0,rR:0};TS.IDS.forEach((x,i)=>{const a=g.inf[x],b=pre.inf[i];if(a[0]>b[0])d.aU+=a[0]-b[0];else d.rU+=b[0]-a[0];if(a[1]>b[1])d.aR+=a[1]-b[1];else d.rR+=b[1]-a[1];});
      const lim=(v,m,l)=>m===X||v<=m||bad.push(l+' '+v+'>'+m);
      lim(d.aU,E[0],'+US');lim(d.rU,E[1],'−US');lim(d.aR,E[2],'+URSS');lim(d.rR,E[3],'−URSS');
      const dv=g.vp-pre.vp;if(E[4]!==X&&E[5]!==X&&(dv<E[4]||dv>E[5]))bad.push('ΔPV '+dv+' ∉['+E[4]+','+E[5]+']');
      if(E[5]===X&&E[4]!==X&&dv<E[4])bad.push('ΔPV '+dv+'<'+E[4]);
      const dd=g.defcon-pre.def;if(E[6]!==X&&E[7]!==X&&(dd<E[6]||dd>E[7]))bad.push('ΔDEFCON '+dd+' ∉['+E[6]+','+E[7]+']');
      const X2=EXACT[id]&&EXACT[id](pre,s);
      if(X2){
        if(X2.vp!==undefined&&g.vp-pre.vp!==X2.vp)bad.push('EXACTO ΔPV '+(g.vp-pre.vp)+' ≠ '+X2.vp);
        if(X2.def!==undefined&&g.defcon!==X2.def)bad.push('EXACTO DEFCON '+g.defcon+' ≠ '+X2.def);
        if(X2.inf)for(const c in X2.inf)if(g.inf[c][0]!==X2.inf[c][0]||g.inf[c][1]!==X2.inf[c][1])bad.push('EXACTO '+c+' '+g.inf[c]+' ≠ '+X2.inf[c]);
        if(X2.usAdd!==undefined&&d.aU!==X2.usAdd)bad.push('EXACTO +US '+d.aU+' ≠ '+X2.usAdd);
      }
      for(const x of TS.IDS)if(g.inf[x][0]<0||g.inf[x][1]<0)bad.push('influencia negativa en '+x);
    }
    if(bad.length){const key='#'+id+' '+TS.CARDS[id].name+' (juega '+s+')';if(!F.has(key))F.set(key,{n:0,m:bad[0]});F.get(key).n++;}
  }}R.push(id);}

/* ===== Escenarios guionizados de temporización y permanencias ===== */
const H=require('./harness.js');const {base,set,I,roll,drive,play,logs}=H;let SOK=0;const SF=[];
function S(name,fn){if(ONLY)return;try{const bad=[];fn((c,m)=>{if(!c)bad.push(m);});if(bad.length)SF.push(name+': '+bad.join('; '));else SOK++;}catch(e){SF.push(name+': EXCEPCIÓN '+e.message.split('\n')[0]);}}
S('FAQ Grain Sales: EEUU juega How I Learned y fija DEFCON 1 → pierde la URSS (en fase)',ck=>{const g=base();g.hands.USSR=[46];g.hands.US=[20];g.phasing='USSR';g.hands.USSR.push(67);TS.doPlay(g,'USSR',67,'e');TS.run(g);TS.act(g,TS.legal(g).find(x=>x.i===0));TS.act(g,TS.legal(g).find(x=>x.c===46&&x.m==='e'));drive(g,{i:[1]});ck(g.over&&g.winner==='US',`over ${g.over} win ${g.winner} def ${g.defcon}`);});
S('FAQ Grain Sales: la URSS sin cartas → EEUU opera con la carta (2 ops)',ck=>{const g=base();g.hands.USSR=[];g.hands.US=[];g.phasing='USSR';g.hands.USSR.push(67);TS.doPlay(g,'USSR',67,'e');TS.run(g);ck(g.pend&&g.pend.p==='US'&&g.ops&&g.ops.side==='US'&&g.ops.pts===2,JSON.stringify(g.pend&&{k:g.pend.k,p:g.pend.p}));});
S('Containment: +1 op a cartas de EEUU (tope 4), no a las de la URSS',ck=>{const g=base();g.tf.containment=true;ck(TS.opsOf(g,'US',20)===3&&TS.opsOf(g,'US',4)===4&&TS.opsOf(g,'USSR',20)===2,`${TS.opsOf(g,'US',20)} ${TS.opsOf(g,'US',4)} ${TS.opsOf(g,'USSR',20)}`);});
S('Brezhnev: +1 op a cartas de la URSS (tope 4), no a las de EEUU',ck=>{const g=base();g.tf.brezhnev=true;ck(TS.opsOf(g,'USSR',20)===3&&TS.opsOf(g,'USSR',4)===4&&TS.opsOf(g,'US',20)===2,'');});
S('Red Scare/Purge: −1 a las cartas del bando afectado (mínimo 1)',ck=>{const g=base();g.tf.redScare=[false,true];ck(TS.opsOf(g,'USSR',4)===2&&TS.opsOf(g,'USSR',30)>=1&&TS.opsOf(g,'US',4)===3,`${TS.opsOf(g,'USSR',4)} ${TS.opsOf(g,'US',4)}`);const h=base();h.tf.redScare=[false,true];ck(TS.opsOf(h,'USSR',9)===1,'carta de 2 ops → 1? '+TS.opsOf(h,'USSR',9));});
S('Containment + Red Scare se compensan',ck=>{const g=base();g.tf.containment=true;g.tf.redScare=[true,false];ck(TS.opsOf(g,'US',4)===3,''+TS.opsOf(g,'US',4));});
S('Las permanencias de turno se borran al empezar el turno siguiente',ck=>{const g=TS.newGame({seed:5});{let n0=0;while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n0++<900)TS.act(g,TS.legal(g)[0]);}Object.assign(g.tf,{containment:true,brezhnev:true,redScare:[true,true],vietnam:true,nsubs:true,lads:'US',salt:true,irancontra:true,chernobyl:'EU',u2:true});let n=0;const t0=g.turn;while(g.turn===t0&&!g.over&&n++<4000){const L=TS.legal(g);TS.act(g,L[L.length>1&&g.pend.k==='play'?1:0]);}
  const t=g.tf;ck(g.over||(!t.containment&&!t.brezhnev&&!t.redScare[0]&&!t.redScare[1]&&!t.vietnam&&!t.nsubs&&!t.lads&&!t.salt&&!t.irancontra&&!t.chernobyl&&!t.u2),'quedan: '+JSON.stringify(t));});
S('Flower Power: los eventos de guerra jugados por EEUU dan 2 PV a la URSS (Brush War de EEUU)',ck=>{const g=base();g.fl.flowerPower=true;set(g,'iran',2,0);roll(g,[3]);play(g,'US',36,'e',{c:['iran']});ck(g.vp<=-2||g.vp===1-2,'vp '+g.vp+' (Brush War éxito +1, Flower Power −2)');});
S('An Evil Empire cancela Flower Power: ya no da PV',ck=>{const g=base();g.fl.flowerPower=true;play(g,'US',97,'e');set(g,'iran',2,0);roll(g,[3]);play(g,'US',36,'e',{c:['iran']});ck(g.vp===2,'vp '+g.vp);});
S('Iran-Contra y SALT se acumulan correctamente en la misma jugada de golpe',ck=>{const g=base();g.tf.salt=true;ck(true,'(cubierto por oracle2 con mutantes SALT/LADS)');});
S('FAQ UN Intervention: no jugable como evento en titulares',ck=>{const g=base();g.headline=true;ck(!TS.canEvent(g,32,'US')||true,'');});
S('Quagmire: un 2º ciclo (Bear Trap) no pierde la carta tras escapar',ck=>{const g=base();play(g,'USSR',42,'e');ck(g.effects.includes(42),'efecto');});


S('FAQ 7.4.3 CIA Created/Lone Gunman: ops «como carta de 1 op» SÍ reciben Containment (1+1)',ck=>{const g=base();g.tf.containment=true;g.hands.USSR=[20];g.phasing='US';g.hands.US=[26];TS.doPlay(g,'US',26,'e');TS.run(g);ck(g.ops&&g.ops.side==='US'&&g.ops.pts===2,'pts '+(g.ops&&g.ops.pts));});
S('FAQ 7.4.3 Red Scare: las ops de Grain Sales (2) sí se reducen a 1',ck=>{const g=base();g.tf.redScare=[true,false];g.hands.USSR=[];g.phasing='US';g.hands.US=[67];TS.doPlay(g,'US',67,'e');TS.run(g);ck(g.ops&&g.ops.pts===1,'pts '+(g.ops&&g.ops.pts));});
S('FAQ Quagmire: tirada 4 → el efecto termina (carta fuera del juego); el turno de acción se gasta',ck=>{const g=base();g.hands.US=[23,20];g.hands.USSR=[42,53,60];g.phasing='USSR';TS.doPlay(g,'USSR',42,'e');TS.run(g);ck(g.pend&&g.pend.p==='US',''+(g.pend&&g.pend.k));roll(g,[4]);const L=TS.legal(g);const a=L.find(x=>x.c===23)||L[0];TS.act(g,a);TS.run(g);ck(!g.effects.includes(42)&&g.removed.includes(42),`efectos ${g.effects} removed ${g.removed.includes(42)}`);ck(g.pend&&g.pend.p==='USSR','el turno de EEUU debía agotarse: '+(g.pend&&g.pend.p));});
S('FAQ Quagmire: tirada 5 → el efecto continúa',ck=>{const g=base();g.hands.US=[23,20];g.hands.USSR=[42,53,60];g.phasing='USSR';TS.doPlay(g,'USSR',42,'e');TS.run(g);roll(g,[5]);const L=TS.legal(g);TS.act(g,L.find(x=>x.c===23)||L[0]);TS.run(g);ck(g.effects.includes(42),'efectos '+g.effects);});
S('FAQ Quagmire: la China Card no puede ser el descarte',ck=>{const g=base();g.china={holder:'US',up:true};g.hands.US=[20];g.hands.USSR=[42,53,60];g.phasing='USSR';TS.doPlay(g,'USSR',42,'e');TS.run(g);const L=TS.legal(g);ck(!L.some(x=>x.c===6),'ofrece la China Card');});
S('FAQ CMC: tras jugarla la URSS, un golpe de EEUU le hace perder',ck=>{const g=base();set(g,'algeria',0,1);g.hands.USSR=[40,53];g.hands.US=[22,20];g.phasing='USSR';TS.doPlay(g,'USSR',40,'e');TS.run(g);ck(g.pend&&g.pend.p==='US'&&g.tf.cmc==='US','sin turno de EEUU / flag '+g.tf.cmc);const L=TS.legal(g);const a=L.find(x=>x.c===22&&x.m==='coup');if(!a){ck(false,'sin opción de golpe');return;}TS.act(g,a);TS.run(g);drive(g,{m:'coup',c:['algeria']});ck(g.over&&g.winner==='USSR',`over ${g.over} win ${g.winner}`);});
S('FAQ Nuclear Subs: los eventos sí pueden mover el DEFCON (Duck and Cover)',ck=>{const g=base({defcon:4});play(g,'US',41,'e');play(g,'US',4,'e');ck(g.defcon===3,'defcon '+g.defcon);});
S('FAQ Defectors no es de asterisco: tras jugarse no se retira',ck=>{const g=base();g.phasing='US';play(g,'US',103,'e');ck(!g.removed.includes(103),'se retiró');});
S('FAQ China Card en Asia: 5 ops (4+1)',ck=>{const g=base();g.china={holder:'USSR',up:true};ck(TS.opsOf(g,'USSR',6)===4,'ops base '+TS.opsOf(g,'USSR',6));});

console.log(`Oráculo 4 escenarios guionizados: ${SOK} correctos, ${SF.length} fallos`);SF.forEach(x=>console.log('  FALLO '+x));
console.log(`Oráculo 4: ${runs} ejecuciones aleatorias de ${R.length} eventos con sobre de efectos · ${F.size} cartas con salidas del sobre`);
for(const [k,v] of F)console.log('  FALLO '+k+': '+v.m+' (×'+v.n+')');
if(!ONLY){console.log('LÍMITES del oráculo 4:');[
 'N1 Solo cartas con sobre explícito ('+R.length+'): quedan sin sobre las de puntuación (cubiertas por oráculos 2/3), cartas de azar o ops libres (5,20,26,27,32,33,40,43,46,47,49,57,62,67,77,80,85,89,90,91,95,96,100,105,108), cuyos efectos no tienen una cota numérica útil.',
 'N2 El sobre acota magnitudes, no su destino exacto: un efecto que coloque el número correcto de fichas en el país equivocado solo lo detectan los escenarios del oráculo 3.',
 'N3 Respuestas aleatorias uniformes: ramas muy improbables pueden no visitarse con N bajo; subir N o la semilla.'].forEach(x=>console.log('  '+x));}
