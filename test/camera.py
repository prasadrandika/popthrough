# Fakes a hand-held phone filming the laptop: known camera, known pose, then blur, noise and glare.
import cv2,numpy as np,json,sys
rng=np.random.default_rng(3); w,h=720,1280; f=0.74*1280; N=210
K=np.array([[f,0,w/2],[0,f,h/2],[0,0,1]]); a=.33; HINGE=-5.4
U=np.array([0,np.cos(a),np.sin(a)]);F=np.array([0,-np.sin(a),np.cos(a)])
def Rx(t):c,s=np.cos(t),np.sin(t);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Ry(t):c,s=np.cos(t),np.sin(t);return np.array([[c,0,s],[0,1,0],[-s,0,c]])
def Rz(t):c,s=np.cos(t),np.sin(t);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
wood=np.full((900,900,3),(96,140,178),np.uint8); g=rng.normal(0,14,(900,1,3)); g=cv2.GaussianBlur(np.repeat(g,900,1).astype(np.float32),(1,7),0); wood=np.clip(wood+g,0,255).astype(np.uint8)
deck=np.full((600,1000,3),(150,146,142),np.uint8)
for r in range(5):
  for c in range(14): cv2.rectangle(deck,(60+c*63,50+r*58),(60+c*63+54,50+r*58+48),(38,36,36),-1)
cv2.rectangle(deck,(340,370),(660,570),(135,131,128),-1)
P=lambda d,x,u=0:np.array([x,HINGE,0])+F*d+U*u
D=sys.argv[1] if len(sys.argv)>1 else '/tmp/lap';HARD=len(sys.argv)>2
out=[]
jp=open('/tmp/cam_hard.mjpeg' if HARD else '/tmp/cam.mjpeg','wb')
for i in range(N):
  t=i/15
  T0=9 if HARD else 0;yaw=.38*np.sin(t*.5)+.03*np.sin(t*5);pit=.36+.12*np.sin(t*.37)+.02*np.sin(t*4.3);rol=.06*np.sin(t*.8)
  R=Rz(rol)@Rx(pit)@Ry(yaw)@np.diag([1.,-1,-1]);T=np.array([.8*np.sin(t*.7),-.5+.5*np.sin(t*1.1),32+5*np.sin(t*.45)])+(np.array([5.5,0,-8]) if HARD else 0)
  def pr(X):c=(R@np.asarray(X).T).T+T;return np.stack([f*c[:,0]/c[:,2]+w/2,f*c[:,1]/c[:,2]+h/2],1).astype(np.float32)
  im=np.full((h,w,3),(188,196,200),np.uint8)
  def put(tex,pts,al=1):
    hh,ww=tex.shape[:2];M=cv2.getPerspectiveTransform(np.float32([[0,0],[ww,0],[ww,hh],[0,hh]]),pr(pts))
    m=cv2.warpPerspective(np.full((hh,ww),255,np.uint8),M,(w,h));t2=cv2.warpPerspective(tex,M,(w,h),flags=cv2.INTER_AREA);im[m>127]=t2[m>127]
  put(wood,[P(-14,-26,-.3),P(-14,26,-.3),P(15,26,-.3),P(15,-26,-.3)])
  put(deck,[P(0,-8.8),P(0,8.8),P(11.5,8.8),P(11.5,-8.8)])
  put(np.full((20,20,3),18,np.uint8),[[-8.5,5,-.02],[8.5,5,-.02],[8.5,-5.3,-.02],[-8.5,-5.3,-.02]])
  s=cv2.imread(f'{D}/{i:03d}.jpg');
  if HARD and i: s=cv2.addWeighted(s,.55,cv2.imread(f'{D}/{i-1:03d}.jpg'),.45,0)   # slow panel and a long exposure mix two pictures
  s=np.clip(s*.86+28,0,255).astype(np.uint8)   # screen glare
  put(s,[[-8,4.5,0],[8,4.5,0],[8,-4.5,0],[-8,-4.5,0]])
  im=cv2.GaussianBlur(im,(0,0),.9);k=(1+2*(i%3==0)) if HARD else 1+2*(i%5==0);im=cv2.blur(im,(k,1))
  
  if HARD: im=im*np.where(im.max(2,keepdims=True)>200,1,.45)
  im=np.clip(im+rng.normal(0,11 if HARD else 5,im.shape),0,255).astype(np.uint8)
  e=cv2.imencode('.jpg',im,[1,85])[1].tobytes();jp.write(e);open(f'{D}/'+('h' if HARD else 'c')+f'{i:03d}.jpg','wb').write(e)
  out.append(dict(R=R.tolist(),t=T.tolist(),f=f,w=w,h=h,time=t))
json.dump(out,open(D+'/'+('h' if HARD else '')+'truth.json','w'))
