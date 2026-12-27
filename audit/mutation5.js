/* Mutación del Oráculo 5 (mazo, determinismo, titulares, Grain Sales, Quagmire). node audit/mutation5.js */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.join(__dirname,'..'),tmp='/tmp/mut5';
const M=[ // [nombre, archivo, desde, hacia, args oráculo 5]
['El robo toma del fondo del mazo','engine.js',"g.hands[s].push(g.deck.pop());got++;","g.hands[s].push(g.deck.shift());got++;",'30 5 A'],
['El barajado de descarte incluye cartas eliminadas','engine.js',"g.deck=shuffle(g,g.discard.splice(0));log(g,'Se baraja el descarte","g.deck=shuffle(g,g.discard.splice(0).concat(g.removed.slice(0,1)));log(g,'Se baraja el descarte",'40 5 A'],
['Guerra Media se añade en el turno 3','engine.js',"if(g.turn===4){for(const id","if(g.turn===3){for(const id",'30 5 A'],
['Guerra Tardía se añade en el turno 7','engine.js',"if(g.turn===8){for(const id","if(g.turn===7){for(const id",'40 5 A'],
['El barajado usa Math.random (no determinista)','engine.js',"const j=Math.floor(rnd(g)*(i+1));","const j=Math.floor(Math.random()*(i+1));",'10 5 A'],
['La China Card entra en el descarte barajable','engine.js',"function discardCard(g,id){if(id===6)return;","function discardCard(g,id){",'30 5 A'],
['Grain Sales en titulares: sólo cartas propias (revertido)','engine.js',"if(isChina)return [];\n    const hm=id===32?[]:['e'];","return out.filter(m=>m==='e');const hm=[];",'1 1 B'],
['Defectors vía Grain Sales no cancela','events.js',"g.hlCancelUSSR=true;log(g,'Defectors (Grain Sales)","g.hlCancelUSSR=false;log(g,'Defectors (Grain Sales)",'1 1 B'],
['Junta cuenta como ops militares','events.js',"modes:['coup','real'],free:true,regions:['CA','SA'],optional:true,lockRegion:true","modes:['coup','real'],free:false,regions:['CA','SA'],optional:true,lockRegion:true",'1 1 B'],
['Quagmire: se libra con tirada ≤5','engine.js',"if(d6<5){g.fl[s==='US'?'quagmire':'beartrap']=false;","if(d6<6){g.fl[s==='US'?'quagmire':'beartrap']=false;",'1 1 B'],
['Olympic: boicot sin DEFCON −1','events.js',"degrade(g,1);if(g.over)return;\n    startOps(g,sess(g,s,{pts:opsAs(g,s,4)})","if(g.over)return;\n    startOps(g,sess(g,s,{pts:opsAs(g,s,4)})",'1 1 B'],
['Our Man in Tehran: el resto no se baraja','events.js',"for(const id of keep)g.deck.push(id);H.shuffle(g,g.deck);","for(const id of keep)g.deck.push(id);",'1 1 B'],
['Grain Sales en titulares: sin Carrera Espacial','engine.js',"if(c.ops>0&&!c.scoring&&spaceCan(g,s,id))hm.push('space');","if(false)hm.push('space');",'1 1 B'],
['Grain Sales: carta no jugable se pierde (descarta en vez de devolver)','events.js',"const playable=TS.playOptions(g,'US',x).length>0;","const playable=true;",'1 1 B'],
['Aldrich Ames: descarta sin elegir la URSS','events.js',"pickCard(g,'USSR',g.hands.US.slice(),'k98'","pickCard(g,'US',g.hands.US.slice(),'k98'",'1 1 B'],
['Summit: sin bono por región','events.js',"if(st[s].lvl>=2)ma++;","",'1 1 B'],
['Star Wars: ofrece cartas de puntuación','events.js',"const l=g.discard.filter(id=>!CARDS[id].scoring&&","const l=g.discard.filter(id=>true&&",'1 1 B'],
];
let miss=0;
for(const [name,file,from,to,args] of M){
  cp.execSync(`rm -rf ${tmp} && mkdir -p ${tmp} && cp -r ${root}/js ${root}/audit ${tmp}/`);
  const p=`${tmp}/js/${file}`;const s=fs.readFileSync(p,'utf8');
  if(!s.includes(from)){console.log('??  no encontrado:',name);miss++;continue;}
  fs.writeFileSync(p,s.replace(from,to));
  let out='';try{out=cp.execSync(`node ${tmp}/audit/oracle5.js ${args} 2>&1`,{timeout:250000}).toString();}catch(e){out=(e.stdout||'')+(e.stderr||'');}
  const m=(out.match(/(FALLO|VIOLACIÓN) [^\n]*/g)||[]);const ok=m.length>0||/EXCEPCI|Error/.test(out);if(!ok)miss++;
  console.log((ok?'DETECTADO  ':'¡NO SALTA! ')+name+(ok?'  → '+(m[0]||'excepción').slice(0,100):''));
}
console.log(miss?miss+' mutantes sin detectar':'Todos los mutantes detectados');
