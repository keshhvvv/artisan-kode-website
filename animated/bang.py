import re,math,os,sys,random,cairosvg
exec(open('anim.py').read().split('# ---------- animated SVG (CSS) ----------')[0])
random.seed(11)
PARTS=[]
for i in range(70):
    a=random.uniform(0,6.283); d=random.uniform(170,330); r=random.uniform(1.2,3.4)
    c=random.choice(['#FFF8F0','#F8CEAA','#E26296','#BE3C8C','#EFE6FF'])
    PARTS.append((math.cos(a)*d,math.sin(a)*d,r,c,random.uniform(0,0.25)))
MARKBODY=''.join(P[k] for k in ['cloud','leads','circuits','links','nodes'])
# ---------- CSS SVG ----------
pt=''.join('<circle class="pt" cx="256" cy="256" r="%.1f" fill="%s" style="--dx:%.1fpx;--dy:%.1fpx;--d:%.2fs"/>'%(r,c,dx,dy,dl) for dx,dy,r,c,dl in PARTS)
CSS='''<style>
.bang{transform-origin:256px 256px;animation:bang 1.5s .35s cubic-bezier(.16,1.3,.3,1) both,breathe 9s 3.5s ease-in-out infinite}
.core{transform-origin:256px 256px;animation:core .5s ease-in both,pulse 4s 3.5s ease-in-out infinite}
.flash{transform-origin:256px 256px;animation:flash 1s .3s ease-out both}
.wave{transform-origin:256px 256px;animation:wave 1.4s .35s ease-out both}
.pt{animation:fly 1.6s calc(.35s + var(--d)) cubic-bezier(.1,.8,.3,1) both}
.sky{animation:fade 1s 1.2s ease-out both,twinkle 3.2s 2.4s ease-in-out infinite}
.name{animation:rise .9s 1.7s ease-out both}
.istar{transform-origin:SXpx SYpx;animation:pop .6s 2.4s cubic-bezier(.3,1.6,.5,1) both,twinkle 2.6s 3.2s ease-in-out infinite}
@keyframes core{0%{opacity:0;transform:scale(.02)}60%{opacity:1;transform:scale(.25)}100%{opacity:1;transform:scale(1)}}
@keyframes bang{from{opacity:0;transform:scale(0) rotate(-25deg)}20%{opacity:1}to{opacity:1;transform:none}}
@keyframes flash{0%{opacity:0;transform:scale(.1)}15%{opacity:1}100%{opacity:0;transform:scale(2.4)}}
@keyframes wave{0%{opacity:.9;transform:scale(.05)}100%{opacity:0;transform:scale(2.2)}}
@keyframes fly{0%{opacity:1;transform:translate(0,0)}100%{opacity:0;transform:translate(var(--dx),var(--dy))}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
@keyframes breathe{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.02) rotate(1deg)}}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes twinkle{0%,100%{opacity:1}50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.flash,.wave,.pt{display:none}}
</style>'''.replace('SXpx','%.1fpx'%sx).replace('SYpx','%.1fpx'%sy)
FLASH='<defs><radialGradient id="fl" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#F8CEAA" stop-opacity=".9"/><stop offset=".6" stop-color="#E26296" stop-opacity=".35"/><stop offset="1" stop-color="#802E84" stop-opacity="0"/></radialGradient></defs>'
G=pre+FLASH+'<circle class="flash" cx="256" cy="256" r="140" fill="url(#fl)"/><circle class="wave" cx="256" cy="256" r="150" fill="none" stroke="#F3C6DC" stroke-width="2.5"/>'+pt+'<g class="bang">'+MARKBODY+'</g><g class="sky">'+P['sky']+'</g><g class="core">'+P['star']+'</g>'
def svgA(bg,with_name=True):
    body='<g transform="translate(%d %d) scale(%.4f)">%s</g>'%(MX,MY,MS,G)
    if with_name: body+='<g transform="translate(%.1f %d)"><g class="name">%s</g><g class="istar">%s</g></g>'%(NX,NY,name_parts,star_parts)
    r='<rect width="%d" height="%d" fill="%s"/>'%(W,H,bg) if bg else ''
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">%s%s%s%s</svg>'%(W,H,DEFS,CSS,r,body)
os.makedirs('out2',exist_ok=True)
open('out2/artisan-kode-logo-animated.svg','w').write(svgA(BG))
open('out2/artisan-kode-logo-animated-transparent.svg','w').write(svgA(None))
open('out2/artisan-kode-mark-animated.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">%s%s%s</svg>'%(DEFS,CSS,G))
# ---------- frames ----------
def cl(t): return max(0,min(1,t))
def outback(t,s=1.3):
    t=cl(t); c3=s+1; return 1+c3*(t-1)**3+s*(t-1)**2
