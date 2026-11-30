#!/usr/bin/env python3
# Genera twilight_struggle.html (un solo archivo, sin dependencias) a partir de la carpeta.
import base64,os,re,json,sys
root=os.path.dirname(os.path.abspath(__file__))
def rd(p,mode='r'):
    with open(os.path.join(root,p),mode) as f:return f.read()
def b64(p):return base64.b64encode(rd(p,'rb')).decode()
html=rd('index.html')
css=rd('style.css')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
assets={}
for f in sorted(os.listdir(os.path.join(root,'assets/cards'))):
    assets['assets/cards/'+f]='data:image/webp;base64,'+b64('assets/cards/'+f)
for f in sorted(os.listdir(os.path.join(root,'assets/orig'))):
    if f.endswith('.webp'):assets['assets/orig/'+f]='data:image/webp;base64,'+b64('assets/orig/'+f)
for f in sorted(os.listdir(os.path.join(root,'assets/docs'))):
    if f.endswith('.webp'):assets['assets/docs/'+f]='data:image/webp;base64,'+b64('assets/docs/'+f)
icon='data:image/png;base64,'+b64('assets/icon-180.png')
html=re.sub(r'<link rel="manifest"[^>]*>','',html)
html=re.sub(r'<link rel="apple-touch-icon"[^>]*>','<link rel="apple-touch-icon" href="'+icon+'">',html)
html=re.sub(r'<link rel="icon"[^>]*>','<link rel="icon" href="'+icon+'">',html)
def inl(m):
    src=m.group(1)
    return '<script>'+rd(src).replace('</script>','<\\/script>')+'</script>'
html=re.sub(r'<script src="([^"]+)"></script>',inl,html)
html=html.replace('<script>window.TS=','<script>window.TS_ASSETS='+json.dumps(assets)+';window.TS=',1)
out=os.path.join(root,'twilight_struggle.html')
open(out,'w').write(html)
print(out,len(html)//1024,'KB')
