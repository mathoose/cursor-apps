import numpy as np, trimesh
from PIL import Image
def rot(az,el):
    az,el=np.radians(az),np.radians(el)
    # camera looks from direction (cos el cos az, cos el sin az, sin el) to origin; z up
    cam=np.array([np.cos(el)*np.cos(az),np.cos(el)*np.sin(az),np.sin(el)])
    right=np.cross([0,0,1.0],cam); 
    if np.linalg.norm(right)<1e-6: right=np.array([1.0,0,0])
    right/=np.linalg.norm(right); up=np.cross(cam,right)
    return right,up,cam
def sdf_outer(p,hw=50,r=8):
    q=np.abs(p[:,:2])-(hw-r); 
    return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(np.max(q,axis=1),0)-r
def render(meshes,fn,az=-35,el=28,size=1400,ss=2,center=None,scale=None,bg=(245,245,248),colorfn=None):
    right,up,cam=rot(az,el)
    V=[];F=[];C=[]
    off=0
    for m,cf in meshes:
        V.append(m.vertices);F.append(m.faces+off);off+=len(m.vertices)
        C.append(cf(m) if cf else np.tile([[200,170,120]],(len(m.faces),1)))
    V=np.vstack(V);F=np.vstack(F);C=np.vstack(C).astype(float)
    tri=V[F]
    n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
    if center is None: center=(V.min(0)+V.max(0))/2
    P=np.stack([(V-center)@right,(V-center)@up,(V-center)@cam],1)
    if scale is None:
        ext=max(np.ptp(P[:,0]),np.ptp(P[:,1])); scale=size*ss*0.9/ext
    S=size*ss
    X=P[:,0]*scale+S/2; Y=S/2-P[:,1]*scale; Z=P[:,2]
    L1=np.array([0.5,-0.4,0.8]);L1=(L1/np.linalg.norm(L1))
    # light relative to camera
    key=cam*0.6+right*-0.5+up*0.7; key/=np.linalg.norm(key)
    fill=cam*0.5+right*0.7+up*0.1; fill/=np.linalg.norm(fill)
    lam=0.30+0.62*np.clip(n@key,0,1)+0.22*np.clip(n@fill,0,1)
    lam=np.clip(lam,0,1.15)
    col=np.clip(C*lam[:,None],0,255)
    img=np.zeros((S,S,3));img[:]=bg
    zb=np.full((S,S),-1e9)
    facing=(n@cam)>-0.0  # not culling two-sided; use backface for interior of sections
    for i in range(len(F)):
        f=F[i]
        xs=X[f];ys=Y[f];zs=Z[f]
        x0=max(int(np.floor(xs.min())),0);x1=min(int(np.ceil(xs.max())),S-1)
        y0=max(int(np.floor(ys.min())),0);y1=min(int(np.ceil(ys.max())),S-1)
        if x1<x0 or y1<y0: continue
        d=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
        if abs(d)<1e-12: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5)
        a=((ys[1]-ys[2])*(gx-xs[2])+(xs[2]-xs[1])*(gy-ys[2]))/d
        b=((ys[2]-ys[0])*(gx-xs[2])+(xs[0]-xs[2])*(gy-ys[2]))/d
        c=1-a-b
        m=(a>=-1e-6)&(b>=-1e-6)&(c>=-1e-6)
        if not m.any(): continue
        z=a*zs[0]+b*zs[1]+c*zs[2]
        sub=zb[y0:y1+1,x0:x1+1]
        upd=m&(z>sub)
        sub[upd]=z[upd]
        cc=col[i]
        if n[i]@cam<0: cc=cc*0.55
        img[y0:y1+1,x0:x1+1][upd]=cc
    im=Image.fromarray(img.astype(np.uint8)).resize((size,size),Image.LANCZOS)
    im.save(fn)
def make_color(zoff=0.0, cap=None):
    def f(m):
        tri=m.triangles; cen=tri.mean(1)
        z=cen[:,2]-zoff
        nrm=m.face_normals
        sd=np.array([sdf_outer(tri[:,j,:]-[0,0,0]) for j in range(3)])  # 3 x N
        smax=sd.max(0)
        col=np.tile([[176,72,52]],(len(cen),1)).astype(float)
        inzone=(z>9.5)&(z<95)
        mort=inzone&(smax<-0.3)&(smax>-0.8)
        col[mort]=[205,200,190]
        other=(sd.mean(0)<-1.0)|(z<5.5)|(z>95)
        col[other&~mort]=[190,95,70]
        up=nrm[:,2]>0.95
        # horizontal upward faces: height cue (rim brightest, floor darkest)
        col[up]=col[up]*(0.62+0.5*np.clip(z[up]/100,0,1))[:,None]
        if cap is not None:
            ax,val=cap
            on=np.all(np.abs(tri[:,:,ax]-val)<1e-4,axis=1)
            col[on]=[236,226,196]
        return col
    return f
