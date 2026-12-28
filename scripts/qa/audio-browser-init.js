// Diagnostic-only browser hooks. Do not alter application UI or media handling.
(() => {
  const qaCase = new URL(location.href).searchParams.get('audioqa');
  if (qaCase && /^[a-z0-9-]+$/.test(qaCase)) {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (url, options) => url === '/api/livekit/token'
      ? originalFetch('http://127.0.0.1:3089/session?case=' + qaCase)
      : originalFetch(url, options);
  }
  const Original = window.RTCPeerConnection;
  window.__qaConnections = [];
  window.RTCPeerConnection = class extends Original {
    constructor(...args) { super(...args); window.__qaConnections.push(this); }
  };
  window.__qaStartAudio = async () => {
    const audio = document.querySelector('audio');
    if (!audio?.srcObject) throw Error('Remote audio not attached');
    const ctx = new AudioContext({sampleRate: 24000});
    await ctx.resume();
    const source = ctx.createMediaStreamSource(audio.srcObject);
    const node = ctx.createScriptProcessor(1024, 1, 1);
    const zero = ctx.createGain(); zero.gain.value = 0;
    const chunks = [], levels = []; const begin = performance.now();
    node.onaudioprocess = e => {
      const a = e.inputBuffer.getChannelData(0).slice(); chunks.push(a);
      let sum=0; for(const v of a) sum += v*v;
      levels.push({at_ms:performance.now()-begin,rms:Math.sqrt(sum/a.length)});
    };
    source.connect(node); node.connect(zero); zero.connect(ctx.destination);
    window.__qaCapture = {ctx,source,node,zero,chunks,levels,begin};
    return {recording:true,sampleRate:ctx.sampleRate};
  };
  window.__qaSaveAudio = async (label) => {
    const c=window.__qaCapture; if(!c)throw Error('Not recording');
    c.node.onaudioprocess=null; c.source.disconnect();c.node.disconnect();c.zero.disconnect();
    const length=c.chunks.reduce((n,a)=>n+a.length,0), b=new ArrayBuffer(44+length*2),v=new DataView(b);
    const str=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
    str(0,'RIFF');v.setUint32(4,36+length*2,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,c.ctx.sampleRate,true);v.setUint32(28,c.ctx.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,length*2,true);
    let offset=44;for(const a of c.chunks)for(const x of a){v.setInt16(offset,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true);offset+=2;}
    const stats=[];for(const pc of window.__qaConnections)for(const r of (await pc.getStats()).values())if(r.type==='inbound-rtp'&&r.kind==='audio')stats.push(Object.fromEntries(['packetsReceived','packetsLost','jitter','concealedSamples','totalSamplesReceived','jitterBufferDelay','jitterBufferEmittedCount','silentConcealedSamples'].map(k=>[k,r[k]])));
    await fetch('http://127.0.0.1:3089/'+label+'.wav',{method:'POST',body:b});
    await fetch('http://127.0.0.1:3089/'+label+'-browser.json',{method:'POST',body:JSON.stringify({sampleRate:c.ctx.sampleRate,duration_s:length/c.ctx.sampleRate,levels:c.levels,stats})});
    await c.ctx.close();window.__qaCapture=null;return {saved:label,duration_s:length/c.ctx.sampleRate,stats};
  };
  const timer=setInterval(()=>{
    if(document.querySelector('audio')?.srcObject && !window.__qaCapture){
      clearInterval(timer); window.__qaStartAudio().catch(()=>{});
    }
  },20);
  window.__qaGetRoom=()=>{
    const el=document.querySelector('.simli-livekit-panel');
    let f=el?.[Object.keys(el).find(k=>k.startsWith('__reactFiber$'))];
    while(f){let h=f.memoizedState;while(h){const v=h.memoizedState?.current;if(v?.localParticipant&&v?.remoteParticipants)return v;h=h.next;}f=f.return;}
    throw Error('LiveKit room hook not found');
  };
  window.__qaSpokenBarge=async()=>{
    const ctx=new AudioContext();await ctx.resume();
    const response=await fetch('http://127.0.0.1:3089/user-interrupt.wav');
    const decoded=await ctx.decodeAudioData(await response.arrayBuffer());
    const source=ctx.createBufferSource();source.buffer=decoded;
    const dest=ctx.createMediaStreamDestination();source.connect(dest);
    const room=window.__qaGetRoom();
    const pub=[...room.localParticipant.audioTrackPublications.values()].find(p=>p.track);
    if(!pub)throw Error('Microphone publication absent');
    await pub.track.replaceTrack(dest.stream.getAudioTracks()[0],{userProvidedTrack:true});
    source.start();window.__qaInjectedAudio={ctx,source};
    return {synthetic_spoken_input:true,duration_s:decoded.duration};
  };
})();
