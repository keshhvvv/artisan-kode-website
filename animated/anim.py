import sys,re,math,os,cairosvg,subprocess
sys.path.insert(0,'/home/user/akbuild/logo24'); sys.path.insert(0,'/home/user/akbuild/final')
import mark24p as MP; from wm43 import word43
MK=MP.mark(7); DEFS=MP.DEFS
secs=re.split(r'<!--S:([a-z]+)-->',MK); pre=secs[0]; P={secs[i]:secs[i+1] for i in range(1,len(secs),2)}
# name: 1200 wide canvas stacked layout like final: mark at (290,-20) size 620 in 1200x760; name size 78*1.25 baseline 655
nm,nw=word43(78*1.25,'#F3EEE6',star_fill='#FFFFF1')
star_parts=''.join(re.findall(r'<(?:path|circle)[^>]*fill="#FFFFF1"[^>]*/>',nm))
name_parts=re.sub(r'<(?:path|circle)[^>]*fill="#FFFFF1"[^>]*/>','',nm)
star_parts=star_parts.replace('#FFFFF1','#F3EEE6')
# star centre on i
m=re.search(r'<circle cx="([\d.-]+)" cy="([\d.-]+)"',star_parts); sx,sy=float(m.group(1)),float(m.group(2))
NX=600-nw/2; NY=655
W,H=1200,760; MS=620/512; MX,MY=290,-20
BG='#06050B'
# ---------- animated SVG (CSS) ----------
def drawable(s):
    c=[0]
    def f(m): c[0]+=1; return '<path pathLength="1" style="--i:%d" d='%c[0]
    return re.sub(r'<path d=',f,s)
def popable(s):
    c=[0]
    def f(m): c[0]+=1; return m.group(1)+' style="--i:%d"'%c[0]
    return re.sub(r'(<(?:circle|rect))',f,s)
G=pre
for k in ['cloud','leads','circuits','links','nodes','sky','star']:
    b=P[k]
    if k in('leads','circuits'): b=drawable(b)
    if k=='nodes': b=popable(b)
    G+='<g class="p-%s">%s</g>'%(k,b)
CSS='''<style>
.p-star{transform-origin:256px 256px;animation:starIn 1s ease-out both,pulse 4s 5s ease-in-out infinite}
.p-cloud{transform-origin:256px 256px;animation:cloudIn 1.4s .5s ease-out both,breathe 9s 5s ease-in-out infinite}
.p-leads path{stroke-dasharray:1;animation:draw .8s calc(1.5s + var(--i)*.06s) ease-out both}
.p-circuits path{stroke-dasharray:1;animation:draw .5s calc(2.2s + var(--i)*.045s) ease-out both}
.p-nodes circle,.p-nodes rect{transform-box:fill-box;transform-origin:center;animation:pop .45s calc(3.3s + var(--i)*.03s) cubic-bezier(.3,1.6,.5,1) both}
.p-links{animation:fade .8s 4s ease-out both}
.p-sky{animation:fade .8s 4.3s ease-out both,twinkle 3.2s 5.1s ease-in-out infinite}
.name{animation:rise 1s 4.4s ease-out both}
.istar{transform-origin:SXpx SYpx;animation:starIn .7s 5.2s cubic-bezier(.3,1.6,.5,1) both,twinkle 2.6s 6s ease-in-out infinite}
@keyframes starIn{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
@keyframes cloudIn{from{opacity:0;transform:scale(.6) rotate(-8deg)}to{opacity:1;transform:none}}
@keyframes breathe{0%,100%{transform:scale(1) rotate(0)}50%{transform:scale(1.025) rotate(1.2deg)}}
@keyframes draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes pop{from{opacity:0;transform:scale(0)}to{opacity:1;transform:scale(1)}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes twinkle{0%,100%{opacity:1}50%{opacity:.45}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>'''
def svgA(bg, with_name=True, w=W, h=H):
    css=CSS.replace('SXpx','%.1fpx'%sx).replace('SYpx','%.1fpx'%sy)
    body='<g transform="translate(%d %d) scale(%.4f)">%s</g>'%(MX,MY,MS,G)
    if with_name: body+='<g transform="translate(%.1f %d)"><g class="name">%s</g><g class="istar">%s</g></g>'%(NX,NY,name_parts,star_parts)
    r='<rect width="%d" height="%d" fill="%s"/>'%(w,h,bg) if bg else ''
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d">%s%s%s%s</svg>'%(w,h,DEFS,css,r,body)
os.makedirs('out',exist_ok=True)
open('out/artisan-kode-logo-animated.svg','w').write(svgA(BG))
open('out/artisan-kode-logo-animated-transparent.svg','w').write(svgA(None))
# mark only
cssm=CSS
mk='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">%s%s%s</svg>'%(DEFS,CSS,G)
open('out/artisan-kode-mark-animated.svg','w').write(mk)
print('svg ok')
