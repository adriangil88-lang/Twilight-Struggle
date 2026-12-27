/* Mutación del Oráculo 3 (eventos): rompe efectos de cartas y comprueba que algún escenario falla. node audit/mutation3.js */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.join(__dirname,'..'),tmp='/tmp/mut3';
const M=[
['Duck and Cover: PV = 4−DEFCON','events.js',"vpGain(g,'US',5-g.defcon,'Duck and Cover')","vpGain(g,'US',4-g.defcon,'Duck and Cover')"],
['Nasser: pierde la mitad redondeada abajo','events.js',"Math.ceil(inf(g,'egypt','US')/2)","Math.floor(inf(g,'egypt','US')/2)"],
['Nuclear Test Ban: DEFCON +1','events.js',"improve(g,2);};","improve(g,1);};"],
['Willy Brandt: 2 PV','events.js',"vpGain(g,'USSR',1,'Willy Brandt')","vpGain(g,'USSR',2,'Willy Brandt')"],
['OPEC: Venezuela no cuenta','events.js',"'gulf','venezuela'])","'gulf'])"],
['Camp David: sin PV','events.js',"vpGain(g,'US',1,'Camp David');",""],
['Alliance for Progress: cuenta no-BG','events.js',"C[id].bg&&(C[id].reg==='CA'","(C[id].reg==='CA'"],
['Reagan Bombs Libya: redondeo arriba','events.js',"Math.floor(inf(g,'libya','USSR')/2)","Math.ceil(inf(g,'libya','USSR')/2)"],
['Glasnost: DEFCON −1','events.js',"improve(g,1);if(g.fl.reformer)","degrade(g,1);if(g.fl.reformer)"],
['Pershing II: sin PV','events.js',"vpGain(g,'USSR',1,'Pershing II');",""],
['Marshall Plan: 6 países','events.js',"mode:'add',n:7,distinct:true","mode:'add',n:6,distinct:true"],
['Vietnam Revolts: +3','events.js',"addInf(g,'vietnam','USSR',2)","addInf(g,'vietnam','USSR',3)"],
['Comecon: 5 países','events.js',"mode:'add',n:4,distinct:true,filter:Object.assign({notCtl:'US'},EE)","mode:'add',n:5,distinct:true,filter:Object.assign({notCtl:'US'},EE)"],
['Colonial Rear Guards: 5','events.js',"mode:'add',n:4,distinct:true,filter:{or:[{reg:['AF']}","mode:'add',n:5,distinct:true,filter:{or:[{reg:['AF']}"],
['Kitchen Debates: 3 PV','events.js',"vpGain(g,'US',2,'Kitchen Debates')","vpGain(g,'US',3,'Kitchen Debates')"],
['NATO sin requisito','events.js',"EVCAN[21]=g=>!!(g.fl.marshall||g.fl.warsaw);","EVCAN[21]=g=>true;"],
];
let miss=0;
for(const [name,file,from,to] of M){
  cp.execSync(`rm -rf ${tmp} && mkdir -p ${tmp} && cp -r ${root}/js ${root}/audit ${tmp}/`);
  const p=`${tmp}/js/${file}`;const s=fs.readFileSync(p,'utf8');
  if(!s.includes(from)){console.log('??  no encontrado:',name);miss++;continue;}
  fs.writeFileSync(p,s.replace(from,to));
  let out='';try{out=cp.execSync(`node ${tmp}/audit/${process.env.ORC||'oracle3'}.js ${process.env.ORC==='oracle4'?'60 1':''} 2>&1`,{timeout:170000}).toString();}catch(e){out=(e.stdout||'')+'';}
  const m=(out.match(/FALLO [^\n]*/g)||[]);const ok=m.length>0;if(!ok)miss++;
  console.log((ok?'DETECTADO  ':'¡NO SALTA! ')+name+(ok?'  → '+m[0].slice(6,90):''));
}
console.log(miss?`${miss} mutantes sin detectar`:'Todos los mutantes detectados');process.exit(miss?1:0);
