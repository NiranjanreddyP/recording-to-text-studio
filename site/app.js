const $=id=>document.getElementById(id), file=$('file'), status=$('status'), text=$('text');
let worker=null, stem='', complete=false;
function controls(){text.readOnly=!!worker;file.disabled=!!worker; $('start').disabled=!!worker||!file.files.length; $('stop').disabled=!worker; $('clean').disabled=!!worker; $('save').disabled=$('folder').disabled=!text.value;}
function finish(message){worker?.terminate();worker=null;status.textContent=message;controls();}
file.onchange=()=>{text.value='';$('progress').value=0;status.textContent='Ready.';controls();};
$('start').onclick=()=>{const recording=file.files[0]; stem=recording.name.replace(/\.[^.]+$/,'')||'transcript';complete=false;text.value='';$('progress').value=0;status.textContent='Opening recording…';
 worker=new Worker('./engine.js',{type:'module'}); controls();worker.onerror=e=>finish(`Stopped: ${e.message || 'browser worker failed'}.`);
 worker.onmessage=({data:m})=>{if(m.append)text.setRangeText(m.append,text.textLength,text.textLength,'preserve');if(m.pct!=null)$('progress').value=m.pct;if(m.status)status.textContent=m.status;controls();if(m.error)finish('Stopped: '+m.error);if(m.done){complete=true;finish(text.value?'Transcript ready.':'Finished. No speech was recognized.');}};
 worker.postMessage({file:recording,clean:$('clean').checked});};
$('stop').onclick=()=>finish('Stopped. Any completed text can still be saved.');
const filename=()=>stem+(complete?'':'-partial')+'.txt';const blob=()=>new Blob([text.value+'\n'],{type:'text/plain;charset=utf-8'});
$('save').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob());a.download=filename();a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);};
$('folder').hidden=!window.showSaveFilePicker;$('folder').onclick=async()=>{try{const h=await showSaveFilePicker({suggestedName:filename(),types:[{description:'Plain text',accept:{'text/plain':['.txt']}}]});const out=await h.createWritable();await out.write(blob());await out.close();status.textContent='Text file saved.';}catch(e){if(e.name!=='AbortError')status.textContent='Save failed: '+e.message;}};
controls();
text.addEventListener('input',controls);
