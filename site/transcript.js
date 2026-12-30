// Vosk timestamps count only samples actually sent. Keep discontinuities so skipped
// silence is still visible to the formatter without submitting it to the recognizer.
export class MediaClock {
  constructor(rate) { this.rate=rate; this.count=0; this.spans=[]; }
  add(start, samples) {
    const at=this.count/this.rate, shift=start-at, last=this.spans.at(-1);
    if(!last || Math.abs(shift-last.shift)>0.01) this.spans.push({at,shift});
    this.count+=samples;
  }
  media(t, end=false) {
    let lo=0,hi=this.spans.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(this.spans[mid].at <= t-(end?0.00001:0))lo=mid+1;else hi=mid;}
    return t+(this.spans[Math.max(0,lo-1)]?.shift||0);
  }
}

// Recognition replies are transport boundaries, not sentence boundaries. Use pauses
// conservatively; do not rewrite, summarize or guess missing vocabulary.
export class Transcript {
  constructor(){this.previousEnd=null;this.words=0;this.sentenceWords=0;this.previousWord='';}
  append(result,clock){
    if(!result?.text?.trim()) return '';
    const tokens=result.text.trim().split(/\s+/), timings=result.result;
    const timed=timings?.length===tokens.length && timings.every((w,i)=>w.word===tokens[i]&&Number.isFinite(w.start)&&Number.isFinite(w.end));
    let addition='';
    for(let i=0;i<tokens.length;i++){
      const w=timed?timings[i]:null;
      const pause=w&&this.previousEnd!==null?clock.media(w.start)-this.previousEnd:0;
      const paragraph=this.words>0 && (pause>=2.5 || (this.words>=90 && pause>=0.65));
      const unfinished=/^(?:a|an|the|and|or|to|of|for|with|that|because|from|my|your|our|their)$/i.test(this.previousWord);
      const sentence=paragraph || (pause>=0.65 && this.sentenceWords>=3 && !unfinished);
      const separator=!this.words?'':paragraph?'.\n\n':sentence?'. ':' ';
      let word=tokens[i];if(!this.words||sentence||word==='i') word=word[0].toUpperCase()+word.slice(1);
      addition+=separator+word;
      this.words=paragraph?1:this.words+1;this.sentenceWords=sentence?1:this.sentenceWords+1;
      this.previousEnd=w?clock.media(w.end,true):null;this.previousWord=tokens[i];
    }
    return addition;
  }
  finish(){return this.words?'.':'';}
}
