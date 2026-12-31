{
const MB=window.Mediabunny,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const BASE=new URL(".",document.baseURI).href;
const el=(t,p={},...k)=>{const e=Object.assign(document.createElement(t),p);e.append(...k);return e};
const store={get(k){try{return JSON.parse(localStorage.getItem("ks-"+k))}catch{return null}},set(k,v){try{localStorage.setItem("ks-"+k,JSON.stringify(v))}catch{}}};
const mb=b=>b>=1e9?(b/1e9).toFixed(2)+" GB":b>=1e6?(b/1e6).toFixed(1)+" MB":Math.max(1,Math.round(b/1e3))+" KB";
const tc=t=>{t=Math.max(0,t||0);const h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=Math.floor(t%60);return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s).padStart(2,"0")};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),even=x=>Math.max(2,Math.round(x/2)*2),stem=n=>n.replace(/\.[^.]+$/,"");

/* theme and stages */
let ready=false,tab="time";
function theme(m){if(m)document.documentElement.dataset.ks=m;else delete document.documentElement.dataset.ks;$$("#themes button").forEach(b=>b.classList.toggle("on",b.dataset.m===m));store.set("theme",m);if(ready&&tab==="time"){drawTrack();draw()}}
$$("#themes button").forEach(b=>b.onclick=()=>theme(b.dataset.m));theme(store.get("theme")||"");
function go(t){tab=t;$$("main>section").forEach(s=>s.hidden=s.id!=="s-"+t);$$("#tabs button").forEach(b=>b.classList.toggle("on",b.dataset.t===t));$$(".rail button[data-rt]").forEach(b=>b.classList.toggle("on",b.dataset.rt===t));if($("#proj-drawer")&&t==="guide")$("#proj-drawer").hidden=false;
  if(t!=="time")pause();if(t!=="clip")$("#v1").pause();if(t!=="tune")$("#v2").pause();if(t==="time"){drawTrack();draw()}if(t==="script")summary()}
$$("#tabs button").forEach(b=>b.onclick=()=>go(b.dataset.t));

/* one long job at a time, with progress and cancel */
let busy=null,toastT;
function bar(text,p,cancel){$("#job").hidden=false;$("#job-t").textContent=text;const g=$("#job-p");g.hidden=p==null;if(p!=null)g.value=p;$("#job-x").textContent=cancel?"Cancel":"Close"}
function toast(text,ms=7000){clearTimeout(toastT);bar(text,null,false);toastT=setTimeout(()=>{if(!busy)$("#job").hidden=true},ms)}
$("#job-x").onclick=()=>{if(busy)busy.abort();else $("#job").hidden=true};
class Stop extends Error{}
async function job(label,fn){
  if(busy)return;
  clearTimeout(toastT);const c=busy=new AbortController(),t0=performance.now();
  const say=(p,l)=>{if(c.signal.aborted)throw new Stop();const s=(performance.now()-t0)/1000,left=p>.04&&s>6?s/p-s:0;bar((l||label)+" "+Math.floor(p*100)+"%"+(left>3?" · about "+tc(left)+" left":""),p,true)};
  bar(label,0,true);
  try{const r=await fn(say,c.signal);busy=null;$("#job").hidden=true;return r}
  catch(e){busy=null;if(c.signal.aborted||e instanceof Stop)toast("Cancelled.",2500);else{console.error(e);toast(e.message||"Something went wrong.",12000)}}
}

/* saving */
let saver=null;
(async()=>{try{saver=window.claude&&claude.use?await claude.use("downloads"):null}catch{}})();
function crc(u){let c=~0;for(let i=0;i<u.length;i++){c^=u[i];for(let k=0;k<8;k++)c=c>>>1^(c&1?0xEDB88320:0)}return~c>>>0}
function zip(name,text){ // one stored file
  const d=new TextEncoder().encode(text),n=new TextEncoder().encode(name),c=crc(d),h=(sig,ex)=>{const b=new DataView(new ArrayBuffer(ex?46:30));let o=0;const w2=v=>{b.setUint16(o,v,true);o+=2},w4=v=>{b.setUint32(o,v,true);o+=4};w4(sig);if(ex)w2(20);w2(20);w2(0x800);w2(0);w2(0);w2(0x21);w4(c);w4(d.length);w4(d.length);w2(n.length);w2(0);if(ex){w2(0);w2(0);w2(0);w4(0);w4(0)}return new Uint8Array(b.buffer)};
  const a=h(0x04034b50),z=h(0x02014b50,1),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,1,true);e.setUint16(10,1,true);e.setUint32(12,z.length+n.length,true);e.setUint32(16,a.length+n.length+d.length,true);
  return new Blob([a,n,d,z,n,e.buffer],{type:"application/zip"});
}
async function save(name,data){
  if(saver){
    if(/\.(srt|xml)$/.test(name)){data=zip(name,data);name=stem(name)+(name.endsWith("srt")?"-srt":"-xml")+".zip"}
    if(/\.wav$/.test(name)){toast("This view cannot save WAV files. Use Chrome or Edge to export M4A.");return}
    try{await saver.save({filename:name,data});toast("Saved "+name,3000)}
    catch(e){if(e.code!=="declined")toast(e.code==="too_large"?"The file is too large to save here. Choose a smaller size.":"Could not save: "+(e.message||e.code))}
    return;
  }
  const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));
  el("a",{href:u,download:name}).click();setTimeout(()=>URL.revokeObjectURL(u),60000);
}
function result(box,name,blob,next){
  const k=[el("p",{},el("b",{textContent:name}),el("br"),mb(blob.size)+(blob.note||"")),el("button",{className:"main",textContent:"Save File",onclick:()=>save(name,blob)})];
  for(const[t,s]of next||[])k.push(el("button",{textContent:t,onclick:async()=>{await openMedia(new File([blob],name,{type:blob.type}));go(s)}}));
  $(box).replaceChildren(el("div",{className:"res"},...k));$(box).scrollIntoView({block:"nearest"});
}

/* media in and out. Big outputs go to disk storage in the browser, so memory stays low. */
let M=null;
const dir=()=>navigator.storage.getDirectory();
(async()=>{try{for await(const n of(await dir()).keys())if(n.startsWith("ks-"))(await dir()).removeEntry(n).catch(()=>{})}catch{}})();
async function sink(ext,type){
  try{
    const h=await(await dir()).getFileHandle("ks-"+Date.now()+"."+ext,{create:true}),w=await h.createWritable();
    return{target:new MB.StreamTarget(w,{chunked:true}),blob:async()=>{const f=await h.getFile();return f.slice(0,f.size,type)}};
  }catch{const target=new MB.BufferTarget();return{target,blob:async()=>new Blob([target.buffer],{type})}}
}
const input=f=>new MB.Input({source:new MB.BlobSource(f),formats:MB.ALL_FORMATS});
async function audioCodec(){const c=await MB.getFirstEncodableAudioCodec(["aac","opus"],{numberOfChannels:2,sampleRate:48000,bitrate:192000});if(!c)throw new Error("This browser cannot write audio. Use Chrome, Edge or Safari.");return c}
async function videoCodec(want,o){const c=await MB.getFirstEncodableVideoCodec([want,"avc","vp9","av1"],o);if(!c)throw new Error("This browser cannot write video at this size. Use Chrome, Edge or Safari, or choose a smaller size.");return c}
const NAMES={avc:"H.264",hevc:"H.265 / HEVC",vp9:"VP9",vp8:"VP8",av1:"AV1",prores:"ProRes"};
async function openMedia(f){
  if(!f)return;
  const inp=input(f);
  try{if(!await inp.canRead())throw 0}catch{toast("Cannot read "+f.name+". Use MP4, MOV, MKV, WebM, MP3, M4A or WAV.");return}
  const v=await inp.getPrimaryVideoTrack(),a=await inp.getPrimaryAudioTrack(),m={file:f,name:f.name,inp,v,a,size:f.size,dur:await inp.computeDuration()};
  if(v){m.w=await v.getDisplayWidth();m.h=await v.getDisplayHeight();m.cod=await v.getCodec();const s=await v.computePacketStats(120);m.fps=s.averagePacketRate||30;m.vok=await v.canDecode()}
  if(a){m.aok=await a.canDecode();m.ach=Math.min(2,await a.getNumberOfChannels());m.acod=await a.getCodec()}
  m.bit=m.size*8/Math.max(.1,m.dur);
  if(M){URL.revokeObjectURL(M.url);M.inp.dispose()}
  M=m;m.url=URL.createObjectURL(f);
  W=[];hist=[];sel=null;showWords();
  $$("[data-name]").forEach(n=>n.textContent=m.name);
  const put=(i,t)=>$("#i-"+i).textContent=t;
  put("res",v?m.w+" × "+m.h:"Audio only");put("fps",v?(Math.round(m.fps*100)/100)+" fps":"—");put("cod",v?NAMES[m.cod]||m.cod||"Unknown":(m.acod?m.acod.toUpperCase():"Audio"));put("bit",(m.bit/1e6).toFixed(1)+" Mbps");put("dur",tc(m.dur));put("size",mb(m.size));
  const bad=v&&!m.vok;
  $("#i-note").textContent=bad?"This browser cannot decode this video codec. Export it from your camera or editor as H.264, or try Safari for ProRes and HEVC.":v?"Ready to process. Files stay on your computer.":"Audio file loaded. You can convert it to M4A here or transcribe and cut it in Transcript Clipper.";
  $("#compress").disabled=!v||bad;$("#extract").disabled=!m.aok;$("#extract").textContent=v?"Extract Audio Only":"Convert / Compress Audio (M4A)";$("#transcribe").disabled=!m.aok;
  for(const id of["#v1","#v2"])$(id).src=m.url;
  $("#v1").hidden=false;$("#v1").style.height=v?"":"54px";$("#v1").style.width=v?"":"100%";$("#v1").style.background=v?"":"var(--card)";$("#c-empty").hidden=true;
  $("#t-empty").hidden=!!v;$("#g").hidden=!v;for(const id of["#t-play","#t-4s","#t-render"])$(id).disabled=!v||bad;
  ["#r-raw","#r-clip","#r-tune"].forEach(r=>$(r).replaceChildren());
  $("#words").replaceChildren(el("small",{textContent:m.aok?"Click Transcribe to get the words. The first time, it loads an 85 MB speech engine.":"This file has no audio that can be read."}));
  estimate();
  vaultSave(f);
}
$$("[data-pick]").forEach(b=>b.onclick=()=>$("#file").click());
$("#file").onchange=e=>{const f=e.target.files[0];e.target.value="";openMedia(f)};
let dragN=0;
addEventListener("dragenter",e=>{if(e.dataTransfer?.types.includes("Files")){dragN++;$("#drop").hidden=false}});
addEventListener("dragleave",()=>{if(--dragN<=0){dragN=0;$("#drop").hidden=true}});
addEventListener("dragover",e=>e.preventDefault());
addEventListener("drop",e=>{e.preventDefault();dragN=0;$("#drop").hidden=true;const f=e.dataTransfer.files[0];if(!f)return;if(tab==="script"||tab==="time")useVoice(f);else if(/\.cube$/i.test(f.name))loadLut(f);else openMedia(f)});

