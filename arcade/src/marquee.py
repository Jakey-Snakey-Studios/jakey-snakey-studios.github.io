from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys; sys.path.insert(0,'.'); from games import G
def hx(c): return tuple(int(c[i:i+2],16) for i in (1,3,5))
for slug,title,font,c1,c2,_ in G:
    W,H=1200,300
    im=Image.new('RGB',(W,H),(8,8,14)); d=ImageDraw.Draw(im)
    a,b=hx(c1),(10,10,18)
    for y in range(H):  # backlit glow, brighter at centre
        t=1-abs(y-H/2)/(H/2); col=tuple(int(b[i]+(a[i]*.35-b[i])*t**2) for i in range(3)); d.line([(0,y),(W,y)],fill=col)
    size=210
    while True:
        f=ImageFont.truetype(font,size); bb=d.textbbox((0,0),title,font=f,stroke_width=8)
        if bb[2]-bb[0]<W-120 and bb[3]-bb[1]<H-70: break
        size-=6
    x=(W-(bb[2]-bb[0]))/2-bb[0]; y=(H-(bb[3]-bb[1]))/2-bb[1]
    glow=Image.new('RGB',(W,H),(0,0,0)); gd=ImageDraw.Draw(glow); gd.text((x,y),title,font=f,fill=hx(c1),stroke_width=14,stroke_fill=hx(c1))
    glow=glow.filter(ImageFilter.GaussianBlur(18)); im=Image.blend(im,Image.composite(glow,im,glow.convert('L')),.0)  # placeholder
    from PIL import ImageChops; im=ImageChops.add(im,glow.point(lambda v:int(v*.8)))
    d=ImageDraw.Draw(im); d.text((x,y+6),title,font=f,fill=(0,0,0),stroke_width=8,stroke_fill=(0,0,0))
    d.text((x,y),title,font=f,fill=hx(c2),stroke_width=7,stroke_fill=hx(c1))
    d.rectangle([0,0,W-1,7],fill=hx(c1)); d.rectangle([0,H-8,W-1,H-1],fill=hx(c1))
    im.save(f'tex/marquee-{slug}.png')
    # screen: crop screenshot to 4:3
    s=Image.open(f'shots/{slug}.png').convert('RGB'); s.save(f'tex/screen-{slug}.png')
print('ok')
