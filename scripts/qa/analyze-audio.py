"""Compare decoded browser PCM against upstream PCM; report transport and content gaps."""
import argparse,json,wave
from pathlib import Path
import numpy as np
def downsample(x,rate):
 width=max(1,round(rate/2000));s=np.r_[0,np.cumsum(x)];smooth=(s[width:]-s[:-width])/width
 return np.interp(np.arange(0,len(smooth),rate/2000),np.arange(len(smooth)),smooth)
p=argparse.ArgumentParser();p.add_argument('case');a=p.parse_args();root=Path('artifacts/recordings/simli-audio')
def read(p):
 with wave.open(str(p)) as w:
  rate=w.getframerate();data=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float64)/32768
 return rate,data
report={'case':a.case,'layers':{}}
for p in root.glob(a.case+'-*.wav'):
 rate,x=read(p);frame=int(rate*.02);rms=np.sqrt(np.mean(x[:len(x)//frame*frame].reshape(-1,frame)**2,axis=1));active=np.where(rms>.005)[0];gaps=[]
 if len(active):
  silence=rms[active[0]:active[-1]+1]<.003;st=None
  for i,yes in enumerate(silence):
   if yes and st is None:st=i
   if not yes and st is not None:
    if i-st>=5:gaps.append(round((i-st)*.02,3))
    st=None
 report['layers'][p.name]={'duration_s':round(len(x)/rate,3),'active_s':round(len(active)*.02,3),'internal_silence_over_100ms':gaps,'max_internal_silence_s':max(gaps,default=0)}
for p in root.glob(a.case+'-*-timing.json'):
 d=json.loads(p.read_text());f=d['frames'];times=np.array([r['at_ms']for r in f]);dur=np.array([r['duration_ms']for r in f]);gaps=np.diff(times)
 report['layers'][p.name]={'duration_s':round(d['duration_s'],3),'wall_s':round((times[-1]-times[0])/1000,3),'max_arrival_gap_ms':round(float(max(gaps)),2),'sample_rates':sorted(set(r['sample_rate']for r in f))}
browser=root/(a.case+'-browser.wav'); refs=sorted(root.glob(a.case+'-adapter-*.wav'))
if browser.exists() and refs:
 br,b=read(browser); b=downsample(b,br);matches=[]
 for ref in refs:
  rr,r=read(ref);r=downsample(r,rr);r=r-np.mean(r)
  for offset in range(0,len(r)-2000,2000):
   t=r[offset:offset+2000];power=np.sum(t*t)
   if power<.05:continue
   size=1 << (len(b)+len(t)-1).bit_length();corr=np.fft.irfft(np.fft.rfft(b,size)*np.conj(np.fft.rfft(t,size)),size)[:len(b)-len(t)+1]
   energy=np.r_[0,np.cumsum(b*b)];den=np.sqrt(np.maximum(energy[len(t):]-energy[:-len(t)],1e-12)*power)
   norms=corr/den;i=int(np.argmax(norms));matches.append({'source':ref.name,'source_s':offset/2000,'browser_s':round(i/2000,3),'corr':round(float(norms[i]),3)})
 report['waveform_match']=matches
 report['matched_1s_windows']=sum(m['corr']>.65 for m in matches);report['tested_1s_windows']=len(matches)
meta=root/(a.case+'-browser-browser.json')
if meta.exists():report['browser_stats']=json.loads(meta.read_text())['stats']
event=root/(a.case+'-events.jsonl')
if event.exists():
 e=[json.loads(x)for x in event.read_text().splitlines()];report['events']=[{k:v for k,v in r.items() if k!='text'} for r in e if r['kind'] in ['remote_playback_finished','clear_buffer','error','false_interruption']]
(root/(a.case+'-analysis.json')).write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items()if k not in ['waveform_match','layers']},indent=2))
print(json.dumps(report['layers'],indent=2))
