# cut the drawn poses into clean parts on the same pixel grid, one shared palette (imported by parts2.py)
from PIL import Image
import numpy as np, json, base64
from scipy import ndimage as nd
MERGE={'72395b':'74385c','346d76':'336a73','fde1b8':'fedfb4','e69b7f':'e49479'}
hx=lambda h:(int(h[:2],16),int(h[2:4],16),int(h[4:],16))
pal=['%02x%02x%02x'%tuple(int(v) for v in p) for p in np.load('pal.npy')]
PAL=[None]+[p for p in pal if p not in MERGE]
I={p:PAL.index(MERGE.get(p,p)) for p in pal}; C=lambda h:PAL.index(h)
def load(k):
  a=np.asarray(Image.open(k+'.png')).astype(int);o=np.zeros((128,128),int)
  for p in pal:
    o[(a[...,:3]==hx(p)).all(2)&(a[...,3]>0)]=I[p]
  return o
L={k:load(k) for k in 'base idle edge listening thinking working speaking'.split()}
Y,X=np.mgrid[:128,:128]
def box(x0,y0,x1,y1):return (X>=x0)&(X<=x1)&(Y>=y0)&(Y<=y1)
DK,PL,DP,OUT=C('271a36'),C('74385c'),C('4a284c'),C('271a36')
head_m=((Y<=66)&~((X<38)&(Y>=57)))|box(47,67,74,70)|box(57,71,68,73)
def poly(pts):
  from PIL import ImageDraw
  i=Image.new('1',(128,128));ImageDraw.Draw(i).polygon(pts,fill=1,outline=1);return np.asarray(i)
P={}
b=L['base'];li=L['listening']
head=np.where(head_m,b,0)
# the right hood corner sits at y 66..67, keep only the brim there
P['head']=head
# torso: clean lower coat from "listening", shoulders and hood from "base"
t=np.zeros_like(b)
t=np.where(box(46,88,90,109),li,t)
t=np.where(box(50,67,83,87),b,t)
t=np.where(head_m&(Y<74),0,t)
t[box(44,88,49,90)&(t==0)]=0
side=poly([(75,79),(80,79),(81,88),(81,90),(75,90)])
t[side&(t!=DK)]=DP
t[box(74,79,80,90)&(t!=PL)&(t!=DP)&(X>75)]=DP
for y in range(79,90): t[y,81]=DK; t[y,82:]=0
t[box(48,70,49,87)]=0
boots=(Y>=108)&((li==C('efd9ae') if 'efd9ae' in PAL else False)|False)
P['torso']=t
def draw(*ps):
  o=np.zeros((128,128),int)
  for p in ps:o=np.where(p>0,p,o)
  return o
def diff(src,base,zone,grow=1):
  m=(src!=base)&(src>0)&zone;m=nd.binary_closing(m,np.ones((3,3)))&zone&(src>0);m=nd.binary_fill_holes(m)&(src>0)
  l,n=nd.label(m,np.ones((3,3)));
  if n>1:
    s=nd.sum(m,l,range(1,n+1));m=np.isin(l,[i+1 for i,v in enumerate(s) if v>6])
  return np.where(m,src,0)
bodyh=draw(t,head)
P['armR_low']=diff(b,bodyh,poly([(74,78),(84,78),(96,90),(96,99),(80,101),(76,92)]))
P['armR_hat']=diff(li,bodyh,box(74,57,91,89))
P['armR_open']=diff(L['speaking'],bodyh,poly([(74,78),(80,76),(99,74),(99,90),(90,98),(80,97),(76,90)]))
arm=diff(b,bodyh,box(30,77,53,97));P['armL']=arm
star=np.where(box(22,57,35,71),b,0);P['star']=np.where(np.isin(star,[C('fedfb4'),C('f9c15c'),C('b76b42'),C('cb7d45'),C('e7a958')]),star,0)
def png(a,f):
  o=np.zeros(a.shape+(4,),np.uint8)
  for i,h in enumerate(PAL):
    if h:o[a==i]=hx(h)+(255,)
  Image.fromarray(o).save(f)
