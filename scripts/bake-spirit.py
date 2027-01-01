# spirit-h35.glb -> spirit.bin/json + spirit.webp : lighter mesh, eyes painted out, skeleton and skin weights
# Run inside assets/spirit: python ../../scripts/bake-spirit.py  (pip install bpy numpy scipy pillow)
import bpy,numpy as np,json,sys,io
from scipy import sparse;from scipy.sparse.csgraph import dijkstra,connected_components
from scipy import ndimage as N
from PIL import Image
TRIS=int(sys.argv[1]) if len(sys.argv)>1 else 60000
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath='spirit-h35.glb')
o=[x for x in bpy.data.objects if x.type=='MESH'][0];bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-6);bpy.ops.object.mode_set(mode='OBJECT')
n=len(o.data.polygons);m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,TRIS/n);m.use_collapse_triangulate=True;bpy.ops.object.modifier_apply(modifier='d')
me=o.data;me.calc_loop_triangles();nv=len(me.vertices)
P=np.empty(nv*3);me.vertices.foreach_get('co',P);P=P.reshape(-1,3)
M=np.array(o.matrix_world);P=P@M[:3,:3].T+M[:3,3]
# blender (x,y,z-up) from gltf (x,y,z): bx=gx, by=-gz, bz=gy ; wanted: right=-gz, up=gy, front=gx
P=np.stack([P[:,1],P[:,2],P[:,0]],1)
NL=np.empty(len(me.loops)*3);me.corner_normals.foreach_get('vector',NL);NL=NL.reshape(-1,3)@M[:3,:3].T;NL=np.stack([NL[:,1],NL[:,2],NL[:,0]],1)
T=np.empty(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('loops',T)
LV=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',LV)
UV=np.empty(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',UV);UV=UV.reshape(-1,2)
F=LV[T].reshape(-1,3);print('verts',nv,'tris',len(F),P.min(0),P.max(0))
# orientation check
c=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);print('winding ok',(np.einsum('ij,ij->i',c,NL[T].reshape(-1,3,3).mean(1))>0).mean())
# weights ------------------------------------------------
e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);d=np.linalg.norm(P[e[:,0]]-P[e[:,1]],axis=1)+1e-7
G=sparse.coo_matrix((d,(e[:,0],e[:,1])),(nv,nv)).tocsr();G=G.maximum(G.T);nc,lab=connected_components(G);print('components',nc,np.bincount(lab)[:8])
A=(G>0).astype(float)
def near(p): return int(np.argmin(np.linalg.norm(P-np.array(p),axis=1)))
def geo(ids): return dijkstra(G,indices=ids,min_only=True)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
x,y,z=P.T
hl=int(np.argmin(np.where((y<-.03)&(y>-.2),x,9)));hr=int(np.argmax(np.where((y<-.03)&(y>-.2),x,-9)));print('hands',P[hl],P[hr])
B=[('root',-1,(-.02,-.16,0)),('chest',0,(-.02,-.06,0)),('head',1,(-.03,.05,0)),
 ('hood1',2,(.085,.29,-.02)),('hood2',3,(.155,.385,-.02)),('sprout',4,(.19,.42,-.02)),
 ('armL',1,(-.085,-.02,.0)),('handL',6,(-.165,-.09,.01)),('armR',1,(.035,-.02,.0)),('handR',8,(.14,-.10,.01)),
 ('tail1',0,(.02,-.25,0)),('tail2',10,(.06,-.31,0)),('tail3',11,(.035,-.375,0)),('tail4',12,(-.02,-.425,0)),('tail5',13,(-.015,-.475,0))]
K=8
for i in range(K):
  a=2*np.pi*i/K;B.append((f'leaf{i}a',1,(-.02+.05*np.sin(a),-.10,.045*np.cos(a))));B.append((f'leaf{i}b',len(B)-1,(-.02+.095*np.sin(a),-.19,.08*np.cos(a))))
