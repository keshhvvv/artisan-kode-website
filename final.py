import sys,os,re,math,random,cairosvg
sys.path.insert(0,'/home/user/akbuild'); sys.path.insert(0,'/home/user/akbuild/logo24'); import tp
from mark24 import *
OUT='/home/user/akbuild/final/out'; 
for d in ('logo','icons','card','social','print','web'): os.makedirs(OUT+'/'+d,exist_ok=True)
IV='#f3eee6'; PLUM='#2a1638'; LIGHT='#f6f2ec'; J='/home/user/akfonts/Jost.ttf'
M=mark(7); MS=mark(7,ntrees=7,sw=8,nfil=150,stars=False)
def g(x,y,s,m=M): return '<g transform="translate(%.1f %.1f) scale(%.4f)">%s</g>'%(x,y,s/512,m)
def svg(w,h,body,bg=BG,extra=''): return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">%s%s%s%s</svg>'%(w,h,DEFS,extra,'<rect width="%d" height="%d" fill="%s"/>'%(w,h,bg) if bg else '',body)
from wm43 import word43
def word(size,fill=IV,text=None,wght=None,track=None):
    return word43(size*1.25,fill)
def _old_word(size,fill=IV,text='ARTISAN KODE',wght=500,track=0.3):
    d,w=tp.text_path(text,J,size,wght=wght,track=track); return '<path d="%s" fill="%s"/>'%(d,fill),w
def txt(x,y,s,size,fill,wght=400,track=0.0,anchor='start',font=J):
    d,w=tp.text_path(s,font,size,wght=wght,track=track)
    if anchor=='middle': x-=w/2
    if anchor=='end': x-=w
    return '<path transform="translate(%.1f %.1f)" d="%s" fill="%s"/>'%(x,y,d,fill)
def save(path,v,w):
    open(OUT+'/'+path+'.svg','w').write(v); cairosvg.svg2png(bytestring=v.encode(),write_to=OUT+'/'+path+'.png',output_width=w)
# ---- logos
wd,ww=word(78); save('logo/artisan-kode-logo-stacked',svg(1200,760,g(290,-20,620)+'<g transform="translate(%.1f 655)">%s</g>'%(600-ww/2,wd)),2400)
save('logo/artisan-kode-logo-stacked-transparent',svg(1200,760,g(290,-20,620)+'<g transform="translate(%.1f 660)">%s</g>'%(600-ww/2,wd),bg=None),2400)
wd,ww=word(66); W=int(30+340+30+ww+70)
save('logo/artisan-kode-logo-horizontal',svg(W,360,g(30,10,340)+'<g transform="translate(400 203)">%s</g>'%wd),2400)
save('logo/artisan-kode-logo-horizontal-transparent',svg(W,360,g(30,10,340)+'<g transform="translate(400 203)">%s</g>'%wd,bg=None),2400)
wd,ww=word(66,PLUM); W=int(40+290+50+ww+70)
save('logo/artisan-kode-logo-horizontal-light',svg(W,360,'<rect x="40" y="35" width="290" height="290" rx="64" fill="%s"/>'%BG+g(40,35,290)+'<g transform="translate(380 203)">%s</g>'%wd,bg=LIGHT),2400)
wd,ww=word(60,PLUM); save('logo/artisan-kode-wordmark-plum',svg(int(ww+40),90,'<g transform="translate(20 68)">%s</g>'%wd,bg=None),2000)
wd,ww=word(60); save('logo/artisan-kode-wordmark-ivory',svg(int(ww+40),90,'<g transform="translate(20 68)">%s</g>'%wd,bg=None),2000)
save('logo/artisan-kode-mark',svg(512,512,g(0,0,512)),2048)
save('logo/artisan-kode-mark-transparent',svg(512,512,g(0,0,512),bg=None),2048)
save('logo/artisan-kode-mark-small-sizes',svg(512,512,g(0,0,512,MS)),1024)
# ---- icons
icon=svg(512,512,g(0,0,512)); small=svg(512,512,g(0,0,512,MS))
for s in (1024,512,256,192,180,128):
    cairosvg.svg2png(bytestring=icon.encode(),write_to=OUT+'/icons/app-icon-%d.png'%s,output_width=s)
