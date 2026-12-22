# Opens the computer page, reads its QR code from a screenshot, opens that address as a phone with a filmed laptop as
# its camera, then grabs, throws and drops her. Needs: playwright, opencv-python, Chrome, ffmpeg-made /tmp/cam.mjpeg.
import http.server,threading,subprocess,sys,os,json
from playwright.sync_api import sync_playwright
import cv2
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT+'/docs',**k)
    def log_message(s,*a): pass
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1',8124),Q).serve_forever,daemon=True).start()
relay=subprocess.Popen(['node',ROOT+'/test/relay.mjs'],cwd=ROOT,stdout=subprocess.PIPE,text=True)
CAM=sys.argv[1] if len(sys.argv)>1 else '/tmp/cam.mjpeg'
A=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+CAM,'--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding']
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=A)
    lc=b.new_context(viewport={'width':1366,'height':768});lp=lc.new_page();lp.route('**/fonts.g*/**',lambda r:r.abort());lp.on('pageerror',lambda e:print('LAPTOP ERR',e))
    lp.goto('http://127.0.0.1:8124/?stats&relay=ws://127.0.0.1:9777');lp.wait_for_timeout(1500);lp.screenshot(path='/tmp/pp_laptop.png')
    url,_,_=cv2.QRCodeDetector().detectAndDecode(cv2.resize(cv2.imread('/tmp/pp_laptop.png')[:,650:],None,fx=3,fy=3,interpolation=cv2.INTER_CUBIC));print('QR reads:',url)
    assert '#k=' in url
    pc=b.new_context(viewport={'width':412,'height':815},has_touch=True,is_mobile=True,device_scale_factor=2);ph=pc.new_page();ph.route('**/fonts.g*/**',lambda r:r.abort());ph.on('pageerror',lambda e:print('PHONE ERR',e))
    ph.add_init_script("const g=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=c=>{[c.video.width,c.video.height]=[c.video.height,c.video.width];return g(c)}")
    ph.goto(url);ph.wait_for_timeout(1500);ph.screenshot(path='/tmp/pp_start.png');lp.wait_for_timeout(500);lp.screenshot(path='/tmp/pp_joined.png');print('card gone after phone joined:',lp.evaluate("document.querySelector('#card').hidden"))
    ph.click('#go');ph.wait_for_function('window.__state&&__state.pose');cdp=pc.new_cdp_session(ph)
    # the film and the laptop page run on different clocks here; line them up
    def line(): lp.evaluate('t=>{const n=performance.now()/1000;window.__off=((t-n)%14+14)%14;Object.defineProperty(window,"__clock",{configurable:true,get:()=>performance.now()/1000+window.__off})}',ph.evaluate('__state.t'))
    def where(): return ph.evaluate('''()=>{const s=__state,q=s.last?.p?.pos;if(!q)return null;const v=q.clone();v.y+=2.8;v.applyMatrix4(s.cam.matrixWorldInverse);const b=document.querySelector('#view').getBoundingClientRect(),k=Math.max(b.width/s.pose.w,b.height/s.pose.h);return [b.width/2+v.x/-v.z*s.pose.f*k,b.height/2-v.y/-v.z*s.pose.f*k,s.t,q.z]}''')
    touch=lambda t,x=0,y=0: cdp.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[] if t=='touchEnd' else [{'x':x,'y':y}]})
    L=lambda: lp.evaluate('()=>{const n=window.__clock,v=__story.look(n%14,n);return [__story.k,v.p?+v.p.pos.z.toFixed(1):null]}')
    def grab():
        for _ in range(250):
            w=where()
            if w and w[3]>3: break
            ph.wait_for_timeout(60)
        line();touch('touchStart',w[0],w[1]);ph.wait_for_timeout(60)
        for i in range(8): touch('touchMove',w[0]+(206-w[0])*(i+1)/8,w[1]+(620-w[1])*(i+1)/8)
        ph.wait_for_timeout(500)
    grab();print('held  | phone',ph.evaluate('__state.k'),'| computer',L());ph.screenshot(path='/tmp/pp_held.png')
    line()
    for i in range(5): touch('touchMove',206,620-62*(i+1))
    touch('touchEnd');ph.wait_for_timeout(1500);print('throw | phone',ph.evaluate('__state.k'),'| computer',L());ph.screenshot(path='/tmp/pp_throw.png');lp.screenshot(path='/tmp/pp_back.png')
    ph.wait_for_timeout(5000);grab();ph.wait_for_timeout(300);touch('touchEnd');ph.wait_for_timeout(1200);print('drop  | phone',ph.evaluate('__state.k'),'| computer',L());print(ph.evaluate("document.querySelector('#dbg').textContent"))
    grab();pc.close();lp.wait_for_timeout(2500);a=L();lp.wait_for_timeout(3500);print('phone closed while holding her | computer',a,'->',L())
    b.close()
relay.terminate();print(relay.communicate()[0].strip())
