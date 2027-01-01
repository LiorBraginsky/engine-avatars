# python3 parts2.py, in this folder: parts from parts.py, corrected and packed into avatars/mage/art.ts
import pickle,json,base64,numpy as np
from parts import P,PAL,L,poly,box,C,diff,draw,png,head_m,X,Y,DK,PL,DP,I
from scipy import ndimage as nd
SK=[C(c) for c in ('fedfb4','f9b995','efaa8a','e49479')];BE=[C(c) for c in ('efd9ae','edd2a5','bf9d7d','ceae8a','fbebcb','fdfbfa')]
LT,OR,RD=C('fedfb4'),C('e49479'),C('c17664')
# torso without boots
t=P['torso'];t[(Y>=106)&np.isin(t,BE)]=0
t[box(58,106,63,109)&(t!=DK)&(t!=DP)]=0; t[(Y>=108)&(X>=57)&(X<=63)]=0
t[(Y>=109)&box(50,109,56,109)]=0
# arm without the staff
a=P['armL'];a[(Y<80)&(X<37)]=0;a[(Y>89)&(X<38)]=0
z=box(57,68,76,76)&(t==0);t[z]=DP
st=P['star'];P['star']=np.where(nd.binary_fill_holes(st>0)&(st==0),C('f9c15c'),st)
def clean(v,n=3):
  v=v.copy()
  for _ in range(n):
    m=(v>0).astype(int);k=nd.convolve(m,[[0,1,0],[1,0,1],[0,1,0]],mode='constant');v[(m>0)&(k<2)]=0
  return v
for n_ in('head','torso','armL','armR_low','armR_hat','star'):P[n_]=clean(P[n_])
t=P['torso']
# ---- faces
IR=[C(c) for c in ('274456','2a495b','336a73','5ac2b9')];W=C('fdfbfa')
ONE=[(47,55,51,60,1)];TWO=[(47,54,51,60,1),(64,73,51,60,-1)];IDL=[(46,52,47,55,1),(62,70,47,57,-1)];EDG=[(62,69,56,64,1)]
def eyes(h,boxes,look=(0,0),lid=0):
  """lid 0 open, 1 half, 2 closed, 3 squeezed. The upper lash keeps its own curve when it drops, so the eye keeps the angle of the face."""
  o=h.copy();h=h.copy()
  for x0,x1,y0,y1,side in boxes:
    skin=lambda y:(o[y,x1+1] if side>0 else o[y,x0-1]) if (o[y,x1+1] if side>0 else o[y,x0-1]) in SK else LT
    iris=np.zeros(o.shape,bool);iris[y0:y1+1,x0:x1+1]=np.isin(o[y0:y1+1,x0:x1+1],IR)
    hi=(o==W)&(nd.convolve(iris.astype(int),np.ones((3,3)),mode='constant')>=5)&box(x0,y0,x1,y1);iris|=hi
    wh=box(x0,y0,x1,y1)&np.isin(o,[W,C('edd2a5'),C('ceae8a'),C('bf9d7d'),C('efd9ae'),C('fbebcb')])
    if look!=(0,0):
      h[iris]=W;ok=iris|wh
      for y,x in zip(*np.nonzero(iris)):
        yy,xx=y+look[1],x+look[0]
        if ok[yy,xx]:h[yy,xx]=o[y,x]
    if lid==0:continue
    if lid==1:
      g=h.copy()
      for x in range(x0,x1+1):
        ys=[y for y in range(y0,y1+1) if o[y,x]==DK]
        if not ys:continue
        t=ys[0];n=1
        while t+n<=y1 and o[t+n,x]==DK:n+=1
        n=min(n,2);bot=max([y for y in range(y0,y1+1) if iris[y,x] or wh[y,x] or o[y,x]==DK])
        for y in range(t,min(t+3,bot+1)):h[y,x]=skin(y)
        for y in range(t+3,min(t+3+n,bot+1)):h[y,x]=DK
      continue
    for y in range(y0,y1+1):
      for x in range(x0,x1+1):
        if iris[y,x] or wh[y,x] or o[y,x]==DK:h[y,x]=skin(y)
    w_=x1-x0;yb=y1-2
    if lid==2:
      for x in range(x0,x1+1):
        e_=min(x-x0,x1-x);h[yb-(2 if e_==0 else 1 if e_==1 else 0),x]=DK
    else:
      for i,(dx,dy) in enumerate(((0,-4),(1,-4),(2,-3),(3,-3),(4,-2),(5,-2),(4,-1),(3,-1),(2,0),(1,0),(0,1))):h[yb+dy,(x0+1+dx) if side>0 else (x1-1-dx)]=DK
  return h
def mouth(h,x,y,rows,wipe):
  h=h.copy();h[wipe]=LT
  for j,r in enumerate(rows):
    for i,c in enumerate(r):
      if c!='.':h[y+j,x+i]={'r':RD,'d':C('a65955'),'p':OR,'k':C('633136')}[c]
  return h
