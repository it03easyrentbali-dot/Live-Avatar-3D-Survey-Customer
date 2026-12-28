"""Run controlled browser cases without printing room tokens or auth state."""
import argparse,json,subprocess,time
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('case');p.add_argument('--mobile',action='store_true');p.add_argument('--active-mic',action='store_true');p.add_argument('--barge',action='store_true');p.add_argument('--spoken-barge',action='store_true');p.add_argument('--session',default='simli-audio-step1');args=p.parse_args()
SESSION=args.session
def run(*a):
 r=subprocess.run(['agent-browser','--session',SESSION,*a],capture_output=True,text=True,timeout=35)
 if r.returncode:raise RuntimeError('Browser QA command failed: '+a[0])
 return r.stdout

def value(js):
 s=run('eval',js);return json.loads(s)
closed_panel=False
try:
 run('close')
 run('--args','--use-fake-ui-for-media-stream,--use-fake-device-for-media-stream','open','--init-script','scripts/qa/audio-browser-init.js','http://127.0.0.1:3000/?audioqa='+args.case)
 run('set','viewport',*(['390','844'] if args.mobile else ['1440','900']))
 run('snapshot','-i')
 run('click','button[aria-label="Buka Asisten Easy Rent"]')
 run('wait','--fn',"document.querySelector('.lk-btn-primary:not(:disabled)') !== null")
 run('click','.lk-btn-primary')
 run('wait','--fn',"document.querySelector('audio')?.srcObject != null")
 if not args.active_mic:run('click','button[aria-label="Bisukan mikrofon"]')
 if 'fixed' not in args.case:
  run('wait','--fn',"document.querySelector('.lk-activity-pill')?.textContent?.includes('Listening') && document.querySelector('.transcript-persona') != null")
  time.sleep(5)  # Diagnostic settle: retain the complete greeting before a new turn.
  run('eval',"window.__qaGetRoom().localParticipant.sendText('Jelaskan dalam Bahasa Indonesia sekitar 140 sampai 170 kata tentang harga placeholder Toyota Avanza lepas kunci dan dengan sopir, persyaratan dokumen, alur booking sampai pengembalian, serta layanan antar Bandara Ngurah Rai. Gunakan kalimat lengkap yang mudah didengar, tanpa tabel atau daftar singkat.', {topic:'lk.chat'}).then(()=>true)")
 start=time.monotonic();speaking=False;ended=False;barge=False;speaking_at=None
 while time.monotonic()-start<240:
  state=value("({activity:document.querySelector('.lk-activity-pill')?.textContent,text:document.querySelector('.lk-transcript-scroll')?.innerText?.slice(-180)})")
  if 'Speaking' in (state.get('activity')or''):
   speaking=True
   if speaking_at is None:speaking_at=time.monotonic()
  if (args.barge or args.spoken_barge) and speaking_at is not None and time.monotonic()-speaking_at>5 and not barge:
   if args.spoken_barge:run('eval','window.__qaSpokenBarge()')
   else:run('click','button[aria-label="Interupsi pembicaraan avatar"]')
   barge=True
  event_path=Path('artifacts/recordings/simli-audio')/(args.case+'-events.jsonl')
  events=[]
  if event_path.exists():
   for line in event_path.read_text().splitlines():
    try:events.append(json.loads(line))
    except json.JSONDecodeError:pass
  if any(e['kind']=='error' for e in events):raise RuntimeError('Agent reported an audio error; this case is not PASS')
  finished=[e for e in events if e['kind']=='remote_playback_finished']
  expected=1 if 'fixed' in args.case else (3 if args.spoken_barge else 2)
  if len(finished)>=expected and (not (args.barge or args.spoken_barge) or barge):
   time.sleep(1);ended=True;break
  time.sleep(1)
 if not ended:raise RuntimeError('Remote playback completion was not confirmed')
 print(json.dumps({'case':args.case,'speaking_seen':speaking,'ended':ended,'barge':barge,'elapsed_s':round(time.monotonic()-start,2)}))
 print(run('eval',f'window.__qaSaveAudio({json.dumps(args.case+"-browser")})'))
 run('screenshot','artifacts/recordings/simli-audio/'+args.case+'-screen.png')
 run('click','button[aria-label="Akhiri sesi Simli dan tutup"]')
 closed_panel=True
finally:
 if not closed_panel:
  try:
   run('eval', 'window.__qaGetRoom().disconnect().then(()=>true)')
  except Exception:
   pass
 run('close')
