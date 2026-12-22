import math
from fontTools.ttLib import TTFont; from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen; from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
J='/home/user/akfonts/Jost.ttf'; _f={}
def fnt(w):
    if w not in _f: _f[w]=instancer.instantiateVariableFont(TTFont(J),{'wght':w})
    return _f[w]
def spk(x,y,L,w,c):
    s=''
    for ang,f in [(90,1),(30,0.8),(150,0.8),(0,0.45)]:
        a=math.radians(ang); x1,y1=x+L*f*math.cos(a),y+L*f*math.sin(a); x2,y2=x-L*f*math.cos(a),y-L*f*math.sin(a); nx,ny=-math.sin(a)*w,math.cos(a)*w
        s+='<path d="M%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f Z" fill="%s"/>'%(x1,y1,x+nx,y+ny,x2,y2,x-nx,y-ny,c)
    return s+'<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>'%(x,y,w*1.6,c)
def word43(size,fill,star_fill=None,text='artisan kode',wght=400,track=0.06):
    f=fnt(wght); gs=f.getGlyphSet(); cmap=f.getBestCmap(); s=size/f['head'].unitsPerEm; xh=f['OS/2'].sxHeight*s
    out='';cx=0
    for ch in text:
        if ch=='i':
            g=cmap[0x131]; pen=SVGPathPen(gs); gs[g].draw(TransformPen(pen,(s,0,0,-s,cx,0))); out+='<path d="%s" fill="%s"/>'%(pen.getCommands(),fill)
            bp=BoundsPen(gs); gs[g].draw(bp); x0,y0,x1,y1=bp.bounds
            out+=spk(cx+(x0+x1)/2*s,-xh-size*0.22,size*0.17,size*0.014,star_fill or fill); cx+=gs[g].width*s+track*size; continue
        g=cmap[ord(ch)]
        if ch!=' ':
            pen=SVGPathPen(gs); gs[g].draw(TransformPen(pen,(s,0,0,-s,cx,0))); out+='<path d="%s" fill="%s"/>'%(pen.getCommands(),fill)
        cx+=gs[g].width*s+track*size
    return out,cx-track*size