H=P['head'];MB=box(55,63,64,67)
OPEN=['dddddd','.dppd.','..dd..'];LIT_=['.rddr.','..rr..']
P['head']=H;P['head_blink']=eyes(H,ONE,lid=2);P['head_half']=eyes(H,ONE,lid=1);P['head_left']=eyes(H,ONE,(-1,0))
P['head_down']=eyes(H,ONE,(0,1),1);P['head_mut']=mouth(eyes(H,ONE,(0,1),1),57,64,LIT_,MB)
P['head_wow']=mouth(eyes(H,ONE,(-1,-1)),57,64,OPEN,MB);P['head_up']=mouth(eyes(H,ONE,(-1,-1)),57,65,['rrr'],MB)
P['head_mute']=mouth(eyes(H,ONE,lid=3),57,65,['rrrr'],MB);P['head_ear']=mouth(H,57,65,['rrr'],MB)
# two open eyes: the hat is pushed back
sp=L['speaking'];T=np.where(((Y<=66)&~((X<38)&(Y>=57)))|box(47,67,76,70)|box(57,71,68,73),sp,0)
bad=(X<45)&(Y>44)&(T>0)&~np.isin(T,[PL,DP,DK,C('9a5276')]);T[bad]=DP
hd=(Y>=66)&(X>=75)&np.isin(T,[PL,DP,DK]);T[hd]=0;T=clean(T)
TB=box(55,62,65,68);sm=['r....r','.rrrr.']
P['two']=mouth(T,57,64,sm,TB);P['two_blink']=eyes(P['two'],TWO,lid=2);P['two_left']=eyes(P['two'],TWO,(-1,0))
P['two_talk1']=T;P['two_talk2']=mouth(T,57,64,['.dddd.','..pp..'],TB);P['two_talk3']=mouth(T,57,63,['.dddd.','dkkkkd','dkppkd','.dddd.'],TB)
P['two_talkb']=eyes(T,TWO,lid=2)
# ---- arms for listening, thinking, mute
bodyh=draw(t,H)
P['armL_up']=clean(diff(L['listening'],bodyh,box(33,52,52,88)))
th=L['thinking'];cb=np.where((Y>=67)&(Y<=109),th,0);cb[head_m&~box(50,67,59,79)]=0
cb[(Y>=106)&np.isin(cb,BE)]=0;cb[(Y>=108)&(X>=57)&(X<=63)]=0;cb[box(52,68,78,75)&(cb==0)]=DP
P['chin']=clean(cb);P['chinhand']=np.where(box(49,67,59,79)&np.isin(th,SK+[C('633136'),C('a65955'),C('86493e')]),th,0)
# ---- brown boots
BR={C(k):C(v) for k,v in {'efd9ae':'86493e','edd2a5':'86493e','bf9d7d':'633136','ceae8a':'633136','fbebcb':'b76b42','fdfbfa':'b76b42','a65955':'3b2132','c17664':'3b2132','fedfb4':'b76b42'}.items()}
def brown(v,m):
  v=v.copy()
  for k,c in BR.items():v[m&(v==k)]=c
  return v
# ---- idle: sits and looks at the stars
q=L['idle'];bl=box(33,97,48,111);br_=box(54,103,69,116)
leg=lambda m:np.where(m&(np.isin(q,BE)|(q==DK)|(q==C('a65955'))|(q==C('c17664'))),q,0)
body=q.copy();lb=leg(bl&~((X>=48)&(Y>99)));rb=leg(br_&~((Y<105)&(X>65)))
body[lb>0]=0;body[rb>0]=0;body=clean(body)
P['idle']=body;P['idleL']=clean(brown(lb,Y>0));P['idleR']=clean(brown(rb,Y>0))
ib=np.where(box(43,36,76,69),body,0)
for n_,kw in(('blink',dict(lid=2)),('half',dict(lid=1)),('left',dict(look=(-1,0)))):
  e_=eyes(body,IDL,**kw);P['idle_'+n_]=np.where(box(44,44,72,60),e_,0)
# ---- seated
w=L['working'];s=np.where(Y>=67,w,0)
s[head_m]=0;s[(X<51)&(Y<99)]=0;s[(X<57)&(Y>=82)&(Y<99)]=0
s[box(52,82,58,92)&~np.isin(w,[C('e7a958'),C('336a73')])]=PL;s[82:93,51]=DK;s[93:99,52:57]=PL
hand=np.where(box(65,89,77,94)&np.isin(w,SK+[C('a65955'),RD,C('633136')]),w,0)
s[(Y>=89)&(Y<=101)&(X<76)&(X>56)]=np.where(Y<93,np.where(np.isin(w,[PL,DP,DK,C('336a73'),C('2a495b'),C('e7a958'),C('b76b42')]),w,PL),DP)[(Y>=89)&(Y<=101)&(X<76)&(X>56)]
s[(Y>=99)&(Y<104)&(X<80)&np.isin(s,BE+SK+[RD,C('a65955'),C('86493e'),C('633136')])]=DK
lap=box(52,92,75,101)&(s==DP);s[lap]=PL;s[(X<40)&(Y>=98)&(Y<103)]=0
zz=box(52,66,82,75)&(s==0)&(Y>66);s[zz]=DP;P['seat']=clean(brown(s,box(38,103,72,118)))
k=np.zeros_like(s)
cov=poly([(28,98),(37,91),(77,91),(81,97),(79,100),(56,104),(31,101)])
k[cov]=C('86493e');ed=cov&~nd.binary_erosion(cov);k[ed]=DK
th=poly([(31,96),(55,99),(57,99),(77,96),(77,98),(56,102),(31,99)]);k[th]=C('ceae8a');
for x in range(33,77):
  k[int(98+ (x-31)*3/25) if x<56 else int(101-(x-56)*3/21)-0,x]=C('bf9d7d')
