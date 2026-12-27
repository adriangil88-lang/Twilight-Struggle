/* Mutación del Oráculo 6 (puntuación, Formosan, ABM, Ask Not, Wargames, Chernobyl, Reformer). node audit/mutation6.js */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.join(__dirname,'..'),tmp='/tmp/mut6';
const M=[
['Final: tope ±20 a mitad del recuento','engine.js',"if(!g.noClamp)g.vp=","if(true)g.vp=",'1 1 B'],
['Tabla Asia: control 8','engine.js',"AS:[3,7,9]","AS:[3,7,8]",'400 3 A'],
['Tabla Oriente Medio: presencia 2','engine.js',"ME:[3,5,7]","ME:[2,5,7]",'400 3 A'],
['Tabla África: dominio 5','engine.js',"AF:[1,4,6]","AF:[1,5,6]",'400 3 A'],
['Tabla Sudamérica: control 7','engine.js',"SA:[2,5,6]","SA:[2,5,7]",'400 3 A'],
['Dominio sin exigir país no-BG','engine.js',"A.n>A.bg&&A.bg>=1","A.bg>=1",'400 3 A'],
['Dominio exige solo igual de BG','engine.js',"A.bg>B.bg&&A.n>A.bg","A.bg>=B.bg&&A.n>A.bg",'400 3 A'],
['Control sin exigir todos los BG','engine.js',"A.bg===out.bgTotal&&out.bgTotal>0","A.bg>=out.bgTotal-1&&out.bgTotal>0",'400 3 A'],
['Sin bono por países adyacentes','engine.js',"out[s].vp=(lvl?v+A.bg+A.adj:0);","out[s].vp=(lvl?v+A.bg:0);",'400 3 A'],
['Sin bono por BG','engine.js',"out[s].vp=(lvl?v+A.bg+A.adj:0);","out[s].vp=(lvl?v+A.adj:0);",'400 3 A'],
['Tailandia vale 1 en SEA','engine.js',"const v=id==='thailand'?2:1;if(x==='US')u+=v","const v=1;if(x==='US')u+=v",'400 3 A'],
['China Card final: +2','engine.js',"if(g.china.holder==='US')vpGain(g,'US',1,'The China Card');else if(g.china.holder==='USSR')vpGain(g,'USSR',1,'The China Card');","if(g.china.holder==='US')vpGain(g,'US',2,'The China Card');else if(g.china.holder==='USSR')vpGain(g,'USSR',1,'The China Card');",'400 3 A'],
['Formosan sin exigir control US','engine.js',"&&g.fl.formosan&&ctl(g,'taiwan')==='US');","&&g.fl.formosan);",'400 3'],
['Shuttle: país excluido sigue contando','engine.js',"if(opts.excl===id)continue;","",'400 3 A'],
['Europa: control no gana','engine.js',"out.euWin=(reg==='EU')?(out.US.lvl===3?'US':out.USSR.lvl===3?'USSR':null):null;","out.euWin=null;",'400 3 A'],
['Formosan no se cancela con China','engine.js',"if(s==='US'&&g.fl.formosan){g.fl.formosan=false;","if(false&&g.fl.formosan){g.fl.formosan=false;",'1 1 B'],
['ABM Treaty sin ops','events.js',"improve(g,1);startOps(g,sess(g,s,{pts:opsAs(g,s,4)}),null);","improve(g,1);",'1 1 B'],
['Wargames se retira con DEFCON>2','events.js',"EVCAN[100]=g=>g.defcon===2;","EVCAN[100]=g=>true;",'1 1 B'],
['Wargames: «No hacer nada» da 6 PV','events.js',"if(ans.i===2){vpGain(g,opp(d.s),6,'Wargames');return;}","if(ans.i===2||ans.i===1){vpGain(g,opp(d.s),6,'Wargames');return;}",'1 1 B'],
['Ask Not no deja descartar Puntuación','events.js',"{k:'cards',t:g.hands.US.slice(),label:'Ask Not","{k:'cards',t:g.hands.US.filter(x=>!CARDS[x].scoring),label:'Ask Not",'1 1 B'],
['Chernobyl limita también al EEUU','engine.js',"if(s==='USSR'&&g.tf.chernobyl&&c.reg===g.tf.chernobyl)return false;","if(g.tf.chernobyl&&c.reg===g.tf.chernobyl)return false;",'1 1 B'],
['Reformer: 6 fichas fijas','events.js',"n:(g.vp<0?6:4),cap:2","n:6,cap:2",'1 1 B'],
];
let miss=0;
for(const [name,file,from,to,args] of M){
  cp.execSync(`rm -rf ${tmp} && mkdir -p ${tmp} && cp -r ${root}/js ${root}/audit ${tmp}/`);
  const p=`${tmp}/js/${file}`;const s=fs.readFileSync(p,'utf8');
  if(!s.includes(from)){console.log('??  no encontrado:',name);miss++;continue;}
  fs.writeFileSync(p,s.replace(from,to));
  let out='';try{out=cp.execSync(`node ${tmp}/audit/oracle6.js ${args} 2>&1`,{timeout:250000}).toString();}catch(e){out=(e.stdout||'')+(e.stderr||'');}
  const m=(out.match(/(FALLO|VIOLACIÓN) [^\n]*/g)||[]);const ok=m.length>0||/EXCEPCI|Error/.test(out);if(!ok)miss++;
  console.log((ok?'DETECTADO  ':'¡NO SALTA! ')+name+(ok?'  → '+(m[0]||'excepción').slice(0,100):''));
}
console.log(miss?miss+' mutantes sin detectar':'Todos los mutantes detectados');
