import http.server, threading, time, os, tempfile, json, webview, pyautogui
pyautogui.FAILSAFE = False
done = threading.Event()
PAGE = """<!doctype html><meta charset=utf-8><body style="background:#eee;height:100vh"><h1>probe</h1><script>
const log=(...a)=>fetch('/log',{method:'POST',body:a.map(x=>typeof x==='string'?x:JSON.stringify(x)).join(' ')});
const P=[['en','zh'],['zh','en'],['en','zh-Hans'],['zh-Hans','en'],['en','es']];
(async()=>{await log('UA',navigator.userAgent);await log('secure',isSecureContext,'Translator' in self,'LanguageDetector' in self);
if(!('Translator' in self)){await log('DONE');return}
for(const [s,t] of P){try{await log('avail',s,t,await Translator.availability({sourceLanguage:s,targetLanguage:t}))}catch(e){await log('avail err',s,t,String(e))}}
for(let i=0;i<8;i++){const a=await Translator.availability({sourceLanguage:'en',targetLanguage:'zh'});if(a!=='unavailable'){await log('later',i,a);break}await new Promise(r=>setTimeout(r,10000))}await log('READY')})();
let once=0;
addEventListener('click',async()=>{if(once++)return;await log('click',navigator.userActivation.isActive);
const T={en:'Please submit the monthly drilling report before Friday. The rig will be shut down for maintenance next week.',zh:'请各单位于周五前上报月度钻井报告，下周钻机停机检修。'};
const mk=(s,t)=>{const t0=performance.now();let last='';return Translator.create({sourceLanguage:s,targetLanguage:t,monitor(m){m.addEventListener('downloadprogress',e=>{const p=(e.loaded*100|0);if(p!==last&&p%25===0){last=p;log('dl',s,t,p)}})}}).then(async x=>{await log('created',s,t,(performance.now()-t0|0)+'ms');const t1=performance.now();const r=await x.translate(T[s]);await log('RESULT',s,t,(performance.now()-t1|0)+'ms',r)}).catch(e=>log('create err',s,t,String(e)))};
await Promise.all([mk('en','zh'),mk('zh','en')]);await log('DONE')});
</script>"""
ready = threading.Event()
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        b=PAGE.encode(); self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        s=self.rfile.read(int(self.headers['Content-Length'])).decode(); print('PROBE', s.encode('unicode_escape').decode(), flush=True)
        self.send_response(204); self.end_headers()
        if s=='READY': ready.set()
        if s=='DONE': done.set()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
prof=tempfile.mkdtemp()
def size():
    out={}
    for r,_,fs in os.walk(prof):
        for f in fs:
            try: n=os.path.getsize(os.path.join(r,f))
            except OSError: continue
            k=os.sep.join(os.path.relpath(r,prof).split(os.sep)[:3]); out[k]=out.get(k,0)+n
    return {k:round(v/1048576,1) for k,v in out.items() if v>2e6}
def drive(w):
    if ready.wait(150):
        print('PROBE before', size(), flush=True)
        for _ in range(4):
            pyautogui.click(w.x+300,w.y+300); time.sleep(1)
        done.wait(480)
    else: done.wait(5)
    time.sleep(3); print('PROBE after', size(), flush=True); os._exit(0)
import sys, subprocess
if 'edge' in sys.argv:
    class W: x=50; y=150
    exe=next(p for p in [r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe'] if os.path.exists(p))
    subprocess.Popen([exe,'--user-data-dir='+prof,'--no-first-run','--no-default-browser-check','--window-position=50,50','--window-size=800,650','http://localhost:8765/'])
    drive(W)
w=webview.create_window('probe','http://localhost:8765/',width=700,height=600,x=50,y=50,on_top=True)
webview.start(drive,w,gui='edgechromium',private_mode=False,storage_path=prof)
