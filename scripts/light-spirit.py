# spirit.bin -> spirit.bin : how much of the light in the chest reaches every point through the petals, kept in the spare 4th byte of the normals
# Run after bake-spirit.py, inside assets/spirit: python ../../scripts/light-spirit.py  (pip install numba numpy)
import numpy as np,json
from numba import njit,prange
M='../../avatars/spirit/model/';J=json.load(open(M+'spirit.json'));b=bytearray(open(M+'spirit.bin','rb').read());L=J['layout'];n=J['count']
P=np.frombuffer(b,'<f4',n*3,L['position'][0]).reshape(-1,3).astype(np.float64);F=np.frombuffer(b,'<u4',L['index'][1],L['index'][0]).reshape(-1,3).astype(np.int64)
uq,first,inv=np.unique(np.round(P*1e5).astype(int),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();Q=P[first];G=inv[F]
HEART=np.array([-.02,-.065,-.005]);KEEP=.66
rng=np.random.default_rng(7);S=rng.normal(size=(9,3));S=HEART+S/np.linalg.norm(S,axis=1)[:,None]*.028
@njit(parallel=True,fastmath=True)
def layers(Q,G,o):
    out=np.zeros(len(Q))
    for i in prange(len(Q)):
        d0,d1,d2=Q[i,0]-o[0],Q[i,1]-o[1],Q[i,2]-o[2];hits=0
        for f in range(len(G)):
            a,b,c=G[f]
            if a==i or b==i or c==i: continue
            e0,e1,e2=Q[b,0]-Q[a,0],Q[b,1]-Q[a,1],Q[b,2]-Q[a,2];g0,g1,g2=Q[c,0]-Q[a,0],Q[c,1]-Q[a,1],Q[c,2]-Q[a,2]
            h0,h1,h2=d1*g2-d2*g1,d2*g0-d0*g2,d0*g1-d1*g0;det=e0*h0+e1*h1+e2*h2
            if abs(det)<1e-14: continue
            s0,s1,s2=o[0]-Q[a,0],o[1]-Q[a,1],o[2]-Q[a,2];u=(s0*h0+s1*h1+s2*h2)/det
            if u<0 or u>1: continue
            q0,q1,q2=s1*e2-s2*e1,s2*e0-s0*e2,s0*e1-s1*e0;v=(d0*q0+d1*q1+d2*q2)/det
            if v<0 or u+v>1: continue
            t=(g0*q0+g1*q1+g2*q2)/det
            if t>0 and t<.985: hits+=1
        out[i]=hits
    return out
H=np.stack([layers(Q,G,o) for o in S]);print('layers',np.percentile(H,[5,25,50,75,95]))
near=np.linalg.norm(Q-HEART,axis=1)<.16;print('near',np.percentile(H[:,near],[5,25,50,75,95]))
T=(KEEP**H).mean(0)
e=np.concatenate([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);deg=np.bincount(e[:,0],minlength=len(Q))
for _ in range(3): T=.5*T+.5*np.bincount(e[:,0],T[e[:,1]],len(Q))/np.maximum(deg,1)
N=np.frombuffer(b,'i1',n*4,L['normal'][0]).reshape(-1,4).copy();N[:,3]=np.round(T[inv]*127);b[L['normal'][0]:L['normal'][0]+n*4]=N.tobytes()
open(M+'spirit.bin','wb').write(bytes(b));print('light',np.percentile(T[near],[5,25,50,75,95]))