/* 1. raw ingest */
function plan(){
  const r=+$("#p-res").value,cod=$("#p-cod").value,crf=+$("#p-crf").value,cap=+$("#p-cap").value*1e6,sp=$("#p-spd").value;
  let w=M.w,h=M.h;const k=r?Math.min(1,r/Math.min(w,h)):1;w=even(w*k);h=even(h*k);
  let b=w*h*Math.min(60,M.fps)*.085*2**((21-crf)/6)*(cod==="hevc"?.6:1)*{fast:1.2,medium:1,slow:.88}[sp];
  if(cap)b=Math.min(b,cap);
  const src=M.bit*(k*k<1?Math.max(.3,k*1.1):1);b=Math.max(2e5,Math.min(b,src));
  return{w,h,cod,b:Math.round(b),sp,copy:$("#p-aud").value==="copy"};
}
function estimate(){$("#p-crfv").textContent=$("#p-crf").value;if(!M){$("#p-est").textContent="—";return}if(!M.v){const s=192e3*M.dur/8;$("#p-est").textContent=M.a?"about "+mb(s)+" (M4A 192 kbps)":"—";return}const p=plan(),s=(p.b+(M.a?192e3:0))*M.dur/8;$("#p-est").textContent="about "+mb(s)+" ("+(s<M.size?Math.round((1-s/M.size)*100)+"% smaller":"no saving at this quality")+")"}
$$("#s-raw select,#s-raw input").forEach(e=>e.oninput=estimate);
async function convert(say,signal,ext,type,format,opts){
  const out=await sink(ext,type),inp=input(M.file),conv=await MB.Conversion.init({input:inp,output:new MB.Output({format,target:out.target}),tracks:"primary",showWarnings:false,...opts});
  if(!conv.isValid)throw new Error("This file cannot be converted in this browser: "+conv.discardedTracks.map(d=>d.reason.replaceAll("_"," ")).join(", ")+".");
  conv.onProgress=p=>{if(!signal.aborted)try{say(p)}catch{}};
  signal.addEventListener("abort",()=>conv.cancel());
  await conv.execute();inp.dispose();return out.blob();
}
$("#compress").onclick=()=>job("Compressing",async(say,signal)=>{
  const p=plan(),hw={fast:"prefer-hardware",medium:"no-preference",slow:"prefer-software"}[p.sp];
  const cod=await videoCodec(p.cod,{width:p.w,height:p.h,bitrate:p.b});
  const hwa=await MB.canEncodeVideo(cod,{width:p.w,height:p.h,bitrate:p.b,hardwareAcceleration:hw})?hw:"no-preference";
  const b=await convert(say,signal,"mp4","video/mp4",new MB.Mp4OutputFormat({fastStart:false}),{video:{width:p.w,height:p.h,fit:"fill",codec:cod,bitrate:p.b,hardwareAcceleration:hwa,forceTranscode:true},audio:p.copy||!M.a?{}:{codec:await audioCodec(),bitrate:192000,forceTranscode:true}});
  b.note=" · "+(b.size<M.size?Math.round((1-b.size/M.size)*100)+"% smaller":"not smaller than the original")+" · "+p.w+" × "+p.h+" · "+NAMES[cod];
  result("#r-raw",stem(M.name)+"-compressed.mp4",b,[["Open in Clipper","clip"],["Open in Color","tune"]]);
});
$("#extract").onclick=()=>job("Extracting audio",async(say,signal)=>{
  const c=await audioCodec(),b=await convert(say,signal,"m4a","audio/mp4",new MB.Mp4OutputFormat({fastStart:false}),{video:{discard:true},audio:M.acod==="aac"?{}:{codec:c,bitrate:192000}});
  result("#r-raw",stem(M.name)+"-audio.m4a",b,[["Open in Clipper","clip"]]);
});

/* sound helpers */
const RATE=48000;let actx=null;
const audio=()=>{actx=actx||new AudioContext();if(actx.state==="suspended")actx.resume();return actx};
async function pcm(sinkA,a,b,first,ch=2){ // exact slice of a track, as samples at RATE
  const n=Math.max(1,Math.round((b-a)*RATE)),off=new OfflineAudioContext(ch,n,RATE);let any=false;
  for await(const{buffer,timestamp}of sinkA.buffers(first+a,first+b)){
    const s=off.createBufferSource(),at=timestamp-first-a;s.buffer=buffer;s.connect(off.destination);
    if(at>=0)s.start(at);else if(-at<buffer.duration)s.start(0,-at);else continue;any=true;
  }
  return any?off.startRendering():new AudioBuffer({length:n,numberOfChannels:ch,sampleRate:RATE});
}
const soften=b=>{const n=Math.min(240,b.length>>1);for(let c=0;c<b.numberOfChannels;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++){d[i]*=i/n;d[b.length-1-i]*=i/n}}return b};
async function mono16(file,say,signal){
  const inp=input(file),target=new MB.BufferTarget();
  const c=await MB.Conversion.init({input:inp,output:new MB.Output({format:new MB.WavOutputFormat(),target}),tracks:"primary",showWarnings:false,video:{discard:true},audio:{codec:"pcm-s16",numberOfChannels:1,sampleRate:16000,forceTranscode:true}});
  if(!c.isValid)throw new Error("The audio in this file cannot be read.");
  c.onProgress=p=>{if(!signal.aborted)try{say(p)}catch{}};signal.addEventListener("abort",()=>c.cancel());
  await c.execute();inp.dispose();
  const d=new DataView(target.buffer);let o=12;while(o<d.byteLength-8&&d.getUint32(o)!==0x64617461)o+=8+d.getUint32(o+4,true);
  const s=new Int16Array(target.buffer.slice(o+8,o+8+(d.byteLength-o-8>>1<<1))),x=new Float32Array(s.length);for(let i=0;i<s.length;i++)x[i]=s[i]/32768;return x;
}

/* speech engines */
const script=u=>new Promise((ok,no)=>document.body.append(el("script",{src:u,onload:ok,onerror:()=>no(new Error("The speech engine did not load. Reload the page and try again."))})));
function ask(w,msg,transfer,on,signal,kill){
  return new Promise((ok,no)=>{
    const stop=()=>{w.terminate();kill();no(new Stop())};signal.addEventListener("abort",stop);
    w.onmessage=({data})=>{if(data.error)no(new Error(data.error));else if(data.s)try{on(data)}catch{}else{signal.removeEventListener("abort",stop);ok(data)}};
    w.onerror=e=>{e.preventDefault?.();w.terminate();kill();no(Object.assign(new Error("The speech engine could not start in this browser."),{worker:true}))};
    w.postMessage(msg,transfer);
  });
}
const engines={};let startMode=0; // 0: worker file, 1: worker from a blob, 2: no workers
async function engine(name,msg,on,signal){
  for(;startMode<2;startMode++)try{
    const url=BASE+name+"/core.js";
    const w=engines[name]=engines[name]||new Worker(startMode?URL.createObjectURL(new Blob(["importScripts("+JSON.stringify(url)+")"],{type:"text/javascript"})):url);
    return await ask(w,{...msg,base:BASE+name+"/"},[],on,signal,()=>engines[name]=null);
  }catch(e){if(e instanceof Stop||!(e.worker||e.name==="SecurityError"))throw e;engines[name]=null}
  return null;
}
async function hear(x,say,signal){
  const on=m=>say(m.p,m.s==="load"?"Loading the speech engine (first time only)":"Transcribing"),r=await engine("asr",{pcm:x},on,signal);
  if(r)return r.words;
  if(!window.KS_ASR)await script(BASE+"asr/core.js");
  return KS_ASR.run(x,BASE+"asr/",script,on);
}

