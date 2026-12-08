import json, sys
from PIL import Image
sys.path.insert(0,'/home/claude/arcade'); from games import G
D='/home/claude/apps/arcade/'
im=Image.open('row.png').convert('RGB'); W,H=im.size
for w in (1100,2200,3300):
    im.resize((w,round(H*w/W)),Image.LANCZOS).save(f'{D}row-{w}.webp',quality=82,method=6)
hot=json.load(open('hot.json'))
for h in hot: h.pop('el',None)
cols={g[0]:g[3] for g in G}
asp=f'{W}/{H}'
t=open('index.src.html').read().replace('HOT',json.dumps(hot)).replace('COLS',json.dumps(cols)).replace('calc(100dvh * ASPECT)',f'calc(100vh * {W/H:.4f})').replace('ASPECT',asp)
open('/home/claude/apps/index.html','w').write(t)
# icon: crop the middle cabinet's marquee area from the render
cx=(hot[4]['box'][0]+hot[4]['box'][2])/2*W; top=hot[4]['box'][1]*H; bw=(hot[4]['box'][2]-hot[4]['box'][0])*W*1.25
ic=im.crop((int(cx-bw/2),int(top-bw*.05),int(cx+bw/2),int(top+bw*1.2))).resize((512,512),Image.LANCZOS)
ic.save(D+'icon-512.png'); ic.resize((180,180),Image.LANCZOS).save(D+'icon-180.png'); ic.resize((192,192),Image.LANCZOS).save(D+'icon-192.png')
json.dump({"name":"The Arcade","short_name":"Arcade","start_url":"../","display":"fullscreen","orientation":"landscape","background_color":"#06050b","theme_color":"#06050b","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]},open(D+'manifest.json','w'))
print(W,H)