for s in (96,64,48):
    cairosvg.svg2png(bytestring=small.encode(),write_to=OUT+'/icons/app-icon-%d.png'%s,output_width=s)
fav=open('/home/user/akbuild/burst/favicon.svg').read(); open(OUT+'/icons/favicon.svg','w').write(fav)
for s in (16,32,48): cairosvg.svg2png(bytestring=fav.encode(),write_to='/tmp/fav%d.png'%s,output_width=s)
os.system('convert /tmp/fav16.png /tmp/fav32.png /tmp/fav48.png %s/icons/favicon.ico'%OUT)
# ---- whatsapp / social profile (circle-safe)
save('social/whatsapp-profile',svg(640,640,g(60,60,520)),640)
# ---- business card 3.5x2in @ 300dpi = 1050x600
fr=svg(1050,600,g(330,30,390)+'<g transform="translate(%.1f 520)">%s</g>'%((1050-word(44)[1])/2,word(44)[0]))
save('card/business-card-front',fr,2100)
bk=[g(-90,190,520)]
bk.append('<rect x="0" y="0" width="1050" height="600" fill="%s" opacity="0.4"/>'%BG)
x=430
bk.append(txt(x,215,'Keshav Tyagi',46,IV,wght=500))
bk.append('<g transform="translate(%d 262)">%s</g>'%(x,word43(26,'#e26296')[0]))
y=340
for line in ['+91 96250 30026','hello@artisankode.com','artisankode.com','Sector 54, Golf Course Road, Gurugram']:
    bk.append(txt(x,y,line,24,'#d9d0e6',wght=400)); y+=44
save('card/business-card-back',svg(1050,600,''.join(bk)),2100)
# ---- plans cover (A4 portrait 1240x1754) using star network art
P2=open('/home/user/akbuild/burst/poster2.svg').read()
inner=P2[P2.index('>')+1:P2.rindex('</svg>')]
cov=['<svg x="-80" y="250" width="1400" height="1400" viewBox="0 0 1100 1100">%s</svg>'%inner]
cov.append('<rect x="0" y="0" width="1240" height="1754" fill="url(#fadeT)"/>')
wd,ww=word(40); cov.append('<g transform="translate(110 160)">%s</g>'%wd)
cov.append(txt(110,1460,'AI Presence Plans',92,IV,wght=500))
cov.append(txt(110,1530,'Websites, Google and AI answers for local businesses in Gurugram and Noida',30,'#d9d0e6',wght=400))
cov.append('<rect x="110" y="1580" width="90" height="4" fill="#e26296"/>')
fade='<defs><linearGradient id="fadeT" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06050b" stop-opacity="0.9"/><stop offset="0.18" stop-color="#06050b" stop-opacity="0"/><stop offset="0.7" stop-color="#06050b" stop-opacity="0"/><stop offset="0.86" stop-color="#06050b" stop-opacity="0.92"/></linearGradient></defs>'
save('print/plans-cover-a4',svg(1240,1754,''.join(cov),extra=fade),1240)
# ---- website hero art 2400x1350 (16:9) + og image 1200x630
random.seed(3); st=''.join('<circle cx="%.1f" cy="%.1f" r="%.2f" fill="#dfe8ff" opacity="%.2f"/>'%(random.uniform(0,2400),random.uniform(0,1350),random.choice([0.8,1,1.3,1.7,2.2]),random.uniform(0.25,0.9)) for _ in range(900))
hero=st+'<svg x="900" y="-130" width="1610" height="1610" viewBox="0 0 1100 1100">%s</svg>'%inner
save('web/hero-star-network-2400x1350',svg(2400,1350,hero),2400)
og=st+'<svg x="560" y="-90" width="810" height="810" viewBox="0 0 1100 1100">%s</svg>'%inner
wd,ww=word(44); og+='<g transform="translate(80 300)">%s</g>'%wd+txt(80,370,'Websites, Google and AI answers for local businesses',26,'#d9d0e6',wght=400)
save('web/og-share-image-1200x630',svg(1200,630,og),1200)
