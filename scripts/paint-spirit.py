# spirit.webp -> spirit.webp : the pale left of the hood takes the painted leaf of its right side, seams are filled
# Run once, right after bake-spirit.py, inside assets/spirit: python ../../scripts/paint-spirit.py  (pip install numba numpy scipy pillow)
import numpy as np,json
from numba import njit
from PIL import Image
M='../../avatars/spirit/model/'
J=json.load(open(M+'spirit.json'));b=open(M+'spirit.bin','rb').read();L=J['layout'];n=J['count']
P=np.frombuffer(b,'<f4',n*3,L['position'][0]).reshape(-1,3).astype(np.float64)
NN=np.frombuffer(b,'i1',n*4,L['normal'][0]).reshape(-1,4)[:,:3]/127.
UV=np.frombuffer(b,'<u2',n*2,L['uv'][0]).reshape(-1,2)/65535.
F=np.frombuffer(b,'<u4',L['index'][1],L['index'][0]).reshape(-1,3).astype(np.int64)
SI=np.frombuffer(b,'u1',n*4,L['skinIndex'][0]).reshape(-1,4);SW=np.frombuffer(b,'u1',n*4,L['skinWeight'][0]).reshape(-1,4)/255.
@njit
def raster(X,Y,Z,F,A,w,h,pad):
    # Z bigger is nearer; A attributes (n,k) -> images
    k=A.shape[1];out=np.zeros((h,w,k));zb=np.full((h,w),-1e9);tri=np.full((h,w),-1)
    for f in range(F.shape[0]):
        a,b,c=F[f];x0,y0,x1,y1,x2,y2=X[a],Y[a],X[b],Y[b],X[c],Y[c]
        D=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(D)<1e-12: continue
        for yy in range(max(0,int(np.floor(min(y0,y1,y2)))-1),min(h,int(np.ceil(max(y0,y1,y2)))+1)):
            for xx in range(max(0,int(np.floor(min(x0,x1,x2)))-1),min(w,int(np.ceil(max(x0,x1,x2)))+1)):
                px=xx+.5-x0;py=yy+.5-y0
                u=(px*(y2-y0)-(x2-x0)*py)/D;v=((x1-x0)*py-px*(y1-y0))/D
                if u<-pad or v<-pad or u+v>1+pad: continue
                z=Z[a]+u*(Z[b]-Z[a])+v*(Z[c]-Z[a])
                inside=u>=0 and v>=0 and u+v<=1
                if not inside: z-=1e3
                if z<=zb[yy,xx]: continue
                zb[yy,xx]=z;tri[yy,xx]=f
                for q in range(k): out[yy,xx,q]=A[a,q]+u*(A[b,q]-A[a,q])+v*(A[c,q]-A[a,q])
    return out,zb,tri
from scipy import ndimage as N
from scipy.spatial import cKDTree
S=2048;T=np.array(Image.open(M+'spirit.webp').convert('RGB')).astype(float)
ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
AT=np.c_[P,NN,(SW*((SI>=2)&(SI<=4))).sum(1)]
o,z,t=raster(UV[:,0]*S,UV[:,1]*S,np.zeros(n),F,AT,S,S,.25)
ok=t>=0;pos=o[...,:3];nor=o[...,3:6];hood=np.clip(o[...,6],0,1)*ok
C=np.array([-.03,.17,-.01])
def unit(p): 
    q=p-C;return q/np.maximum(np.linalg.norm(q,axis=-1,keepdims=True),1e-6)
U=unit(pos);out=(U*nor).sum(-1)/np.maximum(np.linalg.norm(nor,axis=-1),1e-6)
H=ok&(hood>.5);outer=H&(out>.15);inner=H&(out<-.05)
src=outer&(pos[...,0]>C[0]-.01)&~((T[...,0]>=T[...,1]-3)&(T@np.array([.3,.59,.11])<150));tree=cKDTree(U[src][::2]);col=T[src][::2]
sel=outer&(U[...,0]<.25);q=U[sel].copy();q[:,0]=np.abs(q[:,0])
d,i=tree.query(q,k=8,workers=-1);w=1/(d+.004)**2;mc=(col[i]*w[...,None]).sum(1)/w.sum(1)[:,None];print('dir dist',np.percentile(d[:,0],[50,95,100]))
rim,_=cKDTree(pos[inner][::4]).query(pos[sel],workers=-1)
a=ss(.16,-.16,U[sel][:,0])*ss(.004,.03,rim)*ss(-.8,-.4,U[sel][:,2])*ss(.15,.4,out[sel])*(1-ss(.30,.36,pos[sel][:,1]))*.92
L0=N.gaussian_filter(T@np.array([.3,.59,.11]),6)[sel];a*=ss(128,172,L0)
g=np.zeros((S,S));g[sel]=a;m=np.zeros((S,S));m[H]=1
g=N.gaussian_filter(g,4)/np.maximum(N.gaussian_filter(m,4),1e-3)*m
new=T.copy();new[sel]=T[sel]*(1-g[sel][:,None])+mc*g[sel][:,None]
so=outer;r2,_=cKDTree(pos[inner][::4]).query(pos[so],workers=-1);L1=N.gaussian_filter(new@np.array([.3,.59,.11]),3)[so]
k=(ss(.008,.075,r2)*ss(120,185,L1)*(1-ss(.36,.40,pos[so][:,1])))[:,None];new[so]*=1-k*(1-np.array([.66,.84,.72]))
ii=N.distance_transform_edt(~ok,return_distances=False,return_indices=True);new[~ok]=new[ii[0][~ok],ii[1][~ok]]
Image.fromarray(new.clip(0,255).astype('uint8')).save(M+'spirit.webp',quality=92,method=6)