def easeout(t): t=cl(t); return 1-(1-t)**3
def frame(t):
    b=pre+FLASH
    p=cl((t-0.3)/1.0)
    if 0<p<1: b+='<circle cx="256" cy="256" r="140" fill="url(#fl)" opacity="%.3f" transform="translate(256 256) scale(%.3f) translate(-256 -256)"/>'%((p/0.15 if p<0.15 else 1-(p-0.15)/0.85),0.1+2.3*easeout(p))
    p=cl((t-0.35)/1.4)
    if 0<p<1: b+='<circle cx="256" cy="256" r="150" fill="none" stroke="#F3C6DC" stroke-width="%.2f" opacity="%.3f" transform="translate(256 256) scale(%.3f) translate(-256 -256)"/>'%(2.5/max(.05,0.05+2.15*easeout(p))*1.0,0.9*(1-p),0.05+2.15*easeout(p))
    for dx,dy,r,c,dl in PARTS:
        p=cl((t-0.35-dl)/1.6)
        if 0<p<1:
            e=1-(1-p)**2.5; b+='<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" opacity="%.3f"/>'%(256+dx*e,256+dy*e,r,c,1-p)
    p=cl((t-0.35)/1.5)
    if p>0:
        s=outback(p,1.0); rot=-25*(1-easeout(p)); op=min(1,p/0.2)
        br=0 if t<3.5 else math.sin((t-3.5)/9*2*math.pi)
        s*=1+0.02*max(0,br); rot+=1*br
        b+='<g opacity="%.3f" transform="translate(256 256) rotate(%.2f) scale(%.4f) translate(-256 -256)">%s</g>'%(op,rot,max(s,0.001),MARKBODY)
    p=cl((t-1.2)/1.0)
    if p>0:
        tw=1 if t<2.4 else 0.725+0.275*math.cos((t-2.4)/3.2*2*math.pi)
        b+='<g opacity="%.3f">%s</g>'%(easeout(p)*tw,P['sky'])
    p=cl(t/0.5)
    if p>0:
        s=0.02+0.23*(p/0.6) if p<0.6 else 0.25+0.75*((p-0.6)/0.4)
        if t>3.5: s*=1+0.03*(1-math.cos((t-3.5)/4*2*math.pi))
        b+='<g opacity="%.3f" transform="translate(256 256) scale(%.4f) translate(-256 -256)">%s</g>'%(min(1,p/0.6),s,P['star'])
    body='<g transform="translate(%d %d) scale(%.4f)">%s</g>'%(MX,MY,MS,b)
    p=easeout((t-1.7)/0.9)
    if p>0: body+='<g transform="translate(%.1f %.1f)" opacity="%.3f">%s</g>'%(NX,NY+18*(1-p),p,name_parts)
    p=cl((t-2.4)/0.6)
    if p>0:
        s=outback(p,1.6); tw=1 if t<3.2 else 0.725+0.275*math.cos((t-3.2)/2.6*2*math.pi)
        body+='<g transform="translate(%.1f %.1f)" opacity="%.3f"><g transform="translate(%.1f %.1f) scale(%.3f) translate(%.1f %.1f)">%s</g></g>'%(NX,NY,min(1,p*2)*tw,sx,sy,0.2+0.8*s,-sx,-sy,star_parts)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">%s<rect width="%d" height="%d" fill="#06050B"/>%s</svg>'%(W,H,DEFS,W,H,body)
if len(sys.argv)>2:
    os.makedirs('fr2',exist_ok=True); FPS=30; n=int(FPS*6.5)
    for i in range(int(sys.argv[1]),min(int(sys.argv[2]),n)):
        cairosvg.svg2png(bytestring=frame(i/FPS).encode(),write_to='fr2/f%04d.png'%i,output_width=1080)