/* 2. transcript clipper. W holds words {t,s,e,x}; x means cut */
let W=[],sel=null,hist=[],spans=[],beatEls=[],groups=[],now=-1;
$("#transcribe").onclick=()=>job("Reading audio",async(say,signal)=>{
  const m=M,x=await mono16(m.file,p=>say(p,"Reading audio"),signal),w=await hear(x,say,signal);
  if(m!==M)return;W=w;hist=[];sel=null;showWords();
  if(!W.length)$("#words").replaceChildren(el("small",{textContent:"No speech was found. The speech engine understands English only."}));
});
function group(ws,max=4,gap=.55){const g=[];ws.forEach((w,i)=>{const l=g.at(-1);if(!l||l.length>=max||w.s-ws[l.at(-1)].e>gap)g.push([i]);else l.push(i)});return g}
function showWords(){
  const box=$("#words");now=-1;box.replaceChildren();spans=W.map((w,i)=>{const s=el("span",{textContent:w.t});s.dataset.i=i;box.append(s," ");return s});
  groups=group(W);beatEls=groups.map((g,k)=>{const b=el("button",{},g.map(i=>W[i].t).join(" "),el("small",{textContent:W[g[0]].s.toFixed(1)+"s"}));b.dataset.k=k;return b});
  $("#beats").replaceChildren(...beatEls);paint();
}
function paint(){
  spans.forEach((s,i)=>{s.classList.toggle("x",!!W[i].x);s.classList.toggle("sel",!!sel&&i>=sel[0]&&i<=sel[1])});
  beatEls.forEach((b,k)=>b.classList.toggle("x",groups[k].every(i=>W[i].x)));
  const has=W.length>0,cutN=W.filter(w=>w.x).length;
  $("#cut").disabled=$("#keep").disabled=!sel;$("#undo").disabled=!hist.length;
  $("#x-video").disabled=!has||!M?.vok;["#x-audio","#x-srt","#x-xml","#x-time"].forEach(i=>$(i).disabled=!has);
  $("#beatn").textContent=groups.length+" beats"+(cutN?" · "+cutN+" words cut · "+tc(ranges().reduce((a,r)=>a+r[1]-r[0],0))+" left":"");
}
function setCut(a,b,x){hist.push(W.map(w=>!!w.x));for(let i=a;i<=b;i++)W[i].x=x;paint()}
function ranges(){ // the parts of the file that stay
  const out=[];let at=0;
  for(let i=0;i<W.length;i++)if(W[i].x){let j=i;while(W[j+1]?.x)j++;const a=Math.max(at,W[i].s-.03),b=W[j+1]?W[j+1].s-.03:W[j].e+.03;if(a-at>.02)out.push([at,a]);at=Math.max(at,b);i=j}
  if(M.dur-at>.02)out.push([at,M.dur]);return out;
}
const toOut=(t,rs)=>{let o=0;for(const[a,b]of rs){if(t<a)return o;if(t<=b)return o+t-a;o+=b-a}return o};
const kept=()=>{const rs=ranges();return W.filter(w=>!w.x).map(w=>({t:w.t,s:toOut(w.s,rs),e:toOut(w.e,rs)}))};
let anchor=0;
$("#words").onclick=e=>{const s=e.target.closest("span");if(!s)return;const i=+s.dataset.i;if(e.shiftKey&&sel)sel=[Math.min(anchor,i),Math.max(anchor,i)];else{anchor=i;sel=[i,i];$("#v1").currentTime=W[i].s+.001}paint()};
$("#words").ondblclick=e=>{const s=e.target.closest("span");if(!s)return;const i=+s.dataset.i,n=el("input",{type:"text",value:W[i].t});s.replaceWith(n);n.select();let done=false;
  const end=ok=>{if(done)return;done=true;if(ok&&n.value.trim())W[i].t=n.value.trim();const y=$("#words").scrollTop;showWords();$("#words").scrollTop=y};
  n.onblur=()=>end(true);n.onkeydown=k=>{k.stopPropagation();if(k.key==="Enter")end(true);if(k.key==="Escape")end(false)}};
$("#beats").onclick=e=>{const b=e.target.closest("button");if(!b)return;const g=groups[b.dataset.k];$("#v1").currentTime=W[g[0]].s+.001;anchor=g[0];sel=[g[0],g.at(-1)];paint();spans[g[0]].scrollIntoView({block:"nearest"})};
$("#beats").ondblclick=e=>{const b=e.target.closest("button");if(!b)return;const g=groups[b.dataset.k];setCut(g[0],g.at(-1),!g.every(i=>W[i].x))};
$("#cut").onclick=()=>sel&&setCut(...sel,true);$("#keep").onclick=()=>sel&&setCut(...sel,false);
$("#undo").onclick=()=>{const h=hist.pop();if(h){h.forEach((x,i)=>W[i].x=x);paint()}};
function follow(){
  const v=$("#v1");
  if(tab==="clip"&&W.length){
    const t=v.currentTime;
    if(!v.paused&&$("#skip").checked){for(const i in W)if(W[i].x&&t>=W[i].s-.03){const j=W.findIndex((w,k)=>k>i&&!w.x),b=j<0?W.at(-1).e+.03:W[j].s-.03;if(t<b){if(b>=M.dur-.05)v.pause();else v.currentTime=b+.001;break}}else if(W[i].s>t+.1)break}
    let k=W.findIndex(w=>w.s>t);k=k<0?W.length-1:k-1;
    if(k!==now){spans[now]?.classList.remove("now");spans[k]?.classList.add("now");now=k;const g=groups.findIndex(g=>g.includes(k));beatEls.forEach((b,i)=>b.classList.toggle("on",i===g));if(!v.paused){beatEls[g]?.scrollIntoView({block:"nearest",inline:"center"});spans[k]?.scrollIntoView({block:"nearest"})}}
  }
}
async function cutAudio(rs,put,say,p0,p1){
  const s=new MB.AudioBufferSink(M.a),tot=rs.reduce((a,r)=>a+r[1]-r[0],0);let done=0;
  for(const[a,b]of rs)for(let t=a;t<b-.0005;t+=30){const u=Math.min(b,t+30),buf=await pcm(s,t,u,0);if(rs.length>1&&u-t<30)soften(buf);await put(buf);done+=u-t;say(p0+(p1-p0)*done/tot)}
}
async function audioOut(ext,type,feed){
  const out=await sink(ext,type),o=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:false}),target:out.target}),src=new MB.AudioBufferSource({codec:await audioCodec(),bitrate:192000});
  o.addAudioTrack(src);await o.start();try{await feed(b=>src.add(b))}catch(e){await o.cancel().catch(()=>{});throw e}await o.finalize();return out.blob();
}
const goodRate=m=>Math.round(clamp(m.bit*1.1,1.5e6,m.w*m.h*Math.min(60,m.fps)*.16));
$("#x-video").onclick=()=>job("Exporting cut video",async say=>{
  const rs=ranges(),tot=rs.reduce((a,r)=>a+r[1]-r[0],0),out=await sink("mp4","video/mp4"),o=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:false}),target:out.target});
  const rot=await M.v.getRotation(),cw=await M.v.getCodedWidth(),ch=await M.v.getCodedHeight(),b=goodRate(M),cod=await videoCodec("avc",{width:even(cw),height:even(ch),bitrate:b});
  const vs=new MB.VideoSampleSource({codec:cod,bitrate:b,keyFrameInterval:2,transform:{width:even(cw),height:even(ch),fit:"fill"}}),as=M.aok?new MB.AudioBufferSource({codec:await audioCodec(),bitrate:192000}):null;
  o.addVideoTrack(vs,{rotation:rot});if(as)o.addAudioTrack(as);await o.start();
  let stop=false;
  const video=async()=>{const s=new MB.VideoSampleSink(M.v);let base=0;
    for(const[a,z]of rs){for await(const f of s.samples(a,z)){const t=Math.max(f.timestamp,a),e=Math.min(f.timestamp+f.duration,z);if(e-t>.0005&&!stop){f.setTimestamp(base+t-a);f.setDuration(e-t);await vs.add(f)}f.close();if(stop)return;say(clamp((base+t-a)/tot,0,1))}base+=z-a}vs.close()};
  try{await Promise.all([video(),as?cutAudio(rs,x=>as.add(x),()=>{if(stop)throw new Stop()},0,0).then(()=>as.close()):0])}catch(e){stop=true;await o.cancel().catch(()=>{});throw e}
  await o.finalize();const blob=await out.blob();blob.note=" · "+tc(tot)+" · cut from "+tc(M.dur);
  result("#r-clip",stem(M.name)+"-cut.mp4",blob,[["Open in Color","tune"]]);
});
$("#x-audio").onclick=()=>job("Exporting audio",async say=>{const b=await audioOut("m4a","audio/mp4",add=>cutAudio(ranges(),add,say,0,1));result("#r-clip",stem(M.name)+"-cut.m4a",b)});
const stamp=t=>{const m=Math.round(t*1000);return[m/36e5,m/6e4%60,m/1e3%60].map(x=>String(Math.floor(x)).padStart(2,"0")).join(":")+","+String(m%1000).padStart(3,"0")};
$("#x-srt").onclick=()=>{const ws=kept();if(!ws.length)return toast("Every word is cut.");const g=group(ws,7,.7);save(stem(M.name)+".srt",g.map((l,i)=>{const nx=g[i+1]?ws[g[i+1][0]].s:1e9;return(i+1)+"\n"+stamp(ws[l[0]].s)+" --> "+stamp(Math.min(ws[l.at(-1)].e+.15,nx))+"\n"+l.map(k=>ws[k].t).join(" ")+"\n"}).join("\n"))};
$("#x-xml").onclick=()=>{ // Final Cut 7 XML, opens in Premiere Pro and DaVinci Resolve
  const esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])),fps=M.v?M.fps:30,tb=Math.round(fps),nt=Math.abs(fps-tb)>.01?"TRUE":"FALSE",real=nt==="TRUE"?tb*1000/1001:tb,F=t=>Math.round(t*real),rate=`<rate><timebase>${tb}</timebase><ntsc>${nt}</ntsc></rate>`,n=esc(M.name),total=F(M.dur);
  let first=true;const file=()=>first?(first=false,`<file id="f1"><name>${n}</name><pathurl>${encodeURIComponent(M.name)}</pathurl>${rate}<duration>${total}</duration><media>${M.v?`<video><samplecharacteristics><width>${M.w}</width><height>${M.h}</height></samplecharacteristics></video>`:""}<audio><channelcount>${M.ach||2}</channelcount></audio></media></file>`):`<file id="f1"/>`;
  const items=(k,ty)=>{let at=0;return ranges().map(([a,b],i)=>{const i0=F(a),i1=F(b),s=at;at+=i1-i0;return`<clipitem id="${k}${i+1}"><name>${n}</name><duration>${total}</duration>${rate}<start>${s}</start><end>${at}</end><in>${i0}</in><out>${i1}</out>${file()}<sourcetrack><mediatype>${ty}</mediatype><trackindex>1</trackindex></sourcetrack></clipitem>`}).join("\n")};
  const len=ranges().reduce((s,[a,b])=>s+F(b)-F(a),0);
  save(stem(M.name)+".xml",`<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="5"><sequence id="s1"><name>${esc(stem(M.name))} cut</name><duration>${len}</duration>${rate}<media>${M.v?`<video><format><samplecharacteristics>${rate}<width>${M.w}</width><height>${M.h}</height></samplecharacteristics></format><track>\n${items("v","video")}\n</track></video>`:""}<audio><track>\n${items("a","audio")}\n</track></audio></media></sequence></xmeml>`);
};
$("#x-time").onclick=()=>job("Building the timeline",async say=>{
  const ws=kept(),rs=ranges(),tot=rs.reduce((a,r)=>a+r[1]-r[0],0);if(!ws.length)throw new Error("Every word is cut.");
  if(tot>1200)throw new Error("The cut is longer than 20 minutes. Cut it shorter for the kinetic timeline.");
  const buf=new AudioBuffer({length:Math.ceil(tot*RATE)+RATE,numberOfChannels:1,sampleRate:RATE});let at=0;
  await cutAudio(rs,b=>{const a=b.getChannelData(0),c=b.getChannelData(1),d=buf.getChannelData(0);for(let i=0;i<b.length&&at+i<d.length;i++)d[at+i]=(a[i]+c[i])/2;at+=b.length},say,0,1);
  setVoice(buf,stem(M.name)+" (cut)");$("#script").value=ws.map(w=>w.t).join(" ");build(ws,tot);go("time");
});