ix={b[0]:i for i,b in enumerate(B)};W=np.zeros((nv,len(B)))
gl,gr=geo([hl]),geo([hr]);print('geo to chest L/R',gl[near((-.02,-.1,.06))],gr[near((-.02,-.1,.06))])
ax=-.02+np.interp(-y,[.0,.2,.25,.31,.375,.425,.475,.5],[0,0.01,.04,.08,.055,0,.005,.03])
head=ss(.035,.07,y)*(1-ss(.06,.0,y))
hg=geo([near((.19,.45,-.02))]);print('geo sprout->neck',hg[near((-.03,.06,.05))])
aL=(1-ss(.25,.37,gl))*ss(-.045,-.085,x);aR=(1-ss(.25,.37,gr))*ss(.0,.04,x)
keep=(1-ss(-.05,-.012,y))*ss(-.21,-.18,y);aL*=(1-head)*keep;aR*=(1-head)*keep;rest=1-head-aL-aR
handL=ss(-.135,-.175,x);handR=ss(.115,.155,x)
W[:,ix['armL']]=aL*(1-handL);W[:,ix['handL']]=aL*handL;W[:,ix['armR']]=aR*(1-handR);W[:,ix['handR']]=aR*handR
t=(x-.02)*.6+(y-.2)*.8 # along the pointed hood
h1=ss(.075,.16,t)*ss(.2,.28,y);h2=ss(.20,.245,t);h3=ss(.40,.435,y)*ss(.14,.17,x)
W[:,ix['head']]=head*(1-h1);W[:,ix['hood1']]=head*h1*(1-h2);W[:,ix['hood2']]=head*h1*h2*(1-h3);W[:,ix['sprout']]=head*h1*h2*h3
# lower body : tail by height, leaves by radius and height
tl=ss(-.20,-.28,y);r=np.hypot(x-(-.02+np.where(y<-.2,.0,0)),z*1.15)
leaf=ss(-.05,-.15,y)*ss(.035,.085,r)*(1-ss(-.255,-.30,y))*(1-tl*.35)
body=rest*(1-leaf);lw=rest*leaf
ch=ss(-.15,-.07,y)
W[:,ix['chest']]+=body*ch;low=body*(1-ch)
ys=[-.22,-.285,-.345,-.405,-.455];nm=['tail1','tail2','tail3','tail4','tail5'];prev=np.ones(nv);s=[ss(a+.035,a-.035,y) for a in ys]
W[:,ix['root']]+=low*(1-s[0])
for i in range(5): W[:,ix[nm[i]]]+=low*s[i]*(1-(s[i+1] if i<4 else 0))
an=(np.arctan2(x+.02,z)%(2*np.pi))/(2*np.pi)*K;i0=np.floor(an).astype(int)%K;f=an-np.floor(an);lb=ss(-.13,-.20,y)
for q,w in((i0,1-f),((i0+1)%K,f)):
  for k in range(K):
    mk=q==k;W[mk,ix[f'leaf{k}a']]+=(lw*w*(1-lb))[mk];W[mk,ix[f'leaf{k}b']]+=(lw*w*lb)[mk]
