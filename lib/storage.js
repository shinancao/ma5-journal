export {finish,now} from './client.mjs'
const prefix='ma5:journal:v1:'
export async function api(data){
 if(data)localStorage.setItem(prefix+data.id,JSON.stringify(data.value))
 const result={}
 for(const k of Object.keys(localStorage))if(k.startsWith(prefix))result[k.slice(prefix.length)]=JSON.parse(localStorage.getItem(k))
 return result
}
export async function sync(){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000)
 try{
 const r=await fetch('https://raw.githubusercontent.com/shinancao/ma5-journal/main/history.json',{signal:abort.signal,cache:'no-store',credentials:'omit'})
 if(!r.ok)throw Error()
 const history=await r.json(),local=await api(),extras={}
 for(const [d,v] of Object.entries(history)){
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||v.day!==d||!v.index?.lines?.length||!Array.isArray(v.picks))throw Error()
 if(Array.isArray(v.extra)){extras[d]=v.extra;delete v.extra}
 const prev=local['s'+d];if(v.version===2&&(!prev||prev.version!==2||prev.ok<=v.ok)&&JSON.stringify(prev)!==JSON.stringify(v))await api({id:'s'+d,value:v})
 }
 return {latest:Object.keys(history).sort().at(-1),extras}
 }finally{clearTimeout(timer)}
}