lp=poly([(31,96),(39,91),(54,91),(56,93),(56,99)]);rp=poly([(57,93),(59,91),(74,91),(77,96),(57,99)])
k[lp]=C('fbebcb');k[rp]=C('fbebcb');k[rp&(Y>95)]=C('efd9ae');k[lp&(X>52)]=C('efd9ae')
k[92:100,56]=C('bf9d7d');k[91:93,55]=C('ceae8a')
for y,x0,x1 in((93,60,64),(95,60,65),(97,60,70)):
  for x in range(x0,x1+1):
    if x%4!=3:k[y,x]=C('ceae8a')
P['book']=k;P['handR']=hand
# ---- edge pose
e=L['edge'];g=np.where(box(98,58,105,71),e,0);g[np.isin(g,[PL,DP,DK,C('763c5e') if 'x'=='y' else DP])]=0
g[(Y<60)&(X<98)]=0
P['grip']=clean(g)
E=np.where(X<=101,e,0);E[box(97,58,101,71)]=DP
for y in range(60,72):E[y,97:102]=np.where(y<61,0,np.where(y==61,DK,np.where((np.arange(97,102)+y)%9<6,PL,DP)))
staffz=poly([(40,70),(54,70),(56,80),(79,118),(74,119),(62,98),(54,98),(44,86)])
eh=E.copy()
P['edge']=E;E[box(77,108,93,119)&(E!=C('3b2132'))&(E!=C('86493e'))|box(79,108,93,119)]=0
P['edge']=clean(E);E=P['edge']
P['edge_blink']=eyes(E,EDG,lid=2);P['edge_half']=eyes(E,EDG,lid=1);P['edge_left']=eyes(E,EDG,(-1,0))
# ---- boots
SIDE='''.....occcco
.....ohmmso
...ooohmmso
.oohhhmmmso
ohhhmmmmmso
ommmmmmmsso
ottttttttto
.oooo..oooo'''
FRONT='''..occccco.
..ohmmmso.
.oohmmmso.
.ohhmmmsso
ohhhmmmmso
ommmmmmsso
otttttttto
.oooooooo.'''
mp=dict(o=DK,c=C('e7a958'),h=C('b76b42'),m=C('86493e'),s=C('633136'),t=C('ceae8a'))
def spr(r,w=14,h=14,tilt=0):
  rows=r.split('\n');a=np.zeros((h,w),int)
  for y,q_ in enumerate(rows):
    for x,c in enumerate(q_):
      if c in mp:
        dy=-int(round((10-x)*.4)) if tilt<0 else -int(round(x*.45)) if tilt>0 else 0
        a[h-8+y+dy,x]=mp[c]
  return a
P['boot_flat']=spr(SIDE);P['boot_heel']=spr(SIDE,tilt=-1);P['boot_toe']=spr(SIDE,tilt=1);P['boot_front']=spr(FRONT)
q=np.zeros((20,13),int)
for y in range(20):
  c=3+round(y*.33);wd=[0,1,1,2,2,2,2,2,2,2,2,2,1,1,0,-1,-1,-1,-1,-1][y]
  if wd<0:q[y,c]=C('ceae8a');continue
  q[y,c]=C('bf9d7d')
  for i in range(1,wd+1):q[y,c-i]=C('efd9ae');q[y,c+i]=C('fbebcb')
  q[y,c-wd-1]=C('a65955');q[y,c+wd+1]=C('a65955')
q[6,7]=q[9,8]=C('a65955');P['quill']=q
# export
out={}
for n,v in P.items():
  ys,xs=np.nonzero(v);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
  if v.shape[0]<100:y0=x0=0;y1,x1=v.shape
  c=v[y0:y1,x0:x1].astype(np.uint8);r=[];f=c.ravel();i=0
  while i<len(f):
    j=i
    while j<len(f) and f[j]==f[i] and j-i<255:j+=1
    r+=[j-i,int(f[i])];i=j
  out[n]=[int(x0),int(y0),int(x1-x0),int(y1-y0),base64.b64encode(bytes(r)).decode()]
A='export const PALETTE: readonly (string | null)[] = '+json.dumps(PAL)+';\n\nexport const ART: Readonly<Record<string, readonly [number, number, number, number, string]>> = {\n'+''.join(f'  {k}: {json.dumps(v)},\n' for k,v in out.items())+'};\n'
open('../../avatars/mage/art.ts','w').write(A)
