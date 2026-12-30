// Voice generator. Runs only in a worker.
let tts=null,loading=null;
const SIZES=[25000000,25000000,25000000,21523617],WASM=11779250,DATA=96523617;
function load(base){
  return loading||(loading=(async()=>{
    let got=0;
    const pull=async(name,size)=>{
      const r=await fetch(base+name);if(!r.ok)throw new Error("Could not load "+name);
      const out=new Uint8Array(size),rd=r.body.getReader();let at=0;
      for(;;){const{done,value}=await rd.read();if(done)break;out.set(value,at);at+=value.length;got+=value.length;postMessage({p:got/(DATA+WASM),s:"load"})}
      return out;
    };
    const parts=await Promise.all([pull("engine.wasm",WASM),...SIZES.map((s,i)=>pull("model-"+i+".bin",s))]);
    const data=new Uint8Array(DATA);let at=0;
    for(const p of parts.slice(1)){data.set(p,at);at+=p.length}
    await new Promise((ok,no)=>{
      self.Module={wasmBinary:parts[0].buffer,getPreloadedPackage:()=>data.buffer,setStatus(){},print(){},printErr(){},locateFile:p=>base+p,onRuntimeInitialized:ok,onAbort:no};
      importScripts(base+"engine.js");
    });
    importScripts(base+"api.js");
    tts=createOfflineTts(self.Module);
  })());
}
self.onmessage=async({data})=>{
  try{
    await load(data.base);
    const parts=[];
    for(let i=0;i<data.lines.length;i++){
      parts.push(tts.generate({text:data.lines[i],sid:data.sid,speed:data.speed}).samples);
      postMessage({p:(i+1)/data.lines.length,s:"run"});
    }
    postMessage({parts,rate:tts.sampleRate},parts.map(p=>p.buffer));
  }catch(err){postMessage({error:String(err&&err.message||err)})}
};
