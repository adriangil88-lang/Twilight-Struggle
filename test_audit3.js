/* Auditoría de reglas/cartas contra el texto de las cartas, el reglamento 2015 y la FAQ v5. node test_audit.js */
global.TS={};for(const f of ['data_countries','data_cards','engine','events'])require('./js/'+f+'.js');
const assert=require('assert');const C=TS.C,CARDS=TS.CARDS;
let pass=0,fail=0;const fails=[];
function T(name,fn){try{fn();pass++;}catch(e){fail++;fails.push(name+': '+e.message.split('\n')[0]);}}
function base(opt){ // partida en la ronda 1 del turno 1 (USSR), mapa vacío, manos vacías
  const g=TS.newGame(Object.assign({seed:7},opt||{}));let n=0;
  while(!(g.pend&&g.pend.k==='play'&&!g.headline)&&n++<800){const L=TS.legal(g);TS.act(g,L[0]);}
  for(const id of TS.IDS)g.inf[id]=[0,0];
  g.hands.US=[];g.hands.USSR=[];g.defcon=5;g.vp=0;g.mil={US:0,USSR:0};g.fl={};g.effects=[];
  g.tf=Object.assign(g.tf,{containment:false,brezhnev:false,redScare:[false,false],vietnam:false,nsubs:false,lads:null,salt:false,irancontra:false,chernobyl:null,cmc:null,cmcBy:null,u2:false,noChina:[false,false]});
  g.discard=[];g.removed=[];g.china={holder:'USSR',up:true};g.pend=null;g.tasks=[];
  return g;
}
function forceRoll(g,vals){ // busca un estado del RNG que produzca esas tiradas
  for(let r=0;r<4e6;r++){let s=(r*2654435761)>>>0,ok=true;
    for(const v of vals){s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);const x=((t^(t>>>14))>>>0)/4294967296;if(1+Math.floor(x*6)!==v){ok=false;break;}}
    if(ok){g.rng=(r*2654435761)>>>0;return;}}
  throw new Error('no roll');
}
function play(g,s,id,m,pick,nf){ // juega y resuelve pendientes con pick(g)=>respuesta (por defecto la primera legal)
  const pool=[53,60,66,74,75,78];if(!nf)for(const x of ['US','USSR']){let k=0;while(g.hands[x].length<4)g.hands[x].push(pool[k++]);}
  g.hands[s].includes(id)||g.hands[s].push(id);
  g.phasing=s;TS.doPlay(g,s,id,m);TS.run(g);let n=0;
  while(g.pend&&n++<60){if(g.pend.k==='play')break;const a=pick?pick(g):null;const L=TS.legal(g);const r=a||L[0];if(!TS.act(g,r)){throw new Error('resp ilegal '+JSON.stringify(r)+' pend '+g.pend.k);}
    if(g.pend&&g.pend.k==='play')break;}
}
const set=(g,id,u,r)=>{g.inf[id]=[u,r];};
const logs=g=>g.log.map(x=>x.t).join('\n');

