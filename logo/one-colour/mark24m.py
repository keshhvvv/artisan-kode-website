import math, random
PAL=[(0.00,(255,248,240)),(0.12,(248,206,170)),(0.30,(240,150,120)),(0.48,(226,98,150)),(0.66,(190,60,140)),(0.82,(128,46,132)),(1.0,(74,30,100))]
def col(t):
    t=max(0,min(1,t))
    for i in range(len(PAL)-1):
        a,ca=PAL[i]; b,cb=PAL[i+1]
        if t<=b:
            u=(t-a)/(b-a); return '#%02x%02x%02x'%tuple(int(ca[k]+(cb[k]-ca[k])*u) for k in range(3))
BG='#06050b'; TR='#efe6ff'
DEFS='<defs><radialGradient id="core" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.2" stop-color="#fff3e6" stop-opacity="0.95"/><stop offset="0.5" stop-color="#f6b994" stop-opacity="0.35"/><stop offset="1" stop-color="#e06a9f" stop-opacity="0"/></radialGradient><radialGradient id="blob" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#c23b83" stop-opacity="0.5"/><stop offset="1" stop-color="#3a1850" stop-opacity="0"/></radialGradient><linearGradient id="kg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f8ceaa"/><stop offset="0.5" stop-color="#e26296"/><stop offset="1" stop-color="#a24ca8"/></linearGradient></defs>'
ANCH={}
MONO=None; WF=0.6; KEEP=2; CORE=34; CNT=[0]
def mark(seed, ntrees=11, sw=4.6, nfil=260, stars=True):
    CNT[0]=0
    random.seed(seed); C=256; out=[]; ANCH['R']=None
    def pol(r,a): return (C+r*math.cos(a), C+r*math.sin(a))
    ph=[random.uniform(0,6.28) for _ in range(5)]
    def R(a): return 112+22*math.sin(a+ph[0])+13*math.sin(2*a+ph[1])+8*math.sin(3*a+ph[2])+5*math.sin(5*a+ph[3])+3*math.sin(9*a+ph[4])
    dph=random.uniform(0,6.28); ANCH['Rf']=R
    def dens(a): return 0.6+0.4*(0.5+0.5*math.sin(2*a+dph))
    def P(pts): return 'M'+' L'.join('%.1f,%.1f'%p for p in pts)+'Z'
    def fil(r1,r2,a,wmax,curl,fill,op,wob=0):
        n=12;L=[];Rr=[];f=random.uniform(1,3);p0=random.uniform(0,6.28)
        if MONO and fill!='#120814': r1=max(r1,CORE); r2=max(r2,r1+6)
        for i in range(n+1):
            t=i/n;r=r1+(r2-r1)*t;aa=a+curl*t*t+wob*math.sin(f*math.pi*t+p0)*t
            w=wmax*(WF if MONO else 1)*(math.sin(math.pi*t)**0.8);x,y=pol(r,aa);nx,ny=-math.sin(aa),math.cos(aa)
            L.append((x+nx*w,y+ny*w));Rr.append((x-nx*w,y-ny*w))
        if MONO:
            if fill=='#120814': return
            CNT[0]+=1
            if CNT[0]%KEEP: return
            out.append('<path d="%s" fill="%s"/>'%(P(L+Rr[::-1]),MONO)); return
        out.append('<path d="%s" fill="%s" opacity="%.2f"/>'%(P(L+Rr[::-1]),fill,op))
    out.append('<!--S:cloud-->')
    for i in range(8):
        a=random.uniform(0,6.283);r=random.uniform(10,R(a)*0.7);x,y=pol(r,a)
        _br=random.uniform(50,95);_bo=random.uniform(0.4,0.8)*dens(a)
        if not MONO: out.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="url(#blob)" opacity="%.2f"/>'%(x,y,_br,_bo))
    for i in range(nfil):
        a=random.uniform(0,6.283)
        if random.random()>dens(a): continue
        Ra=R(a)*random.uniform(0.86,1.1);r=random.uniform(8,40)
        while r<Ra-5:
            r2=min(Ra,r+random.uniform(20,75));t=((r+r2)/2)/Ra;cu=random.uniform(-0.12,0.12)
            fil(r,r2,a,random.uniform(0.7,2.2)*(0.6+0.7*t),cu,col(0.06+0.88*t**1.25),random.uniform(0.4,0.95),random.uniform(0,0.06))
            if random.random()<0.15 and r2<Ra-12:
                for s in (-1,1): fil(r2-3,r2+random.uniform(15,40),a+cu+s*random.uniform(0.05,0.12),random.uniform(0.4,1),s*0.06,col(0.06+0.88*t**1.25),0.6)
            a+=cu;r=r2+random.uniform(3,15)
    for i in range(12):
        a=random.uniform(0,6.283);r=random.uniform(25,R(a)*0.75)
        fil(r,r+random.uniform(20,55),a,random.uniform(1.5,3.5),random.uniform(-0.2,0.2),'#120814',0.45,0.08)
    for i in range(22):
        a=random.uniform(0,6.283);r=random.uniform(30,R(a));x,y=pol(r,a)
        _r=random.uniform(1,2.6);_c=col(r/R(a)*0.7);_o=random.uniform(0.4,0.8)
        out.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" opacity="%.2f"/>'%(x,y,_r,MONO or _c,1 if MONO else _o))
    # circuit trees
    def snap(a): return round(a/(math.pi/4))*(math.pi/4)
    segs=[];nodes=[];vias=[];leads=[]
    def grow(p,d,L,depth,w):
        q=(p[0]+L*math.cos(d),p[1]+L*math.sin(d))
        q=(min(max(q[0],22),490),min(max(q[1],22),490))
        segs.append((p,q,w))
        if depth==0 or random.random()<0.3: nodes.append((q,d));return
        for t in random.choice([[-1],[1],[-1,1],[0,1],[0,-1]]):
            grow(q,d+t*math.pi/4,L*random.uniform(0.55,0.85),depth-1,w*0.85)
        if random.random()<0.4: vias.append(q)
    base=random.uniform(0,6.283); angs=[]
    for i in range(ntrees):
        angs.append(base+2*math.pi*i/ntrees+random.uniform(-0.22,0.22))
    for a in angs:
        Ra=R(a); rs=Ra*random.uniform(0.4,0.75); p0=pol(rs,a); p1=pol(Ra+random.uniform(-6,18),a)
        leads.append((p0,p1)); s=snap(a); d=s if abs(s-a)>0.1 else s+random.choice([-1,1])*math.pi/4
        grow(p1,d,random.uniform(18,38),random.randint(1,2),sw)
    out.append('<!--S:leads-->')
    gd=[]
    for i,(p,q) in enumerate(leads):
        gid='ld%d_%d'%(seed,i)
        gd.append('<linearGradient id="%s" gradientUnits="userSpaceOnUse" x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f"><stop offset="0" stop-color="#f0a6c8" stop-opacity="0"/><stop offset="0.55" stop-color="#f3c6dc" stop-opacity="0.9"/><stop offset="1" stop-color="%s"/></linearGradient>'%(gid,p[0],p[1],q[0],q[1],TR))
        if MONO:
            m=(p[0]+(q[0]-p[0])*0.45,p[1]+(q[1]-p[1])*0.45)
            out.append('<path d="M%.1f,%.1f L%.1f,%.1f" stroke="%s" stroke-width="%.2f" stroke-linecap="round"/>'%(m[0],m[1],q[0],q[1],MONO,sw*0.85))
        else: out.append('<path d="M%.1f,%.1f L%.1f,%.1f" stroke="url(#%s)" stroke-width="%.2f" stroke-linecap="round"/>'%(p[0],p[1],q[0],q[1],gid,sw*0.85))
    if not MONO: out.insert(0,'<defs>'+''.join(gd)+'</defs>')
    out.append('<!--S:circuits-->'); TRc=MONO or TR; BGc='none' if MONO else BG
    for p,q,w in segs: out.append('<path d="M%.1f,%.1f L%.1f,%.1f" stroke="%s" stroke-width="%.2f" stroke-linecap="round"/>'%(p[0],p[1],q[0],q[1],TRc,w))
    kept=[]
    for q,d in nodes:
        if all(math.dist(q,k[0])>14 for k in kept): kept.append((q,d))
    out.append('<!--S:links-->')
    ANCH['links']=[]
    for i,(q,_) in enumerate(kept):
        ds=sorted((math.dist(q,o),j) for j,(o,_) in enumerate(kept) if j>i)
        for dd,j in ds[:1]:
            if dd<75 and random.random()<0.75:
                o=kept[j][0]; ANCH['links'].append(((q[0]+o[0])/2,(q[1]+o[1])/2)); out.append('<path d="M%.1f,%.1f L%.1f,%.1f" stroke="%s" stroke-width="2" stroke-dasharray="0.1 6" stroke-linecap="round" opacity="0.85"/>'%(q[0],q[1],o[0],o[1],TRc))
    out.append('<!--S:nodes-->')
    ANCH['vias']=list(vias); ANCH['nodes']=[k[0] for k in kept]; ANCH['leads']=list(leads)
    for v in vias: out.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>'%(v[0],v[1],sw*0.75,TRc))
    for i,(q,d) in enumerate(kept):
        k=random.randint(0,2); x,y=q
        if k==0: out.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s" stroke="%s" stroke-width="%.1f"/>'%(x,y,sw*1.4,BGc,TRc,sw*0.75))
        elif k==1: out.append('<circle cx="%.1f" cy="%.1f" r="%.1f" fill="%s"/>'%(x,y,sw*1.25,TRc))
        else:
            s=sw*1.15; out.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" transform="rotate(%.1f %.1f %.1f)"/>'%(x-s,y-s,2*s,2*s,TRc,math.degrees(d),x,y))
    def spike(cx,cy,ang,L,w,op,c='#fffaf4'):
        a=math.radians(ang);x1,y1=cx+L*math.cos(a),cy+L*math.sin(a);x2,y2=cx-L*math.cos(a),cy-L*math.sin(a);nx,ny=-math.sin(a)*w,math.cos(a)*w
        return '<path d="M%.1f,%.1f L%.1f,%.1f L%.1f,%.1f L%.1f,%.1f Z" fill="%s" opacity="%.2f"/>'%(x1,y1,cx+nx,cy+ny,x2,y2,cx-nx,cy-ny,c,op)
    out.append('<!--S:sky-->'); ANCH['sky']=[]
    if stars:
        for i in range(3):
            # small star near a node, linked
            q,_=random.choice(kept); a=math.atan2(q[1]-C,q[0]-C)+random.uniform(-0.5,0.5); x,y=C+math.cos(a)*(math.dist(q,(C,C))+random.uniform(20,40)),C+math.sin(a)*(math.dist(q,(C,C))+random.uniform(20,40))
            x,y=min(max(x,14),498),min(max(y,14),498)
            out.append('<path d="M%.1f,%.1f L%.1f,%.1f" stroke="%s" stroke-width="1.6" stroke-dasharray="0.1 5" stroke-linecap="round" opacity="0.7"/>'%(q[0],q[1],x,y,TRc))
            for ang,f in [(90,1),(30,0.8),(150,0.8),(0,0.45)]: out.append(spike(x,y,ang,9*f,0.9 if not MONO else 1.2,0.95 if not MONO else 1,MONO or '#eaf2ff'))
            out.append('<circle cx="%.1f" cy="%.1f" r="2.2" fill="%s"/>'%(x,y,MONO or '#fff')); ANCH['sky'].append((x,y))
    out.append('<!--S:star-->')
    if not MONO: out.append('<circle cx="256" cy="256" r="58" fill="url(#core)"/>')
    for ang,L in [(90,150),(30,132),(150,132),(0,58)]:
        out.append(spike(C,C,ang,L,2.8,0.85 if not MONO else 1,MONO or '#fffaf4')); out.append(spike(C,C,ang,L*0.45,5.4,0.95 if not MONO else 1,MONO or '#fffaf4'))
    out.append('<circle cx="256" cy="256" r="10" fill="%s"/>'%(MONO or '#ffffff'))
    return ''.join(out)
