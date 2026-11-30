#!/usr/bin/env python3
# Convierte los gráficos originales del módulo (Map.gif, F-*.gif, marcadores…) a assets/orig/*.webp
import json,os,sys
from PIL import Image
SRC=sys.argv[1] if len(sys.argv)>1 else '/home/claude/ts_src/images'
FM=json.load(open(sys.argv[2] if len(sys.argv)>2 else '/tmp/claude-0/-home-claude/f8d2e188-d341-5ceb-abb9-183353eae2cb/scratchpad/fmap.json'))
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'assets','orig')
os.makedirs(OUT,exist_ok=True)
files=[]
def save(im,name,q=92,lossless=False):
    p=os.path.join(OUT,name+'.webp')
    im.convert('RGBA').save(p,'WEBP',quality=q,lossless=lossless,method=6)
    files.append('assets/orig/'+name+'.webp')
def sv(src,name):save(Image.open(os.path.join(SRC,src)),name,lossless=True)
# tablero: sólo la zona del mapa (sin la zona verde de cartas ni la tira lateral)
m=Image.open(os.path.join(SRC,'Map.gif')).convert('RGB').crop((0,0,3268,2110))
m.save(os.path.join(OUT,'board.webp'),'WEBP',quality=80,method=6);files.append('assets/orig/board.webp')
# cajas de país
for cid,f in FM.items():sv(f,'c-'+cid)
sv('F-Taiwan2.gif','tw-bg')
# fichas de influencia y control
for n in range(1,16):
    sv('USA-%d.gif'%n if n<10 else 'USA %d.gif'%n,'u%d'%n)
    sv('USSR-%d.gif'%n if n<10 else 'USSR %d.gif'%n,'s%d'%n)
sv('Control-b.png','cb');sv('Control-r.png','cr')
# pistas impresas
for n in range(1,6):sv('defcon%d.gif'%n,'defcon%d'%n)
sv('vsu-0.gif','vp0');sv('vuv.gif','vpUS');sv('vsv.gif','vpSU')
for n in range(1,20):sv('vu-%d.gif'%n,'vu%d'%n);sv('vs-%d.gif'%n,'vs%d'%n)
for n in range(1,11):sv('t%d.gif'%n,'t%d'%n)
for r in range(1,9):
    for k in (1,2):sv('r%d-%d.gif'%(r,k),'r%d-%d'%(r,k))
for n in range(1,7):sv('Ops-US%d.gif'%n,'opsU%d'%n);sv('Ops-Sov%d.gif'%n,'opsS%d'%n)
for n in range(0,9):sv('sr-s%d.gif'%n,'srS%d'%n);sv('sr-u%d.gif'%n,'srU%d'%n)
sv('zone2.gif','zone2');sv('nato formed1.gif','natoF');sv('nato cancelled.gif','natoC');sv('jpact2.gif','jp')
sv('Actions-c.gif','act-c');sv('Actions-r.gif','act-r');sv('Actions-b.gif','act-b');sv('Actions-cmc.gif','act-m')
sv('Card Back.gif','cardback');sv('splash.png','splash');sv('American hand icon.png','handUS');sv('Soviet hand icon.png','handSU')
sv('vp.gif','vpcube');sv('nasa.gif','nasa');sv('sov nasa.gif','sovnasa')
# sprites de ficha (sólo el cuadrado) para la cabecera
def crop_marker(src,name,left):
    im=Image.open(os.path.join(SRC,src)).convert('RGBA');a=im.getchannel('A').point(lambda v:255 if v>40 else 0)
    w,h=im.size;half=im.crop((0,0,w//2,h)) if left else im.crop((w//2,0,w,h))
    bb=half.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox()
    if bb:half=half.crop(bb)
    save(half,name,lossless=True) if False else half.save(os.path.join(OUT,name+'.webp'),'WEBP',lossless=True);files.append('assets/orig/'+name+'.webp')
for n in range(1,16):
    crop_marker('USA-%d.gif'%n if n<10 else 'USA %d.gif'%n,'hu%d'%n,True)
    crop_marker('USSR-%d.gif'%n if n<10 else 'USSR %d.gif'%n,'hs%d'%n,False)
# franjas "Eventos en vigor" originales (use-* = panel EEUU, sove-* = panel URSS)
import re as _re
_have=set(os.listdir(SRC))
EVS=[f[:-4] for f in sorted(_have) if _re.match(r'^(use|sove)-([a-v][12]|n1-[123]|n[2-5]-[12]|ss[1-5]-[123]|h[1-7]|j[1-3]|r[1-3])\.png$',f)]
for n in EVS:
    base=Image.open(os.path.join(SRC,('use-0.png' if n.startswith('use') else 'sove-0.png'))).convert('RGBA')
    top=Image.open(os.path.join(SRC,n+'.png')).convert('RGBA')
    # el panel de texto de la franja viene con alfa ~0 pero con RGB blanco: se ve opaco al ignorar el alfa
    al=top.getchannel('A');pa=sum(al.getpixel((x,25)) for x in range(90,140,10))//5
    out=Image.alpha_composite(base,top) if pa>=100 else base.copy()
    if pa<100:out.paste(top.convert('RGB'),(0,0))
    save(out,'ev-'+n,lossless=True)
json.dump(files,open(os.path.join(OUT,'index.json'),'w'))
tot=sum(os.path.getsize(os.path.join(OUT,f)) for f in os.listdir(OUT))
print(len(files),'archivos',tot//1024,'KB; tablero',os.path.getsize(os.path.join(OUT,'board.webp'))//1024,'KB')
