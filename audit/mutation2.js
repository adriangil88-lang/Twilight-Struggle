/* Prueba de mutación del Oráculo 2: rompe reglas a propósito en una copia del motor y comprueba que el oráculo salta.
   Uso: node audit/mutation2.js   (≈ 1–2 min). Cada mutante = [nombre, archivo, texto original, texto roto]. */
const fs=require('fs'),path=require('path'),cp=require('child_process');
const root=path.join(__dirname,'..'),tmp='/tmp/mut2';
const M=[
['control: mayoría < estabilidad','engine.js',"if(a>=c.st&&a-b>=c.st)return 'US';","if(a>=c.st&&a-b>=c.st-1)return 'US';"],
['golpe: coste 2×estabilidad → 1×','engine.js',"const need=c.st*2;","const need=c.st*2-1;"],
['golpe: sin ops militares','engine.js',"if(!sess.free&&!sess.noMil){addMil(g,s,pts);}","/*mut*/"],
['golpe: sin degradar DEFCON en BG','engine.js',"if(c.bg&&!(s==='US'&&g.tf.nsubs)){degrade(g,1);if(g.over)return;}","/*mut*/"],
['DEFCON +1 al turno solo si <4','engine.js',"if(g.defcon<5&&!g.noDefUp){setDefcon(g,g.defcon+1);}","if(g.defcon<4&&!g.noDefUp){setDefcon(g,g.defcon+1);}"],
['ops militares: red invertida','engine.js',"const net=mr-mu;","const net=mu-mr;"],
['ops militares: requeridas DEFCON-1','engine.js',"const req=g.defcon;","const req=Math.max(0,g.defcon-1);"],
['golpe: pierde el equivocado (DEFCON 1)','engine.js',"end(g,opp(g.phasing),'Guerra nuclear:","end(g,g.phasing,'Guerra nuclear:"],
['Grain Sales cambia el jugador en fase','engine.js',"g.phasing=a.ph||a.s;","g.phasing=a.s;",'160 21 rand'],
['snapshot de titulares obsoleto','engine.js',"g.phasing=s;g.curCard=id;setupSnap(g,s);","g.phasing=s;g.curCard=id;"],
['Quagmire: la carta desaparece','engine.js',"g.effects.splice(i,1);g.removed.push(k);","g.effects.splice(i,1);"],
['Chernobyl no bloquea influencia','engine.js',"if(s==='USSR'&&g.tf.chernobyl&&c.reg===g.tf.chernobyl)return false;","/*mut*/",'300 61 rand'],
['OTAN no protege de realineamientos','engine.js',"if(s==='USSR'&&protectedByUS(g,id))return false;\n  return true;\n}\nfunction infOK","return true;\n}\nfunction infOK",'300 62 rand'],
['Reformer permite golpes en Europa','engine.js',"if(s==='USSR'&&g.fl.reformer&&c.reg==='EU')return false;","/*mut*/",'300 63 rand'],
['SALT no resta al golpe','engine.js',"if(g.tf.salt)mod-=1;","/*mut*/",'600 71 rand'],
['LADS afecta a todo el mundo','engine.js',"if(c.reg==='CA'||c.reg==='SA')mod+=(lc===s?1:-1);","mod+=(lc===s?1:-1);",'600 72 rand'],
['Iran-Contra también al realinear la URSS','engine.js',"if(o==='US'&&g.tf.irancontra)mb--;","if(o==='US'&&g.tf.irancontra)mb--;if(s==='USSR'&&g.tf.irancontra)ma--;",'600 73 rand'],
];
let miss=0;
for(const [name,file,from,to,args] of M){
  cp.execSync(`rm -rf ${tmp} && mkdir -p ${tmp} && cp -r ${root}/js ${root}/audit ${tmp}/`);
  const p=`${tmp}/js/${file}`;let s=fs.readFileSync(p,'utf8');
  if(!s.includes(from)){console.log('??  no encontrado:',name);miss++;continue;}
  fs.writeFileSync(p,s.replace(from,to));
  let out='';try{out=cp.execSync(`node ${tmp}/audit/oracle2.js ${args||'80 3 mix'} 2>&1`,{timeout:170000,maxBuffer:1<<26}).toString();}catch(e){out=(e.stdout||'')+'';}
  const m=out.match(/VIOLACIÓN ([^\n]*)/g)||[];const crash=/Error|TypeError/.test(out)&&!m.length;
  const ok=m.length>0||crash;if(!ok)miss++;
  console.log((ok?'DETECTADO  ':'¡NO SALTA! ')+name+(m.length?'  → '+m.slice(0,3).map(x=>x.replace('VIOLACIÓN ','')).join(' | '):crash?' (crash)':''));
}
console.log(miss?`${miss} mutantes sin detectar`:'Todos los mutantes detectados');
process.exit(miss?1:0);