deg=np.asarray(A.sum(1)).ravel();L=sparse.diags(1/np.maximum(deg,1))@A
for _ in range(14): W=.45*W+.55*(L@W)
W/=W.sum(1,keepdims=True);SI=np.argsort(-W,1)[:,:4];SW=np.take_along_axis(W,SI,1);print('lost by top4',float((1-SW.sum(1)).max()),float((1-SW.sum(1)).mean()));SW/=SW.sum(1,keepdims=True)
# texture: paint the eyes out --------------------------------
g=open('spirit-h35.glb','rb').read();jl=int.from_bytes(g[12:16],'little');J=json.loads(g[20:20+jl]);bv=J['bufferViews'][J['images'][J['textures'][J['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]['bufferView']];of=28+jl+bv.get('byteOffset',0)
im=np.array(Image.open(io.BytesIO(g[of:of+bv['byteLength']])).convert('RGB')).astype(float);S=im.shape[0];print('tex',im.shape)
tuv=UV[T].reshape(-1,3,2);ce=P[F].mean(1);fn=NL[T].reshape(-1,3,3).mean(1)
face=(ce[:,0]>-.155)&(ce[:,0]<.10)&(ce[:,1]>.06)&(ce[:,1]<.27)&((fn[:,2]>.2)|((ce[:,2]>.02)&(np.minimum(np.hypot(ce[:,0]+.074,ce[:,1]-.193),np.hypot(ce[:,0]-.0149,ce[:,1]-.163))<.045)))
px=np.stack([tuv[...,0]*S,(1-tuv[...,1])*S],-1)
pos=np.full((S,S,3),np.nan,np.float32)
for i in np.where(face)[0]:
  q=px[i];lo=np.floor(q.min(0)-1).astype(int).clip(0,S-1);hi=np.ceil(q.max(0)+1).astype(int).clip(0,S-1)
  Y,X=np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1];a,b,c2=q;D=(b[0]-a[0])*(c2[1]-a[1])-(c2[0]-a[0])*(b[1]-a[1])
  if abs(D)<1e-9: continue
  u=((X+.5-a[0])*(c2[1]-a[1])-(c2[0]-a[0])*(Y+.5-a[1]))/D;v=((b[0]-a[0])*(Y+.5-a[1])-(X+.5-a[0])*(b[1]-a[1]))/D;k=(u>-.1)&(v>-.1)&(u+v<1.1)
  p3=P[F[i]];pos[Y[k],X[k]]=(p3[0]+u[k][:,None]*(p3[1]-p3[0])+v[k][:,None]*(p3[2]-p3[0]))
ok=~np.isnan(pos[...,0]);lum=im.mean(-1);cand=ok&(im[...,0]>200)&(im[...,2]<im[...,0]-25)
pp=pos[cand];
eyes=[]
for x0,y0 in((-.0725,.19),(.0142,.162)):
  kk=(np.hypot(pp[:,0]-x0,(pp[:,1]-y0)*.6)<.03);q=pp[kk];eyes.append([*np.median(q,0).tolist(),float(np.ptp(np.percentile(q[:,0],[3,97]))/2),float(np.ptp(np.percentile(q[:,1],[3,97]))/2)]);print('eye',kk.sum(),eyes[-1])
EE=np.array(eyes);yy=pos[...,1];xx=pos[...,0]
de=np.minimum(*[np.hypot((xx-E[0])/E[3],(yy-E[1])/E[4]) for E in eyes]);de[~ok]=99
zf=EE[:,2].mean();ring=ok&(de>3.2)&(de<5)&(lum<115)&(abs(pos[...,2]-zf)<.05)
Q=np.c_[np.ones(ring.sum()),xx[ring],yy[ring],xx[ring]**2,yy[ring]**2];co,*_=np.linalg.lstsq(Q,im[ring],rcond=None)
hit=ok&(de<4.4)&(abs(pos[...,2]-zf)<.06);xh,yh=xx[hit],yy[hit];fill=(np.c_[np.ones(len(xh)),xh,yh,xh**2,yh**2]@co).clip(40,110);w=(1-ss(3.0,4.4,de[hit]))[:,None]
# only darken; keeps painted hood edges that are not part of the glow
fl=fill.mean(1);edge=(lum[hit]>fl+35)&(de[hit]>3.0);w[edge]=0;im[hit]=im[hit]*(1-w)+fill*w;print('ring',ring.sum(),'fill',fill.mean(0))
fm=np.zeros((S,S),bool);fm[hit]=de[hit]<3.0
grow=N.binary_dilation(fm,iterations=7)&~ok;ii=N.distance_transform_edt(~fm,return_distances=False,return_indices=True);im[grow]=im[ii[0][grow],ii[1][grow]]
Image.fromarray(im.astype('uint8')).resize((2048,2048),Image.LANCZOS).save('../../avatars/spirit/model/spirit.webp',quality=92,method=6)
# export: split corners by uv+normal
key=np.c_[LV[T],np.round(UV[T]*65535).astype(int),np.round(NL[T]*40).astype(int)];uq,fi,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();l=T[fi];v=LV[l];n=len(v);idx=inv.astype('<u4');print('out verts',n)
nn=NL[l];nn/=np.linalg.norm(nn,axis=1,keepdims=True)
wq=np.round(SW[v]*255).astype(int);wq[:,0]+=255-wq.sum(1)
parts=[('position',P[v].astype('<f4')),('normal',np.c_[np.round(nn*127),np.zeros(n)].astype('i1')),('uv',np.round(np.c_[UV[l][:,0],1-UV[l][:,1]].clip(0,1)*65535).astype('<u2')),('skinIndex',SI[v].astype('u1')),('skinWeight',wq.astype('u1')),('index',idx)]
off=0;lay={};out=b''
for k,a in parts: lay[k]=[off,int(a.size)];out+=a.tobytes();off=len(out)
open('../../avatars/spirit/model/spirit.bin','wb').write(out);json.dump({'count':n,'layout':lay,'bones':[[b[0],b[1],list(b[2])] for b in B],'eyes':eyes},open('../../avatars/spirit/model/spirit.json','w'));print(len(out)//1024,'KB')
