// Speech recogniser. Runs in a worker, or in the page if workers are not allowed.
var KS_ASR=(()=>{
  let rec=null,loading=null;
  const SIZES=[25000000,25000000,23786098],WASM=11539169,TOTAL=73786098+WASM;
  async function load(base,script,say){
    if(rec)return rec;
    if(loading)return loading;
    return loading=(async()=>{
      let got=0;
      const pull=async(name,size)=>{
        const r=await fetch(base+name);
        if(!r.ok)throw new Error("Could not load "+name);
        const out=new Uint8Array(size),rd=r.body.getReader();let at=0;
        for(;;){const{done,value}=await rd.read();if(done)break;out.set(value,at);at+=value.length;got+=value.length;say({p:got/TOTAL,s:"load"})}
        return out;
      };
      const parts=await Promise.all([pull("engine.wasm",WASM),...SIZES.map((s,i)=>pull("model-"+i+".bin",s))]);
      const data=new Uint8Array(73786098);let at=0;
      for(const p of parts.slice(1)){data.set(p,at);at+=p.length}
      await new Promise((ok,no)=>{
        self.Module={wasmBinary:parts[0].buffer,getPreloadedPackage:()=>data.buffer,setStatus(){},print(){},printErr(){},locateFile:p=>base+p,onRuntimeInitialized:ok,onAbort:no};
        script(base+"engine.js").catch(no);
      });
      await script(base+"api.js");
      rec=new OfflineRecognizer({modelConfig:{debug:0,tokens:"./tokens.txt",modelType:"transducer",transducer:{encoder:"./transducer-encoder.onnx",decoder:"./transducer-decoder.onnx",joiner:"./transducer-joiner.onnx"}}},self.Module);
      return rec;
    })().catch(e=>{loading=null;throw e});
  }
  const SR=16000,HOP=160;
  function energy(x){const n=Math.floor(x.length/HOP),e=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let j=i*HOP;j<(i+1)*HOP;j++)s+=x[j]*x[j];e[i]=Math.sqrt(s/HOP)}return e}
  function chunks(x,e){ // cut long audio at its quietest points
    const out=[],MIN=9*100,MAX=16*100;let a=0;
    while(a<e.length){
      if(e.length-a<=MAX){out.push([a*HOP,x.length]);break}
      let best=a+MIN,low=1e9;
      for(let i=a+MIN;i<a+MAX;i+=3){let s=0;for(let j=i-12;j<i+12;j++)s+=e[j]||0;if(s<low){low=s;best=i}}
      out.push([a*HOP,best*HOP]);a=best;
    }
    return out;
  }
  const tidy=w=>{w=w.toLowerCase();return w==="i"||/^i'/.test(w)?"I"+w.slice(1):w};
  async function run(x,base,script,say){
    await load(base,script,say);
    const e=energy(x),sorted=Float32Array.from(e).sort();
    const quiet=Math.max(sorted[Math.floor(sorted.length*.1)]*2.5,sorted[Math.floor(sorted.length*.95)]*.06);
    const cs=chunks(x,e),words=[];
    for(let k=0;k<cs.length;k++){
      const[a,b]=cs[k],off=a/SR,st=rec.createStream();
      st.acceptWaveform(SR,x.subarray(a,b));rec.decode(st);const r=rec.getResult(st);st.free();
      let w=null;
      (r.tokens||[]).forEach((t,i)=>{
        const head=/^[▁ ]/.test(t),txt=t.replace(/^[▁ ]+/,""),ts=off+r.timestamps[i];
        if(head||!w){w={t:"",s:ts,l:ts};words.push(w)}
        w.t+=txt;w.l=ts;
      });
      say({p:(k+1)/cs.length,s:"run"});
      await new Promise(f=>setTimeout(f,0));
    }
    const ws=words.filter(w=>w.t);
    ws.forEach((w,i)=>{
      const next=ws[i+1]?ws[i+1].s:x.length/SR,lim=Math.min(next,w.l+.9);
      let f=Math.floor((w.l+.08)*100),end=lim,q=0;
      for(;f/100<lim;f++){if((e[f]||0)<quiet){if(++q>=6){end=(f-3)/100;break}}else q=0}
      w.e=Math.max(w.s+.06,Math.min(end,lim));
    });
    return ws.map(w=>({t:tidy(w.t),s:+w.s.toFixed(3),e:+w.e.toFixed(3)}));
  }
  return{run};
})();
if(typeof importScripts==="function"&&typeof window==="undefined"){
  self.onmessage=async({data})=>{
    try{const words=await KS_ASR.run(data.pcm,data.base,async u=>importScripts(u),m=>postMessage(m));postMessage({words})}
    catch(err){postMessage({error:String(err&&err.message||err)})}
  };
}