/* 3. script and voice */
let vo=null,voName="",peaks=null; // vo: AudioBuffer
function setVoice(b,name){vo=b;voName=name;peaks=null}
const tokens=s=>s.split(/\n+/).flatMap(l=>{const w=l.trim().split(/\s+/).filter(Boolean);return w.map((t,i)=>({t,end:i===w.length-1||/[.!?…:;]["')\]]*$/.test(t)}))});
function beatsOf(ws){const out=[];let c=[];ws.forEach((w,i)=>{const p=ws[i-1];if(c.length&&(c.length>=4||p?.end||(w.s!=null&&p?.e!=null&&w.s-p.e>.6))){out.push(c);c=[]}c.push(w)});if(c.length)out.push(c);return out}
function summary(){const n=tokens($("#script").value),b=beatsOf(n).length;$("#beatsum").textContent=n.length?n.length+" words in "+b+" beats, max 4 words each, timed to the voiceover. About "+tc(n.length/(2.6*+$("#speed").value))+" long.":"Write a script to see its beats."}
$("#script").oninput=()=>{summary();keepAll()};$("#speed").oninput=summary;
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
function fit(ws,heard,a,b){ // give script words the times of the words that were heard
  const n=ws.length,m=heard.length,A=ws.map(w=>norm(w.t)),B=heard.map(w=>norm(w.t)),D=Array.from({length:n+1},()=>new Uint16Array(m+1));
  for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)D[i][j]=A[i]===B[j]?D[i+1][j+1]+1:Math.max(D[i+1][j],D[i][j+1]);
  for(let i=0,j=0;i<n&&j<m;)if(A[i]===B[j]){ws[i].s=heard[j].s;ws[i].e=heard[j].e;i++;j++}else if(D[i+1][j]>=D[i][j+1])i++;else j++;
  for(let i=0;i<n;i++)if(ws[i].s==null){let k=i;while(k<n&&ws[k].s==null)k++;const s=i?ws[i-1].e:a,e=k<n?ws[k].s:Math.max(s,b),len=ws.slice(i,k).reduce((q,w)=>q+w.t.length+1,0);let t=s;for(let q=i;q<k;q++){ws[q].s=t;t+=(e-s)*(ws[q].t.length+1)/len;ws[q].e=t}i=k-1}
  return ws;
}
const down16=async b=>{const o=new OfflineAudioContext(1,Math.ceil(b.duration*16000),16000),s=o.createBufferSource();s.buffer=b;s.connect(o.destination);s.start();return(await o.startRendering()).getChannelData(0)};
$("#gen").onclick=()=>job("Generating voiceover",async(say,signal)=>{
  const text=$("#script").value.trim(),ws=tokens(text);if(!ws.length)throw new Error("Write a script first.");
  const lines=[];let c=[];ws.forEach(w=>{c.push(w);if(w.end||c.length>=40){lines.push(c);c=[]}});if(c.length)lines.push(c);
  const say1=t=>t.replace(/\b[A-Z]{4,}\b/g,x=>x[0]+x.slice(1).toLowerCase());
  const r=await engine("tts",{lines:lines.map(l=>say1(l.map(w=>w.t).join(" "))),sid:+$("#voice").value,speed:+$("#speed").value},m=>say(m.p*(m.s==="load"?1:.9),m.s==="load"?"Loading the voice engine (first time only)":"Generating voiceover"),signal);
  if(!r)throw new Error("The voice engine cannot start in this browser. Use your own recording instead.");
  const gap=Math.round(r.rate*.16),len=r.parts.reduce((a,p)=>a+p.length+gap,0)+Math.round(r.rate*.3),buf=new AudioBuffer({length:len,numberOfChannels:1,sampleRate:r.rate}),d=buf.getChannelData(0);let at=0;const spansT=[];
  for(const p of r.parts){d.set(p,at);spansT.push([at/r.rate,(at+p.length)/r.rate]);at+=p.length+gap}
  let heard=null;try{heard=await hear(await down16(buf),say,signal)}catch(e){if(e instanceof Stop)throw e}
  lines.forEach((l,i)=>{const[a,b]=spansT[i];fit(l,heard?heard.filter(w=>w.s>=a-.1&&w.s<b):[],a,b)});
  setVoice(buf,"voiceover-"+$("#voice").selectedOptions[0].text.slice(0,7).replace(" ","-").toLowerCase());build(ws,buf.duration);go("time");
});
async function useVoice(f){
  if(!f)return;
  await job("Reading your recording",async(say,signal)=>{
    const x=await mono16(f,p=>say(p,"Reading your recording"),signal);if(x.length>16000*1200)throw new Error("Use a recording shorter than 20 minutes.");
    const heard=await hear(x,say,signal),inp=input(f),a=await inp.getPrimaryAudioTrack(),dur=x.length/16000,buf=await pcm(new MB.AudioBufferSink(a),0,dur,0,1);inp.dispose();
    const demo=$("#script").value.trim()===DEMO;let ws=demo?[]:tokens($("#script").value);
    if(ws.length)fit(ws,heard,0,dur);else{ws=heard;$("#script").value=ws.map(w=>w.t).join(" ")}
    if(!ws.length)throw new Error("No speech was found. The speech engine understands English only.");
    setVoice(buf,f.name);build(ws,dur);go("time");
  });
}
$("#usevo").onclick=()=>$("#vofile").click();$("#vofile").onchange=e=>{const f=e.target.files[0];e.target.value="";useVoice(f)};

/* 4. kinetic timeline. scenes: [{s,bg,words:[{t,s,font,size,fg,anim,box,nl,dx,dy}]}] */
const DEMO="Welcome to KINETIC Studio.\nClick ANY word\nPick your STYLE.";
const FONTS={black:'400 {}px "Arial Black","Archivo Black",Impact,sans-serif',serif:'700 {}px Georgia,Gelasio,serif',italic:'italic 700 {}px Georgia,Gelasio,serif',mono:'500 {}px Menlo,ui-monospace,Consolas,monospace'};
const SMALL=new Set("a an the to of in on at by for and or but is are was be it its as if so do we i my your you our with from that this".split(" "));
const COLORS=["#FAF9F6","#FFFFFF","#F3EBDD","#E2E5EC","#1B2A41","#111111","#000000","#FCEFC2","#FADADD","#DCE7FA","#DDF7E3","#ECE2FA"];
let scenes=[],total=6,cur=0,word=0,T=0,playing=null,node=null;
function build(ws,dur){
  const bg=scenes[0]?.bg||"#FAF9F6",fg=scenes[0]?.words[0]?.fg||"#111111";
  scenes=beatsOf(ws).map((b,k)=>({s:k?Math.max(0,b[0].s-.04):0,bg,words:b.map((w,i)=>{
    const sm=SMALL.has(norm(w.t)),caps=/[A-Z]{2,}/.test(w.t),last=i===b.length-1,font=caps?"black":sm&&b.length>1?"mono":last&&b.length>1?"italic":k%3===2&&!i?"black":"serif";
    return{t:w.t,s:w.s,font,size:sm&&b.length>1?44:caps?104:w.t.length>10?78:92,fg,anim:caps?"slam":last?"rise":"pop",box:!sm&&!caps&&(last||(!i&&k%2===0)),nl:i>0&&!sm&&!(SMALL.has(norm(b[i-1].t))&&i===1&&!caps),dx:0,dy:0}})}));
  total=Math.max(dur,ws.at(-1).e||0);cur=word=0;T=0;pause();refresh();keepAll();
}
const keepAll=()=>store.set("work",{script:$("#script").value,scenes,total,ratio:$("#ratio").value});
const size=()=>$("#ratio").value.split("x").map(Number);
function layout(c,sc,W0,H0){
  const K=1.24*Math.min(W0,H0)/1080,maxW=W0*.88,lines=[];let l=null;
  for(const w of sc.words){let f=w.size*K;c.font=FONTS[w.font].replace("{}",f);let tw=c.measureText(w.t).width;const pad=w.box?f*.2:0;
    if(tw+pad*2>maxW){f*=maxW/(tw+pad*2);c.font=FONTS[w.font].replace("{}",f);tw=c.measureText(w.t).width}
    const it={w,f,tw,pad,bw:tw+pad*2,h:f*1.32},g=26*K;
    if(!l||w.nl||l.w+g+it.bw>maxW){l={w:it.bw,h:it.h,it:[it]};lines.push(l)}else{l.w+=g+it.bw;l.h=Math.max(l.h,it.h);l.it.push(it)}}
  const g=18*K;let y=(H0-lines.reduce((a,x)=>a+x.h+g,-g))/2;const out=[];
  for(const x of lines){let px=(W0-x.w)/2;for(const it of x.it){out.push({...it,x:px+it.bw/2+it.w.dx*K,y:y+x.h/2+it.w.dy*K,K});px+=it.bw+26*K}y+=x.h+g}
  return out;
}
function frame(c,W0,H0,t,sc,live){
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.fillStyle=sc.bg;c.fillRect(0,0,W0,H0);
  for(const b of layout(c,sc,W0,H0)){
    const p=live?clamp((t-b.w.s+.04)/.28,0,1):1;if(p<=0)continue;
    const e=1-(1-p)**3,back=1+2.2*(p-1)**3+1.2*(p-1)**2;let s=1,dx=0,dy=0;
    if(p<1){if(b.w.anim==="pop")s=.55+.45*back;if(b.w.anim==="slide")dx=(e-1)*220*b.K;if(b.w.anim==="slam")s=2.3-1.3*e;if(b.w.anim==="rise")dy=(1-e)*70*b.K}
    c.setTransform(s,0,0,s,b.x+dx,b.y+dy);c.globalAlpha=Math.min(1,p*2.2);c.fillStyle=c.strokeStyle=b.w.fg;
    c.font=FONTS[b.w.font].replace("{}",b.f);c.textAlign="center";c.textBaseline="middle";c.fillText(b.w.t,0,b.f*.03);
    if(b.w.box){c.lineWidth=Math.max(2,5*b.K);c.setLineDash([13*b.K,8*b.K]);c.beginPath();c.roundRect(-b.bw/2,-b.f*.62,b.bw,b.f*1.24,16*b.K);c.stroke();c.setLineDash([])}
  }
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;
}
const at=t=>{let i=scenes.length-1;while(i>0&&scenes[i].s>t+1e-4)i--;return i};
const K=$("#k"),kc=K.getContext("2d");
function draw(){
  if(!scenes.length||$("#s-time").hidden)return;
  const[w,h]=size(),r=$("#kstage").getBoundingClientRect(),z=Math.min((r.width-48)/w,(r.height-48)/h,1),d=Math.min(2,devicePixelRatio||1),pw=Math.round(w*z*d),ph=Math.round(h*z*d);
  if(K.width!==pw||K.height!==ph){K.width=pw;K.height=ph;K.style.width=pw/d+"px";K.style.height=ph/d+"px"}
  frame(kc,pw,ph,T,scenes[cur],!!playing);
  $("#clock").textContent=T.toFixed(2).padStart(5,"0")+"s / "+total.toFixed(2)+"s • Scene "+(cur+1)+" / "+scenes.length;
  const x=8+T*PX;$("#head").style.left=x+"px";
  if(playing){const L=$("#lane");if(x>L.scrollLeft+L.clientWidth-60||x<L.scrollLeft)L.scrollLeft=x-60}
}
new ResizeObserver(()=>draw()).observe($("#kstage"));
let PX=90;
function drawTrack(){
  const tr=$("#track"),L=$("#lane").clientWidth||600;PX=Math.max(72,Math.min(160,(L-24)/total));tr.style.width=16+total*PX+"px";
  const bs=scenes.map((s,i)=>{
    const e=scenes[i+1]?.s??total,
      pull=el("span",{className:"tl-pull",title:"Pull edge to resize text block"}),
      b=el("button",{className:"tl-blk"+(i===cur?" on":""),title:s.words.map(w=>w.t).join(" ")+" (drag to move, pull right edge to resize)"},s.words.map(w=>w.t).join(" "),el("small",{textContent:s.s.toFixed(1)+"s · "+(e-s.s).toFixed(1)+"s"}),pull);
    b.style.left=8+s.s*PX+"px";b.style.width=Math.max(18,(e-s.s)*PX-3)+"px";
    b.onpointerdown=ev=>{
      ev.stopPropagation();pause();
      const isPull=ev.target===pull,x0=ev.clientX,s0=s.s,e0=e,tot0=total;
      let moved=false;
      const move=m=>{
        const dx=(m.clientX-x0)/PX;
        if(Math.abs(m.clientX-x0)>3)moved=true;
        if(!moved)return;
        if(isPull){
          const minDur=0.3,newDur=Math.max(minDur,(e0-s0)+dx),delta=newDur-(e0-s0);
          for(let j=i+1;j<scenes.length;j++)scenes[j].s=Math.max(0.3*j,scenes[j].s+delta);
          total=Math.max(0.5,tot0+delta);
          b.style.width=Math.max(18,newDur*PX-3)+"px";
          b.querySelector("small").textContent=s.s.toFixed(1)+"s · "+newDur.toFixed(1)+"s";
        }else if(i>0){
          const minS=scenes[i-1].s+0.3,maxS=(scenes[i+1]?.s??total)-0.3;
          s.s=clamp(s0+dx,minS,Math.max(minS,maxS));
          b.style.left=8+s.s*PX+"px";
          b.querySelector("small").textContent=s.s.toFixed(1)+"s · "+((scenes[i+1]?.s??total)-s.s).toFixed(1)+"s";
        }
      };
      const up=()=>{
        removeEventListener("pointermove",move);removeEventListener("pointerup",up);
        cur=i;word=0;T=s.s;if(moved)keepAll();refresh();
      };
      addEventListener("pointermove",move);addEventListener("pointerup",up);
    };
    return b;
  });
  const ww=Math.min(16000,Math.round(total*PX)),wv=el("canvas",{id:"wave",width:ww,height:34}),c=wv.getContext("2d");c.fillStyle=getComputedStyle(document.body).color;
  if(vo){if(!peaks||peaks.length!==ww>>2){const d=vo.getChannelData(0),n=ww>>2;peaks=new Float32Array(n);const st=total*vo.sampleRate/n;for(let i=0;i<n;i++){let m=0;for(let j=i*st|0;j<(i+1)*st&&j<d.length;j+=8)m=Math.max(m,Math.abs(d[j]));peaks[i]=m}}c.globalAlpha=.6;peaks.forEach((p,i)=>{const h=Math.max(1,p*30);c.fillRect(i*4,17-h/2,2.5,h)})}
  else{c.globalAlpha=.7;c.font="13px Inter,sans-serif";c.fillText("No voiceover yet. Make one in stage 3.",10,21)}
  wv.title=voName;tr.replaceChildren(...bs,wv,el("div",{id:"head"}));
}
$("#lane").onpointerdown=e=>{if(e.target.closest("button"))return;const r=$("#track").getBoundingClientRect();if(e.clientY-r.top>102)return;const was=!!playing;pause();T=clamp((e.clientX-r.left-8)/PX,0,total-.01);cur=at(T);word=0;refresh();if(was)play()};
function refresh(){word=clamp(word,0,scenes[cur].words.length-1);panel();drawTrack();draw()}
function panel(){
  const s=scenes[cur],w=s.words[word];
  $("#chips").replaceChildren(...s.words.map((x,i)=>el("button",{textContent:x.t,className:i===word?"on":"",onclick:()=>{word=i;panel()}})));
  if(document.activeElement!==$("#w-text"))$("#w-text").value=w.t;
  $("#w-font").value=w.font;$("#w-size").value=w.size;$("#w-sizev").textContent=w.size+"px";$("#w-anim").value=w.anim;$("#w-box").classList.toggle("on",w.box);$("#w-nl").classList.toggle("on",w.nl);$("#w-pos").textContent="("+Math.round(w.dx)+", "+Math.round(w.dy)+")";
  for(const[k,v]of[["bg",s.bg],["fg",w.fg]]){const b=$(`[data-c=${k}]`);b.children[0].style.background=v;if(document.activeElement!==b.children[1])b.children[1].value=v.toUpperCase()}
}
const edit=f=>{f(scenes[cur].words[word],scenes[cur]);panel();draw();keepAll()};
$("#w-text").oninput=e=>{if(e.target.value.trim())edit(w=>w.t=e.target.value.trim())};$("#w-text").onchange=()=>drawTrack();
$("#w-font").onchange=e=>edit(w=>w.font=e.target.value);$("#w-size").oninput=e=>edit(w=>w.size=+e.target.value);$("#w-anim").onchange=e=>{edit(w=>w.anim=e.target.value);replay()};
$("#w-box").onclick=()=>edit(w=>w.box=!w.box);$("#w-nl").onclick=()=>edit(w=>w.nl=!w.nl);
$$("[data-n]").forEach(b=>b.onclick=()=>edit(w=>{if(b.dataset.n==="0")w.dx=w.dy=0;else{const[x,y]=b.dataset.n.split(",");w.dx+=+x;w.dy+=+y}}));
const align=()=>edit((w,s)=>s.words.forEach(x=>x.dx=x.dy=0));$("#align").onclick=align;
$$("[data-c]").forEach(box=>{
  const k=box.dataset.c,set=(v,all)=>{edit((w,s)=>{if(k==="bg")(all?scenes:[s]).forEach(x=>x.bg=v);else(all?scenes.flatMap(x=>x.words):[w]).forEach(x=>x.fg=v)})},cur1=()=>k==="bg"?scenes[cur].bg:scenes[cur].words[word].fg;
  const hex=el("input",{type:"text",maxLength:7,id:"hex-"+k,oninput:e=>{if(/^#[0-9a-f]{6}$/i.test(e.target.value))set(e.target.value)}});hex.setAttribute("aria-label","Hex color");
  const sw=el("button",{className:"sw",title:"Open the color palette",onclick:e=>{e.stopPropagation();const open=box.parentNode.querySelector(".pal");$$(".pal").forEach(p=>p.remove());if(open)return;
    const pick=el("input",{type:"color",value:cur1(),oninput:x=>set(x.target.value)}),p=el("div",{className:"pal",onclick:x=>x.stopPropagation()},...COLORS.map(c=>{const b=el("button",{title:c,onclick:()=>{set(c);p.remove()}});b.style.background=c;return b}),el("label",{},"Custom color",pick));box.after(p)}});
  box.append(sw,hex,el("button",{textContent:"Apply All",onclick:()=>set(cur1(),true)}));
});
addEventListener("click",()=>$$(".pal").forEach(p=>p.remove()));
$("#ratio").onchange=()=>{draw();keepAll()};
let grab=null;
K.onpointerdown=e=>{pause();const r=K.getBoundingClientRect(),q=K.width/r.width,x=(e.clientX-r.left)*q,y=(e.clientY-r.top)*q,l=layout(kc,scenes[cur],K.width,K.height),i=l.findIndex(b=>Math.abs(x-b.x)<b.bw/2+8&&Math.abs(y-b.y)<b.h/2);if(i<0)return;word=i;panel();draw();K.setPointerCapture(e.pointerId);const all=e.shiftKey||e.altKey;grab={x,y,q,K:l[i].K,all,base:scenes[cur].words.map(w=>({dx:w.dx,dy:w.dy})),dx:scenes[cur].words[i].dx,dy:scenes[cur].words[i].dy,r}};
K.onpointermove=e=>{if(!grab)return;const x=(e.clientX-grab.r.left)*grab.q-grab.x,y=(e.clientY-grab.r.top)*grab.q-grab.y;if(Math.hypot(x,y)<5&&!grab.m)return;grab.m=1;edit((w,s)=>{if(grab.all)s.words.forEach((u,k)=>{u.dx=grab.base[k].dx+x/grab.K;u.dy=grab.base[k].dy+y/grab.K});else{w.dx=grab.dx+x/grab.K;w.dy=grab.dy+y/grab.K}})};
K.onpointerup=K.onpointercancel=()=>grab=null;
function play(until){
  if(!scenes.length)return;pause();if(T>=total-.02)T=0;
  const a=audio(),t0=a.currentTime+.03;if(vo){node=a.createBufferSource();node.buffer=vo;node.connect(a.destination);if(T<vo.duration)node.start(t0,T)}
  playing={t0,from:T,until:until||total};$("#play").textContent="Pause";
}
function pause(){if(node){try{node.stop()}catch{}node=null}if(playing){playing=null;$("#play").textContent="Play";cur=at(Math.max(0,T-.001));word=0;if(scenes.length&&tab==="time"){panel();drawTrack();draw()}}}
function replay(){pause();T=scenes[cur].s;play(scenes[cur+1]?.s??total)}
$("#play").onclick=()=>playing?pause():play();$("#restart").onclick=()=>{pause();T=0;cur=0;refresh();play()};$("#replay").onclick=replay;
$("#render").onclick=()=>{go("time");job("Rendering kinetic video",async say=>{
  const[w,h]=size(),fps=30,n=Math.ceil(total*fps),b=6e6,cod=await videoCodec("avc",{width:w,height:h,bitrate:b}),cv=el("canvas",{width:w,height:h}),c=cv.getContext("2d");
  await Promise.all(Object.values(FONTS).map(f=>document.fonts.load(f.replace("{}",90)).catch(()=>{})));
  const out=await sink("mp4","video/mp4"),o=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:false}),target:out.target}),vs=new MB.CanvasSource(cv,{codec:cod,bitrate:b,keyFrameInterval:2}),as=vo?new MB.AudioBufferSource({codec:await audioCodec(),bitrate:192000}):null;
  o.addVideoTrack(vs,{frameRate:fps});if(as)o.addAudioTrack(as);await o.start();
  try{if(as){const off=new OfflineAudioContext(2,Math.ceil(total*RATE),RATE),s=off.createBufferSource();s.buffer=vo;s.connect(off.destination);s.start();await as.add(await off.startRendering());as.close()}
    for(let i=0;i<n;i++){const t=i/fps;frame(c,w,h,t,scenes[at(t)],true);await vs.add(t,1/fps);if(i%5===0){say(i/n);await new Promise(r=>setTimeout(r))}}}
  catch(e){await o.cancel().catch(()=>{});throw e}
  await o.finalize();const r=await out.blob();r.note=" · "+w+" × "+h+" · "+tc(total);result("#r-time","kinetic-"+$("#ratio").selectedOptions[0].text.split(" ")[1].toLowerCase()+".mp4",r,[["Open in Color","tune"]]);
})};

/* 5. color and master */
const ADJ={"Color & LUT":[["exp","Exposure",-2,2,0,.01],["con","Contrast",.5,2,1,.01],["sat","Saturation",0,2,1,.01],["gam","Gamma",.4,2.2,1,.01],["wrm","Warmth",-1,1,0,.01],["shp","Sharpen",0,3,0,.1],["vig","Vignette",0,1,0,.01],["zom","Zoom",1,3,1,.01],["mix","LUT Mix %",0,100,100,1]],"Audio Polish":[["gain","Gain (dB)",-18,18,0,.5],["lo","EQ Low (100Hz)",-12,12,0,.5],["mid","EQ Mid (1kHz)",-12,12,0,.5],["hi","EQ High (8kHz)",-12,12,0,.5]],"Speed & Fades":[["spd","Speed",.5,2,1,.05],["fin","Fade In (s)",0,5,0,.1],["fout","Fade Out (s)",0,5,0,.1]]};
const A={comp:false};
for(const[t,l]of Object.entries(ADJ)){
  const c=el("div",{className:"card"},el("h2",{textContent:t}));c.style.background="none";
  for(const[k,n,a,b,d,s]of l){A[k]=d;const o=el("output",{textContent:d.toFixed(s<.1?2:s<1?1:0)}),r=el("input",{type:"range",min:a,max:b,step:s,value:d,id:"a-"+k,oninput:()=>{A[k]=+r.value;o.textContent=A[k].toFixed(s<.1?2:s<1?1:0);live()}});r.ondblclick=()=>{r.value=d;r.oninput()};c.append(el("label",{className:"adj"},n,r,o))}
  if(t[0]==="C")c.append(el("div",{className:"row"},el("button",{textContent:"Load LUT (.cube)",onclick:()=>$("#lutfile").click()}),el("small",{id:"lutname",textContent:"No LUT"})));
  if(t[0]==="A")c.append(el("label",{className:"chk"},el("input",{type:"checkbox",id:"a-comp",onchange:e=>{A.comp=e.target.checked;live()}}),"Enable Voice Compressor (-18 dB, 3:1)"));
  $("#adj").insertBefore(c,$("#r-tune"));
}
$("#t-reset").onclick=()=>{for(const l of Object.values(ADJ))for(const[k,,,,d]of l){const r=$("#a-"+k);r.value=d;r.oninput()}$("#a-comp").checked=A.comp=false;lut=null;$("#lutname").textContent="No LUT";live()};
let lut=null;
async function loadLut(f){if(!f)return;const v=[];let n=0;for(const l of(await f.text()).split(/\r?\n/)){const m=l.match(/^LUT_3D_SIZE\s+(\d+)/);if(m)n=+m[1];else if(/^\s*-?[\d.]/.test(l))v.push(...l.trim().split(/\s+/).slice(0,3).map(Number),1)}
  if(!n||v.length!==n**3*4)return toast("This is not a 3D .cube LUT.");lut={n,d:new Float32Array(v)};$("#lutname").textContent=f.name;live()}
$("#lutfile").onchange=e=>{loadLut(e.target.files[0]);e.target.value=""};
class Grade{
  constructor(cv){this.cv=cv;const g=this.g=cv.getContext("webgl2",{preserveDrawingBuffer:true});if(!g)throw new Error("Color needs WebGL, which is off in this browser.");
    const sh=(t,s)=>{const x=g.createShader(t);g.shaderSource(x,"#version 300 es\nprecision highp float;precision highp sampler3D;\n"+s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(x));return x},p=this.p=g.createProgram();
    g.attachShader(p,sh(g.VERTEX_SHADER,"out vec2 v;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);v=vec2(q.x,1.-q.y);gl_Position=vec4(q*2.-1.,0,1);}"));
    g.attachShader(p,sh(g.FRAGMENT_SHADER,`in vec2 v;out vec4 o;uniform sampler2D im;uniform sampler3D lu;uniform vec2 px;uniform float ex,co,sa,ga,wa,sp,vi,zo,mi,ls,fa;
void main(){vec2 u=(v-.5)/zo+.5;vec3 c=texture(im,u).rgb;
if(sp>0.){vec3 b=(texture(im,u+vec2(px.x,0)).rgb+texture(im,u-vec2(px.x,0)).rgb+texture(im,u+vec2(0,px.y)).rgb+texture(im,u-vec2(0,px.y)).rgb)*.25;c+=(c-b)*sp;}
c*=exp2(ex);c*=vec3(1.+wa*.18,1.+wa*.02,1.-wa*.18);c=(c-.5)*co+.5;c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,sa);c=pow(clamp(c,0.,1.),vec3(1./ga));
if(ls>0.)c=mix(c,texture(lu,c*(ls-1.)/ls+.5/ls).rgb,mi);c*=1.-vi*smoothstep(.35,.95,length((v-.5)*1.25));o=vec4(clamp(c,0.,1.)*fa,1);}`));
    g.linkProgram(p);g.useProgram(p);this.u=n=>g.getUniformLocation(p,n);
    const tex=(u,t)=>{const x=g.createTexture();g.activeTexture(g.TEXTURE0+u);g.bindTexture(t,x);for(const k of[g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])if(t!==g.TEXTURE_2D||k!==g.TEXTURE_WRAP_R)g.texParameteri(t,k,g.CLAMP_TO_EDGE);g.texParameteri(t,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(t,g.TEXTURE_MAG_FILTER,g.LINEAR)};
    tex(1,g.TEXTURE_3D);g.texImage3D(g.TEXTURE_3D,0,g.RGBA16F,1,1,1,0,g.RGBA,g.FLOAT,new Float32Array(4));tex(0,g.TEXTURE_2D);g.uniform1i(this.u("lu"),1);this.l=null}
  draw(src,w,h,fade){const g=this.g,f=(n,x)=>g.uniform1f(this.u(n),x);
    if(lut!==this.l){this.l=lut;if(lut){g.activeTexture(g.TEXTURE1);g.texImage3D(g.TEXTURE_3D,0,g.RGBA16F,lut.n,lut.n,lut.n,0,g.RGBA,g.FLOAT,lut.d);g.activeTexture(g.TEXTURE0)}}
    g.viewport(0,0,this.cv.width,this.cv.height);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,src);g.uniform2f(this.u("px"),1/w,1/h);
    f("ex",A.exp);f("co",A.con);f("sa",A.sat);f("ga",A.gam);f("wa",A.wrm);f("sp",A.shp);f("vi",A.vig);f("zo",A.zom);f("mi",A.mix/100);f("ls",lut?lut.n:0);f("fa",fade);g.drawArrays(g.TRIANGLE_STRIP,0,4)}
}
const fade=(t,d)=>clamp(Math.min(A.fin?t/A.fin:1,A.fout?(d-t)/A.fout:1),0,1);
function chain(ctx,from){const n={gain:ctx.createGain(),lo:ctx.createBiquadFilter(),mid:ctx.createBiquadFilter(),hi:ctx.createBiquadFilter(),comp:ctx.createDynamicsCompressor(),mk:ctx.createGain()};
  n.lo.type="lowshelf";n.lo.frequency.value=100;n.mid.type="peaking";n.mid.frequency.value=1000;n.mid.Q.value=.9;n.hi.type="highshelf";n.hi.frequency.value=8000;
  from.connect(n.gain).connect(n.lo).connect(n.mid).connect(n.hi);n.set=()=>{n.gain.gain.value=10**(A.gain/20);n.lo.gain.value=A.lo;n.mid.gain.value=A.mid;n.hi.gain.value=A.hi;n.hi.disconnect();n.comp.disconnect();if(A.comp){n.comp.threshold.value=-18;n.comp.ratio.value=3;n.comp.attack.value=.01;n.comp.release.value=.15;n.hi.connect(n.comp).connect(n.mk)}else n.hi.connect(n.mk)};n.set();n.mk.connect(ctx.destination);return n}
const v2=$("#v2");let grade=null,mix=null,stop4=0,dirty=true;
function live(){dirty=true;mix?.set();v2.playbackRate=A.spd}
function look(){
  if(!M?.v||v2.readyState<2)return;
  try{grade=grade||new Grade($("#g"))}catch(e){$("#g").hidden=true;v2.hidden=false;v2.style.display="";toast(e.message);look=()=>{};return}
  if(v2.paused&&!dirty)return;dirty=false;
  const z=Math.min(1,1280/Math.max(M.w,M.h)),w=even(M.w*z),h=even(M.h*z),g=$("#g");if(g.width!==w||g.height!==h){g.width=w;g.height=h}
  const f=fade(v2.currentTime/A.spd,M.dur/A.spd);grade.draw(v2,v2.videoWidth,v2.videoHeight,v2.paused?1:f);if(mix)mix.mk.gain.value=f;
  $("#t-seek").value=v2.currentTime/M.dur;$("#t-clock").textContent=tc(v2.currentTime);
  if(stop4&&v2.currentTime>=stop4){v2.pause();stop4=0}
}
for(const e of["seeked","loadeddata","pause"])v2.addEventListener(e,()=>dirty=true);
v2.onplay=()=>$("#t-play").textContent="Pause";v2.onpause=()=>$("#t-play").textContent="Play";
function start2(){if(!mix)mix=chain(audio(),audio().createMediaElementSource(v2));audio();v2.playbackRate=A.spd;v2.play().catch(()=>{})}
$("#t-play").onclick=()=>{stop4=0;v2.paused?start2():v2.pause()};
$("#t-4s").onclick=()=>{if(v2.currentTime>M.dur-1)v2.currentTime=0;stop4=v2.currentTime+4*A.spd;start2()};
$("#t-seek").oninput=e=>{if(M)v2.currentTime=e.target.value*M.dur};
function stretch(x,k,n){ // change speed, keep pitch
  const N=1440,H=N/2,S=360,o=new Float32Array(n+N),win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));let prev=0;
  for(let q=0;q*H<n;q++){const want=Math.round(q*H*k);let best=want;
    if(q){let hi=-1e9;const ref=prev+H;for(let d=-S;d<=S;d+=6){const p=want+d;if(p<0)continue;let c=0,e=1e-6;for(let i=0;i<H;i+=8){const a=x[p+i]||0;c+=a*(x[ref+i]||0);e+=a*a}c/=Math.sqrt(e);if(c>hi){hi=c;best=p}}}
    for(let i=0;i<N;i++)o[q*H+i]+=(x[best+i]||0)*(q||i>=H?win[i]:1);prev=best}
  return o.subarray(0,n);
}
$("#t-render").onclick=()=>{v2.pause();job("Rendering full video",async say=>{
  const m=M,k=A.spd,D=m.dur/k,w=even(m.w),h=even(m.h),b=goodRate(m),cod=await videoCodec("avc",{width:w,height:h,bitrate:b}),cv=el("canvas",{width:w,height:h}),gr=new Grade(cv);
  const out=await sink("mp4","video/mp4"),o=new MB.Output({format:new MB.Mp4OutputFormat({fastStart:false}),target:out.target}),vs=new MB.CanvasSource(cv,{codec:cod,bitrate:b,keyFrameInterval:2}),as=m.aok?new MB.AudioBufferSource({codec:await audioCodec(),bitrate:192000}):null;
  o.addVideoTrack(vs);if(as)o.addAudioTrack(as);await o.start();let dead=false;
  const video=async()=>{let last=-1;for await(const c of new MB.CanvasSink(m.v,{poolSize:2}).canvases(0,m.dur)){if(dead)return;const t=Math.max(0,c.timestamp)/k;if(t-last<1/62)continue;last=t;gr.draw(c.canvas,m.w,m.h,fade(t,D));await vs.add(t,c.duration/k);say(clamp(t/D,0,1))}vs.close()};
  const sound=async()=>{const s=new MB.AudioBufferSink(m.a),LEN=30;
    for(let t=0;t<m.dur-.001;t+=LEN){if(dead)return;const u=Math.min(m.dur,t+LEN),pre=Math.min(1,t),post=k===1?0:.2,src=await pcm(s,t-pre,u+post,0),off=new OfflineAudioContext(2,src.length,RATE),q=off.createBufferSource();q.buffer=src;chain(off,q);q.start();
      const done=await off.startRendering(),lag=A.comp?Math.round(.006*RATE):0,i0=Math.round(pre*RATE)+lag,n=Math.round(u/k*RATE)-Math.round(t/k*RATE),r=new AudioBuffer({length:Math.max(1,n),numberOfChannels:2,sampleRate:RATE});
      for(let c=0;c<2;c++){const x=done.getChannelData(c).subarray(i0),y=k===1?x.subarray(0,n):stretch(x,k,n),d=r.getChannelData(c);for(let i=0;i<Math.min(n,y.length);i++)d[i]=y[i]*(A.fin||A.fout?fade(t/k+i/RATE,D):1)}
      await as.add(r)}as.close()};
  try{await Promise.all([video(),as?sound():0])}catch(e){dead=true;await o.cancel().catch(()=>{});throw e}
  await o.finalize();const r=await out.blob();r.note=" · "+w+" × "+h+" · "+tc(D);result("#r-tune",stem(m.name)+"-master.mp4",r,[["Open in Clipper","clip"]]);
})};

/* clock and keys */
(function tick(){
  requestAnimationFrame(tick);
  if(playing){T=clamp(playing.from+Math.max(0,actx.currentTime-playing.t0),0,total);if(T>=playing.until-.004){T=Math.min(playing.until,total)-.001;pause()}else{const c=at(T);if(c!==cur){cur=c;word=0;panel();$$("#track button").forEach((b,i)=>b.classList.toggle("on",i===c))}draw()}}
  if(tab==="clip")follow();if(tab==="tune")look();
})();
addEventListener("keydown",e=>{
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="j"&&tab==="time"){e.preventDefault();align();return}
  if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&e.target.type!=="range")return;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="z"&&tab==="clip"){e.preventDefault();$("#undo").click()}
  else if((e.key==="Delete"||e.key==="Backspace")&&tab==="clip"&&sel){e.preventDefault();$("#cut").click()}
  else if(e.key===" "&&!/^(BUTTON|VIDEO)$/.test(e.target.tagName)){e.preventDefault();if(tab==="time")$("#play").click();if(tab==="tune"&&M?.v)$("#t-play").click();if(tab==="clip"&&M)$("#v1").paused?$("#v1").play():$("#v1").pause()}
});

