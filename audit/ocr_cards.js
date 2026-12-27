/* Cotejo por OCR (tesseract sobre las imágenes del .vmod) de nombre, era, ops y número de eventos vs. tablas del oráculo y del motor.
   Uso: node audit/ocr_cards.js /ruta/a/ocr_out_dir   (ficheros out_<EW|MW|LW>-Nombre.txt) */
const fs=require('fs'),path=require('path');global.TS={};
for(const f of ['data_countries','data_cards'])require(path.join(__dirname,'..','js',f+'.js'));
const D=require('./oracle2_data.js');const dir=process.argv[2]||'/tmp/ocr';
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
const byName={};for(const id in TS.CARDS)byName[norm(TS.CARDS[id].name)]=+id;
const T={};D.cards.trim().split('\n').forEach(l=>{const a=l.split(' ');T[+a[0]]={ops:+a[1],era:a[3]};});
let n=0,bad=[],unm=[];
for(const f of fs.readdirSync(dir).filter(x=>/^out_.*\.txt$/.test(x))){
  const m=f.match(/^out_(EW|MW|LW)-(.*)\.txt$/);if(!m)continue;
  const txt=fs.readFileSync(path.join(dir,f),'utf8');const nm=norm(m[2]);
  const id=byName[nm]||Object.keys(byName).find(k=>k.includes(nm)||nm.includes(k)&&k.length>5)&&byName[Object.keys(byName).find(k=>k.includes(nm)||nm.includes(k)&&k.length>5)];
  if(!id){unm.push(m[2]);continue;}n++;
  const era={EW:'E',MW:'M',LW:'L'}[m[1]];
  if(T[id].era!==era)bad.push(`${id} ${m[2]}: era imagen ${era} ≠ oráculo ${T[id].era}`);
  const first=txt.split('\n').slice(0,3).join(' ');const ops=(first.match(/\b([0-4])\b/)||[])[1];
  const bodyDigits=(txt.match(/\d+/g)||[]).filter(x=>x.length<3);
  if(ops!==undefined&&+ops!==T[id].ops&&!TS.CARDS[id].scoring)bad.push(`${id} ${m[2]}: ops OCR ${ops} ≠ ${T[id].ops} (revisar, OCR frágil) :: ${first.slice(0,50)}`);
}
console.log('cartas cotejadas:',n,'sin emparejar:',unm.length,unm.join(', '));console.log(bad.length?bad.join('\n'):'sin discrepancias');
