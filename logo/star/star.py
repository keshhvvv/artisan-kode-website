import math,cairosvg,os
def spike(cx,cy,ang,L,w,fill):
    a=math.radians(ang); x1,y1=cx+L*math.cos(a),cy+L*math.sin(a); x2,y2=cx-L*math.cos(a),cy-L*math.sin(a); nx,ny=-math.sin(a)*w,math.cos(a)*w
    return '<path d="M%.2f,%.2f L%.2f,%.2f L%.2f,%.2f L%.2f,%.2f Z" fill="%s"/>'%(x1,y1,cx+nx,cy+ny,x2,y2,cx-nx,cy-ny,fill)
def star(cx,cy,R,fill,bold=1.0):
    s=''
    for ang,f,w in [(90,1,0.085),(30,0.82,0.08),(150,0.82,0.08),(0,0.42,0.075)]:
        s+=spike(cx,cy,ang,R*f,R*w*bold,fill)
    return s+'<circle cx="%.2f" cy="%.2f" r="%.2f" fill="%s"/>'%(cx,cy,R*0.13*bold,fill)
GLOW='<defs><radialGradient id="gl" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff" stop-opacity="1"/><stop offset="0.14" stop-color="#f8ceaa" stop-opacity="0.95"/><stop offset="0.42" stop-color="#e26296" stop-opacity="0.65"/><stop offset="0.72" stop-color="#802e84" stop-opacity="0.3"/><stop offset="1" stop-color="#4a1e64" stop-opacity="0"/></radialGradient></defs>'
def tile(size_px, kind):
    # 64-unit canvas
    if kind=='glow':
        body='<rect width="64" height="64" rx="14" fill="#06050B"/><circle cx="32" cy="32" r="27" fill="url(#gl)"/>'+star(32,32,27,'#FFF8F0',1.25)
    elif kind=='glow-bold':
        body='<rect width="64" height="64" rx="14" fill="#06050B"/><circle cx="32" cy="32" r="28" fill="url(#gl)"/>'+star(32,32,26,'#FFF8F0',1.9)
    elif kind=='ivory': body=star(32,32,28,'#F3EEE6',1.25)
    elif kind=='black': body=star(32,32,28,'#111111',1.25)
    elif kind=='plum': body=star(32,32,28,'#2A1638',1.25)
    elif kind=='circle': body='<circle cx="32" cy="32" r="32" fill="#06050B"/><circle cx="32" cy="32" r="24" fill="url(#gl)"/>'+star(32,32,22,'#FFF8F0',1.35)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">%s%s</svg>'%(GLOW,body)
os.makedirs('out',exist_ok=True)
for k in ['glow','glow-bold','ivory','black','plum','circle']:
    v=tile(0,k); open('out/star-%s.svg'%k,'w').write(v)
    cairosvg.svg2png(bytestring=v.encode(),write_to='out/star-%s.png'%k,output_width=1024)
    for s in (16,32,48,64,128): cairosvg.svg2png(bytestring=v.encode(),write_to='/tmp/st-%s-%d.png'%(k,s),output_width=s)
