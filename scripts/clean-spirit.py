# spirit.webp -> spirit.webp : the dark of the face that the generator spilled onto the hood lining is painted over, up to the real crease in the mesh
# Run once, after paint-spirit.py, inside assets/spirit: python ../../scripts/clean-spirit.py  (pip install numba numpy scipy pillow)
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
ss=lambda a,b,x:(lambda k:k*k*(3-2*k))(np.clip((x-a)/(b-a),0,1))
cx,cy=-.03,.165
# grow over the mesh: smooth front facing surface from the middle of the face
uq,first,inv=np.unique(np.round(P*1e5).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();Q=P[first];G=inv[F]
fn=np.cross(Q[G[:,1]]-Q[G[:,0]],Q[G[:,2]]-Q[G[:,0]]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12)
E=np.sort(np.concatenate([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]),1);fi=np.tile(np.arange(len(G)),3);o=np.lexsort((E[:,1],E[:,0]));E=E[o];fi=fi[o]
same=(E[1:]==E[:-1]).all(1);a,b=fi[:-1][same],fi[1:][same]
mid=Q[G].mean(1);concave=((mid[b]-mid[a])*fn[a]).sum(1);ang=(fn[a]*fn[b]).sum(1)
import scipy.sparse as sp
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
seed=np.argmin(np.where(fn[:,2]>.8,np.linalg.norm(mid-[cx,.14,.1],axis=1),9))
ok=(ang>.9)|(concave<0);nc,l=connected_components(sp.coo_matrix((np.ones(ok.sum()),(a[ok],b[ok])),(len(G),)*2),directed=False);m=l==l[seed];assert 1000<m.sum()<2000
S=2048;T=np.array(Image.open(M+'spirit.webp').convert('RGB')).astype(float)
o,z,t=raster(UV[:,0]*S,UV[:,1]*S,np.zeros(n),F,np.c_[P,NN],S,S,.25);ok=t>=0;pos=o[...,:3];nor=o[...,3:6]
lum=T@np.array([.3,.59,.11]);face=ok&m[t]
U=pos-np.array([cx,.17,-.01]);inside=ok&~face&((U*nor).sum(-1)<.2*np.linalg.norm(U,axis=-1))&(pos[...,1]>.045)&(np.linalg.norm(U,axis=-1)<.24)
cand=ok&~face&(pos[...,0]<.1)&(pos[...,0]>-.17)&(pos[...,1]>.085)&(pos[...,1]<.28)&(pos[...,2]>-.02)&(pos[...,2]<.1);near0=np.zeros_like(ok);near0[cand]=cKDTree(pos[face][::3]).query(pos[cand])[0]<.02;inside|=near0;print('added',(near0).sum())
# sockets left out of the flood are face too
ft=cKDTree(pos[face][::3]);df,_=ft.query(pos[inside]);soc=np.zeros_like(ok);soc[inside]=(df<.004)&(nor[inside][:,2]>.45)&(np.hypot(pos[inside][:,0]-cx,pos[inside][:,1]-.165)<.07);near_eye=((np.hypot(pos[...,0]-.0142,pos[...,1]-.162)<.032)|(np.hypot(pos[...,0]+.0725,(pos[...,1]-.19)*.6)<.018))&inside;soc|=near_eye;face|=soc;inside&=~soc
rim=np.full((S,S),9.);rim[inside]=ft.query(pos[inside])[0]
left=(pos[...,1]>.12)&(pos[...,0]<cx-.02+(.3-pos[...,1])*1.1);bad=inside&(left|((pos[...,1]>.085)&(rim<.028)))&(lum<128)&(T[...,0]>=T[...,1]-3);print("bad",bad.sum())
bt=cKDTree(pos[bad]);db,_=bt.query(pos[inside]);near=np.zeros_like(ok);near[inside]=db<.012
good=inside&~near&(lum>135);gt=cKDTree(pos[good][::5]);gc=T[good][::5]
d,i=gt.query(pos[near],k=60,workers=-1);w=np.exp(-((d-d[:,:1])/.012)**2);fill=(gc[i]*w[...,None]).sum(1)/w.sum(1)[:,None]
# darker towards the face, like the clean side of the hood
new=T.copy();dd=ft.query(pos[near])[0];wb=(1-ss(.004,.012,bt.query(pos[near])[0]))[:,None];new[near]=T[near]*(1-wb)+wb*fill*(1-.14*(1-ss(0,.03,dd)))[:,None]
db,_=bt.query(pos[inside]);soft=np.zeros_like(ok);soft[inside]=db<.03;around=np.zeros_like(ok);around[inside]=db<.045
st=cKDTree(pos[around][::6]);sc=new[around][::6];d,i=st.query(pos[soft],k=90,workers=-1);w=np.exp(-(d/.006)**2);av=(sc[i]*w[...,None]).sum(1)/np.maximum(w.sum(1),1e-9)[:,None]
k=(1-ss(.014,.03,bt.query(pos[soft])[0]))[:,None];new[soft]=new[soft]*(1-k)+av*k
lf=face&(lum>150);dt=cKDTree(pos[face&(lum<125)][::3]);dc=T[face&(lum<125)][::3];_,i=dt.query(pos[lf],k=12);new[lf]=dc[i].mean(1)
ii=N.distance_transform_edt(~ok,return_distances=False,return_indices=True);new[~ok]=new[ii[0][~ok],ii[1][~ok]]
Image.fromarray(new.clip(0,255).astype('uint8')).save(M+'spirit.webp',quality=92,method=6);print('near',near.sum(),'face light',lf.sum())
