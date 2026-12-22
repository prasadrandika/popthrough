# Fast hand movement in a dark room: true motion blur (light added up over a long shutter), clipping, exposure drift.
import cv2,numpy as np,json,os,sys
rng=np.random.default_rng(7);w,h=720,1280;q=2;W,Hh=w//q,h//q;f=.74*1280/q;N=200;fps=20;D=sys.argv[1]
def Rx(t):c,s=np.cos(t),np.sin(t);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(t):c,s=np.cos(t),np.sin(t);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(t):c,s=np.cos(t),np.sin(t);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
a=.33;U=np.array([0,np.cos(a),np.sin(a)]);F=np.array([0,-np.sin(a),np.cos(a)]);P=lambda d,x,u=0:np.array([x,-5.4,0])+F*d+U*u
room=cv2.GaussianBlur(rng.random((300,500)).astype(np.float32),(0,0),6);room=(room-room.min())/np.ptp(room);
for _ in range(60):
    x,y=rng.integers(0,480),rng.integers(0,280);cv2.rectangle(room,(int(x),int(y)),(int(x+rng.integers(5,60)),int(y+rng.integers(5,60))),float(rng.random()),-1)
deck=np.full((300,500),.25,np.float32)
for r in range(5):
  for c in range(14): cv2.rectangle(deck,(30+c*32,25+r*29),(30+c*32+26,25+r*29+23),.04,-1)
def pose(t):
  s=lambda x:x*x*(3-2*x)
  pan=.10*np.sin(t*2.1)
  for t0,amp,sp in ((1.5,.35,.35),(3.6,.9,.45),(6.6,-.5,.3)):     # quick look away, wait, quick look back
    if t>t0: pan+=amp*s(min(1,(t-t0)/sp))*(1-s(min(1,max(0,(t-t0-1.1)/sp))))
  tremor=.012*np.sin(t*23)+.01*np.sin(t*31)
  R=Rz(.06*np.sin(t*.8)+.02*np.sin(t*17))@Rx(.36+.08*np.sin(t*1.7)+tremor*.7)@Ry(pan+tremor)@np.diag([1.,-1,-1])
  return Ry(0)@R,np.array([.8*np.sin(t*.7),-.5,29+3*np.sin(t*.45)]),pan
def draw(lap,t):
  R0,T,_=pose(t); 
  # turning on the spot: rotate about the phone, not the laptop
  pan=pose(t)[2];R=Rx(.0)@Ry(pan)@Rx(.42+.03*np.sin(t*1.7)+.008*np.sin(t*23))@Rz(.05*np.sin(t*.8)+.012*np.sin(t*17))@Ry(.15*np.sin(t*.4)+.01*np.sin(t*31))@np.diag([1.,-1,-1]);T=Ry(pan)@T
  pr=lambda X:(lambda c:np.stack([f*c[:,0]/c[:,2]+W/2,f*c[:,1]/c[:,2]+Hh/2],1).astype(np.float32))((R@np.asarray(X,float).T).T+T)
  im=np.full((Hh,W,3),.004,np.float32)
  def put(tex,pts):
    c=(R@np.asarray(pts,float).T).T+T
    if c[:,2].min()<1:return
    hh,ww=tex.shape[:2];M=cv2.getPerspectiveTransform(np.float32([[0,0],[ww,0],[ww,hh],[0,hh]]),pr(pts));cv2.warpPerspective(tex,M,(W,Hh),dst=im,borderMode=cv2.BORDER_TRANSPARENT,flags=cv2.INTER_LINEAR)
  c3=lambda g,k:np.repeat((g*k)[...,None],3,2).astype(np.float32)
  put(c3(room,.035),[[-70,45,-40],[70,45,-40],[70,-30,-40],[-70,-30,-40]]);put(c3(room[::-1],.02),[P(-16,-40,-.3),P(-16,40,-.3),P(18,40,-.3),P(18,-40,-.3)])
  put(c3(deck,.06),[P(0,-8.8),P(0,8.8),P(11.5,8.8),P(11.5,-8.8)]);put(lap,[[-8,4.5,0],[8,4.5,0],[8,-4.5,0],[-8,-4.5,0]])
  return im,R,T
out=[];gain=2.
for i in range(N):
  t=i/fps;L=cv2.resize(cv2.imread(f'{D}/{int(t*15)%210:03d}.jpg'),(640,360),interpolation=cv2.INTER_AREA).astype(np.float32)/255;L=L**2.2
  acc=0;K=9
  for k in range(K): im,_,_=draw(L,t+(k-K//2)/K/fps*.8);acc=acc+im
  acc/=K;_,R,T=draw(L,t)
  gain+=(np.clip(.10/max(acc.mean(),1e-4),1.2,9)-gain)*.12     # slow auto exposure
  im=np.clip(acc*gain,0,1)**(1/2.2)*255;im=cv2.GaussianBlur(im,(0,0),.7)+rng.normal(0,7,im.shape)
  cv2.imwrite(f'{D}/p{i:03d}.jpg',np.clip(im,0,255).astype(np.uint8),[1,88])
  c=(R@np.array([[-8,4.5,0],[8,4.5,0],[8,-4.5,0],[-8,-4.5,0.]]).T).T+T;u=f*c[:,0]/c[:,2]+W/2;vis=float(np.clip((min(W,u.max())-max(0,u.min()))/(u.max()-u.min()),0,1)) if c[:,2].min()>1 else 0
  out.append(dict(R=R.tolist(),t=T.tolist(),f=f,w=W,h=Hh,time=t,vis=vis))
json.dump(out,open(D+'/ptruth.json','w'))