/* Descript-style Project Files (OPFS Vault) & Tool Rail */
async function vaultDir(){const d=await dir();return d.getDirectoryHandle("ks-vault",{create:true})}
async function vaultSave(f){
  if(!f||!f.name)return;
  try{
    const vd=await vaultDir();
    const h=await vd.getFileHandle(f.name,{create:true});
    const w=await h.createWritable();
    await w.write(f);await w.close();
    refreshVault();
  }catch{}
}
async function refreshVault(){
  const list=$("#vault-list"),stat=$("#opfs-stat"),q=($("#vault-q")?.value||"").trim().toLowerCase();
  if(!list)return;
  try{
    const vd=await vaultDir(),items=[];let totalBytes=0;
    for await(const [name,h] of vd.entries()){
      if(h.kind!=="file")continue;
      const f=await h.getFile();totalBytes+=f.size;
      if(!q||name.toLowerCase().includes(q))items.push({name,f});
    }
    if(stat)stat.textContent="OPFS: "+mb(totalBytes);
    if(!items.length){list.replaceChildren(el("small",{textContent:q?"No matching files in OPFS.":"Drop or add video/audio files to store them locally in OPFS."}));return}
    items.sort((a,b)=>a.name.localeCompare(b.name));
    list.replaceChildren(...items.map(({name,f})=>{
      const ext=(name.split(".").pop()||"FILE").toUpperCase();
      return el("div",{className:"vault-item"+(M?.name===name?" active":""),onclick:()=>openMedia(f)},
        el("span",{className:"vault-badge",textContent:ext}),
        el("div",{className:"vault-meta"},el("b",{textContent:name,title:name}),el("span",{textContent:mb(f.size)})),
        el("button",{className:"vault-del",textContent:"✕",title:"Remove from OPFS",onclick:async e=>{e.stopPropagation();await vd.removeEntry(name).catch(()=>{});refreshVault()}})
      );
    }));
  }catch{if(stat)stat.textContent="OPFS: N/A"}
}
function refreshComps(){
  const list=$("#comp-list"),title=$("#proj-title");if(!list||!title)return;
  const saved=store.get("title");if(saved)title.value=saved;
  title.oninput=()=>{store.set("title",title.value||"Untitled Project");refreshComps()};
  list.replaceChildren(
    el("div",{className:"vault-item active",onclick:()=>go("time")},
      el("span",{className:"vault-badge",textContent:"COMP"}),
      el("div",{className:"vault-meta"},el("b",{textContent:title.value||"Untitled Project"}),el("span",{textContent:scenes.length+" scenes · "+tc(total)}))
    )
  );
}
$("#vault-q")?.addEventListener("input",refreshVault);
$("#ct-play")?.addEventListener("click",()=>$("#play").click());
$("#ct-replay")?.addEventListener("click",()=>$("#replay").click());
$("#ct-align")?.addEventListener("click",()=>$("#align").click());
async function exportVoAudio(box){
  if(!vo){toast("No voiceover audio loaded yet.");return}
  await job("Exporting audio (M4A)",async say=>{
    const b=await audioOut("m4a","audio/mp4",async add=>{await add(vo);say(1)});
    if(box)result(box,stem(voName||"voiceover")+".m4a",b);
    else await save(stem(voName||"voiceover")+".m4a",b);
  });
}
$("#script-x-audio")?.addEventListener("click",()=>exportVoAudio(null));
$("#time-x-audio")?.addEventListener("click",()=>exportVoAudio("#r-time"));
$("#ct-files")?.addEventListener("click",()=>{$("#proj-drawer").hidden=!$("#proj-drawer").hidden});
$$(".rail button[data-rt]").forEach(b=>b.addEventListener("click",()=>go(b.dataset.rt)));
$("#guide-start")?.addEventListener("click",()=>go("raw"));

/* start */
const old=store.get("work");
if(old?.scenes?.length&&old.scenes[0].words?.length){scenes=old.scenes;total=old.total;$("#script").value=old.script;$("#ratio").value=old.ratio}
else{$("#script").value=DEMO;const d=tokens(DEMO);let g=-1,i=0;d.forEach((w,k)=>{if(!k||d[k-1].end){g++;i=0}w.s=g*2+i++*.32;w.e=w.s+.3});build(d,6)}
if(!MB)toast("The video library did not load. Reload the page.");
ready=true;go("guide");refresh();refreshComps();refreshVault();document.fonts?.ready.then(()=>draw());
window.KS={openMedia,get W(){return W},get scenes(){return scenes},setCut};
}
