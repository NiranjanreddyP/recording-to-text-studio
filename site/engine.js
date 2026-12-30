import { FFmpeg } from './ffmpeg/index.js';
import './asr/vosk.js';
const url = path => new URL(path, import.meta.url).href;
import {MediaClock,Transcript} from './transcript.js';
const rate = 16000;
// Wait for Kaldi before decoding more audio. A slow machine cannot accumulate hours of PCM.
function accept(rec, submit) {
  return new Promise((resolve, reject) => {
    const names = ['result', 'partialresult', 'error'];
    const cleanup = () => { clearTimeout(timer); for (const name of names) rec.removeEventListener(name, reply); };
    const reply = event => { cleanup(); if (event.type === 'error') reject(Error(event.detail.error)); else resolve(event.detail.result); };
    const timer = setTimeout(() => { cleanup(); reject(Error('Speech engine stopped responding.')); }, 120000);
    for (const name of names) rec.addEventListener(name, reply);
    try { submit(); } catch (error) { cleanup(); reject(error); }
  });
}
self.onmessage = async ({data:{file,clean}}) => {
  let ff, model, rec, position=0;
  const openDecoder=async()=>{
    ff?.terminate(); ff=new FFmpeg();
    await ff.load({coreURL:url('./core/ffmpeg-core.js'), wasmURL:url('./core/ffmpeg-core.wasm')});
    await ff.createDir('/input');
    if (!await ff.mount('WORKERFS',{blobs:[{name:'recording',data:file}]},'/input')) throw Error('Cannot mount recording.');
  };
  try {
    await openDecoder();
    const input='/input/recording'; let duration=0, audio=false;
    const inspect=({message})=>{const m=/Duration:\s*(\d+):(\d+):([\d.]+)/.exec(message);if(m)duration=3600*Number(m[1])+60*Number(m[2])+Number(m[3]);if(/Stream #.*Audio:/.test(message))audio=true;};
    ff.on('log',inspect); await ff.exec(['-hide_banner','-i',input]); ff.off('log',inspect);
    if(!audio) throw Error('No readable audio track.');
    if(!duration) throw Error('Unknown duration. Export the recording as MP4 or WAV.');
    if(duration<120||duration>7200.05) throw Error('Choose a recording between 2 minutes and 2 hours.');
    postMessage({status:'Loading English speech model from this site…'});
    model = await Vosk.createModel(url('./models/english-0.15.tar.gz'),-1);
    rec = new model.KaldiRecognizer(rate);
    rec.setWords(true);
    const clock=new MediaClock(rate), transcript=new Transcript();
    const emit=result=>{const append=transcript.append(result,clock);if(append)postMessage({append});};
    let speech=false;
    const window=60;
    async function decode(start){
      // Release WASM decoder allocations periodically without losing recognizer state.
      if(start && start%600===0) await openDecoder();
      const length=Math.min(window,duration-start);
      const code=await ff.exec(['-ss',String(start),'-i',input,'-t',String(length),'-map','0:a:0','-vn','-ac','1','-ar','16000',...(clean?['-af','highpass=f=70,afftdn=nf=-25']:[]),'-f','f32le','chunk.pcm']);
      if(code) throw Error(`Audio decode failed at ${start} seconds.`);
      const bytes=await ff.readFile('chunk.pcm'); await ff.deleteFile('chunk.pcm');
      const samples=new Float32Array(bytes.buffer,bytes.byteOffset,Math.floor(bytes.byteLength/4));
      if(!samples.length && length>0.05) throw Error(`Audio ended before the video at ${start} seconds.`);
      return samples;
    }
    // One look-ahead window: decode in FFmpeg's worker while Vosk's worker recognizes.
    // Wrap rejection immediately so failure of a prefetched chunk cannot go unhandled.
    const prefetch=start=>decode(start).then(samples=>({samples}),error=>({error}));
    let pending=prefetch(0);
    for(let start=0;start<duration-0.005;start+=window){
      position=start;postMessage({status:`Transcribing minute ${Math.floor(start/60)+1} of ${Math.ceil(duration/60)}…`,pct:100*start/duration});
      const {samples,error}=await pending;if(error)throw error;
      if(start+window<duration-0.005)pending=prefetch(start+window);
      for(let offset=0;offset<samples.length;offset+=rate*2){
        const block=samples.subarray(offset,offset+rate*2);
        let audible=false;for(let i=0;i<block.length;i++){if(Math.abs(block[i])>0.0001){audible=true;break;}}
        if(!audible&&!speech) continue;
        clock.add(start+offset/rate,block.length);
        const result=await accept(rec,()=>rec.acceptWaveformFloat(block,rate));
        speech=audible || !!result?.partial;
        emit(result);
      }
    }
    const final=await accept(rec,()=>rec.retrieveFinalResult()); emit(final); postMessage({append:transcript.finish()});
    postMessage({done:true,pct:100});
  }catch(e){postMessage({error:`At ${position}s: ${e?.message || String(e || 'Speech model or audio decoder unavailable.')}`});}
  finally{rec?.remove();model?.terminate();ff.terminate();}
};