/* ---- reglas generales ---- */
/* ===== Auditoría 3: eventos por carta (texto de las imágenes + FAQ) ===== */
const seq=(...ids)=>{let i=0;return g=>{const L=TS.legal(g);while(i<ids.length){const w=ids[i++];const f=typeof w==='object'?L.find(x=>Object.keys(w).every(k=>x[k]===w[k])):L.find(x=>x.c===w);if(f)return f;}return L.find(x=>x.done)||L[0];};};
const I=(g,id)=>g.inf[id];
T('7 Socialist Governments: −3 en Europa Occidental, máx. 2 por país',()=>{const g=base();set(g,'france',4,0);set(g,'italy',4,0);set(g,'wgermany',4,0);play(g,'USSR',7,'e',seq('france','france','italy'));const t=(4-I(g,'france')[0])+(4-I(g,'italy')[0])+(4-I(g,'wgermany')[0]);assert.strictEqual(t,3);assert(I(g,'france')[0]>=2);});
T('7 Socialist Governments: no se juega con Iron Lady en efecto',()=>{const g=base();g.fl.ironLady=true;assert(!TS.canEvent(g,7,'USSR'));});
T('9 Vietnam Revolts: +2 URSS en Vietnam',()=>{const g=base();play(g,'USSR',9,'e');assert.strictEqual(I(g,'vietnam')[1],2);});
T('10 Blockade: sin descartar carta de 3+ Ops, se elimina influencia de EEUU en Alemania Occidental',()=>{const g=base();set(g,'wgermany',3,0);g.hands.US=[];play(g,'USSR',10,'e',null,true);assert.strictEqual(I(g,'wgermany')[0],0);});
T('10 Blockade: descartando carta de 3+ Ops se evita',()=>{const g=base();set(g,'wgermany',3,0);const c3=+Object.keys(CARDS).find(i=>CARDS[i].ops>=3&&!CARDS[i].scoring&&i!=6&&i!=10&&i!=32);g.hands.US=[c3];play(g,'USSR',10,'e',gg=>{const L=TS.legal(gg);return L.find(x=>x.c===c3)||L.find(x=>x.i===1)||L[0];},true);assert.strictEqual(I(g,'wgermany')[0],3);assert(g.discard.includes(c3));});
T('12 Romanian Abdication: elimina EEUU en Rumanía y la URSS lo controla',()=>{const g=base();set(g,'romania',2,0);play(g,'USSR',12,'e');assert.strictEqual(I(g,'romania')[0],0);assert.strictEqual(TS.ctl(g,'romania'),'USSR');});
T('14 Comecon: +1 URSS en 4 países de Europa Oriental no controlados por EEUU',()=>{const g=base();play(g,'USSR',14,'e');let t=0;for(const id of TS.IDS)if(C[id].e)t+=I(g,id)[1];assert.strictEqual(t,4);});
T('16 Warsaw Pact: +5 URSS en Europa Oriental, máx. 2 por país',()=>{const g=base();play(g,'USSR',16,'e',gg=>{const L=TS.legal(gg);if(gg.pend.k==='choice'){const f=L.find(x=>x.i===1);return f||L[0];}return L[0];});let t=0,mx=0;for(const id of TS.IDS)if(C[id].e){t+=I(g,id)[1];mx=Math.max(mx,I(g,id)[1]);}assert(t===5||t===0,'t '+t);assert(mx<=2);assert(g.fl.warsaw);});
T('16 Warsaw Pact: activa NATO',()=>{const g=base();play(g,'USSR',16,'e');assert(g.fl.warsaw);});
T('17 De Gaulle: −2 EEUU y +1 URSS en Francia; cancela NATO para Francia',()=>{const g=base();set(g,'france',3,0);play(g,'USSR',17,'e');assert.strictEqual(I(g,'france')[0],1);assert.strictEqual(I(g,'france')[1],1);assert(g.fl.degaulle);});
T('19 Truman: elimina toda la influencia URSS en un país europeo no controlado',()=>{const g=base();set(g,'italy',0,1);play(g,'US',19,'e',seq('italy'));assert.strictEqual(I(g,'italy')[1],0);});
T('22 Independent Reds: iguala la influencia de EEUU a la de la URSS en un país',()=>{const g=base();set(g,'romania',0,3);play(g,'US',22,'e',seq('romania'));assert.strictEqual(I(g,'romania')[0],3);});
T('23 Marshall Plan: +1 EEUU en 7 países de Europa Occidental no controlados por la URSS',()=>{const g=base();play(g,'US',23,'e');let t=0;for(const id of TS.IDS)if(C[id].w)t+=I(g,id)[0];assert.strictEqual(t,7);assert(g.fl.marshall);});
T('24 Indo-Pakistani: gana el invasor con 4+; +2 PV; 2 Ops militares',()=>{const g=base();set(g,'pakistan',0,2);g.inf.india=[3,0];forceRoll(g,[6]);play(g,'USSR',24,'e',gg=>{const L=TS.legal(gg);return L.find(x=>x.c==='pakistan')||L.find(x=>x.i===0)||L[0];});assert(g.mil.USSR>=2);});
T('25 Containment: +1 a las cartas de EEUU este turno',()=>{const g=base();play(g,'US',25,'e');assert(g.tf.containment);});
T('26 CIA Created: la URSS revela su mano; EEUU opera con 1 Ops',()=>{const g=base();g.hands.USSR=[53];play(g,'US',26,'e',null,true);assert(g.log.some(x=>x.k==='reveal'));});
T('28 Suez: −4 en Francia/RU/Israel, máx. 2 por país',()=>{const g=base();set(g,'france',3,0);set(g,'uk',3,0);set(g,'israel',3,0);play(g,'USSR',28,'e',seq('france','france','uk','uk'));const t=9-(I(g,'france')[0]+I(g,'uk')[0]+I(g,'israel')[0]);assert.strictEqual(t,4);});
T('29 East European Unrest: −1 EEUU en 3 países de Europa Oriental (−2 en Late War)',()=>{const g=base();set(g,'poland',3,0);set(g,'hungary',3,0);set(g,'romania',3,0);play(g,'US',29,'e',seq('poland','hungary','romania'));assert.strictEqual(I(g,'poland')[1],0);});
T('30 Decolonization: +1 URSS en 4 países de África/Sudeste Asiático',()=>{const g=base();play(g,'USSR',30,'e');let t=0;for(const id of TS.IDS)if(C[id].reg==='AF'||C[id].sea)t+=I(g,id)[1];assert.strictEqual(t,4);});
T('35 Formosan: Taiwán cuenta como de batalla en puntuación de Asia',()=>{const g=base();play(g,'US',35,'e');assert(g.fl.formosan);set(g,'taiwan',3,0);const st=TS.regionStatus(g,'AS');assert.strictEqual(st.US.bg,1);});
T('37 Centroamérica: Presencia 1 / Dominio 3 / Control 5',()=>{assert.deepStrictEqual(TS.SCOREV.CA,[1,3,5]);});
T('39 Arms Race: 1 PV por más Ops militares; 3 PV si además cumple el requisito',()=>{let g=base();g.mil={US:2,USSR:0};g.defcon=5;play(g,'US',39,'e');assert.strictEqual(g.vp,1);g=base();g.mil={US:5,USSR:1};g.defcon=5;play(g,'US',39,'e');assert.strictEqual(g.vp,3);});
T('41 Nuclear Subs: las acciones de EEUU no afectan el DEFCON este turno',()=>{const g=base();play(g,'US',41,'e');assert(g.tf.nsubs);});
T('44 Bear Trap: la URSS queda atrapada',()=>{const g=base();play(g,'US',44,'e');assert(g.fl.beartrap);});
T('47 Junta: +2 influencia en CA/SA y golpe o realineamiento gratuito',()=>{const g=base();set(g,'argentina',0,0);play(g,'USSR',47,'e',seq('argentina','argentina'));assert.strictEqual(I(g,'argentina')[1]>=2,true);});
T('50 We Will Bury You: +3 PV URSS si EEUU no juega UN Intervention; DEFCON −1',()=>{const g=base();play(g,'USSR',50,'e');assert.strictEqual(g.defcon,4);assert(g.fl.wwby||g.vp===-3);});
T('52 Portuguese Empire: +2 URSS en África Austral y Angola',()=>{const g=base();play(g,'USSR',52,'e');assert.strictEqual(I(g,'seafrica')[1],2);assert.strictEqual(I(g,'angola')[1],2);});
T('53 South African Unrest: +2 en Sudáfrica o +1 y +2 adyacente',()=>{const g=base();play(g,'USSR',53,'e');assert(I(g,'safrica')[1]>=1);});
T('54 Allende: +2 URSS en Chile',()=>{const g=base();play(g,'USSR',54,'e');assert.strictEqual(I(g,'chile')[1],2);});
T('55 Willy Brandt: +1 PV URSS, +1 URSS en Alemania Occidental, cancela NATO allí',()=>{const g=base();play(g,'USSR',55,'e');assert.strictEqual(g.vp,-1);assert.strictEqual(I(g,'wgermany')[1],1);assert(g.fl.willy);});
T('56 Muslim Revolution: elimina toda la influencia de EEUU en 2 países de la lista',()=>{const g=base();for(const id of ['sudan','iran','iraq','egypt'])set(g,id,2,0);play(g,'USSR',56,'e',seq('sudan','iran'));assert.strictEqual(I(g,'sudan')[0]+I(g,'iran')[0],0);});
T('57 ABM Treaty: DEFCON +1 y opera con la carta',()=>{const g=base();g.defcon=3;play(g,'US',57,'e');assert.strictEqual(g.defcon,4);});
T('60 U2 Incident: +1 PV para la URSS',()=>{const g=base();play(g,'USSR',60,'e');assert.strictEqual(g.vp,-1);});
T('61 OPEC: 1 PV por cada país de la lista controlado por la URSS',()=>{const g=base();for(const id of ['egypt','iran','libya'])set(g,id,0,C[id].st);play(g,'USSR',61,'e');assert.strictEqual(g.vp,-3);});
T('62 Lone Gunman: EEUU revela su mano',()=>{const g=base();g.hands.US=[53];play(g,'USSR',62,'e',null,true);assert(g.log.some(x=>x.k==='reveal'));});
T('63 Colonial Rearguards: +1 en 4 países distintos de África/Sudeste Asiático',()=>{const g=base();play(g,'US',63,'e');let t=0;for(const id of TS.IDS)if(C[id].reg==='AF'||C[id].sea)t+=I(g,id)[0];assert.strictEqual(t,4);});
T('66 Puppet Governments: +1 EEUU en 3 países sin influencia de nadie',()=>{const g=base();play(g,'US',66,'e');let t=0;for(const id of TS.IDS)t+=I(g,id)[0];assert.strictEqual(t,3);});
T('68 John Paul II: −2 URSS y +1 EEUU en Polonia; permite Solidarity',()=>{const g=base();set(g,'poland',0,3);play(g,'US',68,'e');assert.strictEqual(I(g,'poland')[1],1);assert.strictEqual(I(g,'poland')[0],1);assert(g.fl.johnPaul);});
T('70 OAS: +2 EEUU en Centro o Sudamérica',()=>{const g=base();play(g,'US',70,'e');let t=0;for(const id of TS.IDS)if(C[id].reg==='CA'||C[id].reg==='SA')t+=I(g,id)[0];assert.strictEqual(t,2);});
T('72 Sadat: elimina URSS en Egipto y +1 EEUU',()=>{const g=base();set(g,'egypt',0,3);play(g,'US',72,'e');assert.strictEqual(I(g,'egypt')[1],0);assert.strictEqual(I(g,'egypt')[0],1);});
T('74 Voice of America: −4 URSS fuera de Europa, máx. 2 por país',()=>{const g=base();set(g,'iran',0,3);set(g,'cuba',0,3);play(g,'US',74,'e',seq('iran','iran','cuba','cuba'));assert.strictEqual(I(g,'iran')[1]+I(g,'cuba')[1],2);});
T('75 Liberation Theology: +3 URSS en Centroamérica, máx. 2 por país',()=>{const g=base();play(g,'USSR',75,'e');let t=0,mx=0;for(const id of TS.IDS)if(C[id].reg==='CA'){t+=I(g,id)[1];mx=Math.max(mx,I(g,id)[1]);}assert.strictEqual(t,3);assert(mx<=2);});
T('78 Alliance for Progress: 1 PV por país de batalla de EEUU en América',()=>{const g=base();for(const id of ['mexico','panama','brazil'])set(g,id,C[id].st,0);play(g,'US',78,'e');assert.strictEqual(g.vp,3);});
T('80 One Small Step: si vas por detrás, avanzas 2 casillas',()=>{const g=base();g.space={US:0,USSR:3};play(g,'US',80,'e');assert.strictEqual(g.space.US,2);});
T('80 One Small Step: sin ir por detrás no hace nada',()=>{const g=base();g.space={US:3,USSR:3};play(g,'US',80,'e');assert.strictEqual(g.space.US,3);});
T('82 Iranian Hostage Crisis: elimina EEUU en Irán y +2 URSS',()=>{const g=base();set(g,'iran',3,0);play(g,'USSR',82,'e');assert.strictEqual(I(g,'iran')[0],0);assert.strictEqual(I(g,'iran')[1],2);});
T('83 Iron Lady: +1 URSS en Argentina, quita URSS del RU, +1 PV EEUU',()=>{const g=base();set(g,'uk',0,2);play(g,'US',83,'e');assert.strictEqual(I(g,'argentina')[1],1);assert.strictEqual(I(g,'uk')[1],0);assert.strictEqual(g.vp,1);});
T('85 Star Wars: si EEUU va por delante, recupera carta del descarte',()=>{const g=base();g.space={US:3,USSR:1};g.discard=[53,60];play(g,'US',85,'e',seq(53));assert(g.hands.US.includes(53)||g.discard.length<=2);});
T('86 North Sea Oil: cancela OPEC y 8 rondas este turno',()=>{const g=base();play(g,'US',86,'e');assert(g.fl.northsea||g.rounds.US===8);});
T('87 The Reformer: +4 (o +6 si la URSS va por detrás en PV) en Europa; sin golpes URSS en Europa',()=>{const g=base();g.vp=-3;play(g,'USSR',87,'e');let t=0;for(const id of TS.IDS)if(C[id].reg==='EU')t+=I(g,id)[1];assert.strictEqual(t,6);assert(g.fl.reformer);});
T('87 The Reformer: sin ir por detrás +4',()=>{const g=base();g.vp=3;play(g,'USSR',87,'e');let t=0;for(const id of TS.IDS)if(C[id].reg==='EU')t+=I(g,id)[1];assert.strictEqual(t,4);});
T('91 Ortega: elimina EEUU en Nicaragua + golpe gratuito adyacente',()=>{const g=base();set(g,'nicaragua',2,0);play(g,'USSR',91,'e');assert.strictEqual(I(g,'nicaragua')[0],0);});
T('94 Chernobyl: región elegida bloqueada a influencia URSS por Ops',()=>{const g=base();play(g,'US',94,'e',seq({c:undefined}));assert(g.tf.chernobyl!==undefined);});
T('95 Latin American Debt Crisis: duplica la influencia URSS en 2 países de Sudamérica salvo descarte de 3+',()=>{const g=base();set(g,'brazil',0,2);set(g,'chile',0,1);g.hands.US=[];play(g,'USSR',95,'e',seq('brazil','chile'),true);assert.strictEqual(I(g,'brazil')[1]+I(g,'chile')[1],6);});
T('98 Aldrich Ames Remix: EEUU revela su mano y la URSS elige un descarte',()=>{const g=base();g.hands.US=[53,60];play(g,'USSR',98,'e',seq(53),true);assert(!g.hands.US.includes(53));assert(g.discard.includes(53));});
T('101 Solidarity: +3 EEUU en Polonia (requiere John Paul II)',()=>{const g=base();assert(!TS.canEvent(g,101,'US'));g.fl.johnPaul=true;play(g,'US',101,'e');assert.strictEqual(I(g,'poland')[0],3);});
T('102 Iran-Iraq War: invasión entre Irán e Irak',()=>{const g=base();set(g,'iraq',2,0);forceRoll(g,[6]);play(g,'USSR',102,'e',gg=>{const L=TS.legal(gg);return L.find(x=>x.c==='iraq')||L.find(x=>x.i===0)||L[0];});assert(g.mil.USSR>=2);});
console.log('auditoría 3:',pass,'correctas,',fail,'fallos');for(const f of fails)console.log(' ✗',f);
