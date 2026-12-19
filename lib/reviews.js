import {api} from './storage'
const base='https://api.github.com'
const owner='shinancao', repo=owner+'/ma5-reviews', root='/repos/'+repo
let key=''
export function disconnect(){key=''}
const fail=msg=>{throw new Error(msg)}
async function request(path,body,optional=false){
 const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),18000)
 try{
  const r=await fetch(base+path,{method:body?'PUT':'GET',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+key,...(body?{'Content-Type':'application/json'}:{})},credentials:'omit',redirect:'error',cache:'no-store',signal:ctrl.signal,body:body?JSON.stringify(body):undefined})
  if(optional&&r.status===404)return null
  if(!r.ok)fail(({401:'令牌无效或已过期',403:'请检查 Contents 读写权限或稍后重试',404:'请检查仓库名称和令牌授权范围',409:'云端记录有变化，请重新同步',422:'无法提交，请检查仓库设置并重试'})[r.status]||'GitHub 暂不可用')
  return await r.json()
 }catch(e){if(e.name==='Error')throw e;fail('网络异常，请重新连接后核对备份')}
 finally{clearTimeout(timeout)}
}
function clean(d,v){
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||!v||v.day!==d||!Array.isArray(v.checks)||!v.checks.every(n=>Number.isInteger(n)&&n>=0&&n<4)||!['action','trade','remark','minutes'].every(k=>v[k]==null||['string','number'].includes(typeof v[k])))fail('复盘格式异常，已停止同步')
 return {day:d,action:v.action??'未操作',minutes:v.minutes??'',trade:v.trade??'',remark:v.remark??'',checks:v.checks}
}
const fingerprint=async v=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v))))))
function encode(s){
 const bytes=new TextEncoder().encode(s)
 if(bytes.length>950000)fail('备份文件过大，请先导出本地记录')
 let a=''
 for(let i=0;i<bytes.length;i+=8192)a+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(a)
}
export async function exchange(token){
 if(token){
  key=''
  if(!/^github_pat_[A-Za-z0-9_]+$/.test(token))fail('仅支持 GitHub 细粒度令牌')
  key=token
  if((await request('/user')).login?.toLowerCase()!==owner)fail('请使用仓库所有者的账号')
 }
 if(!key)fail('请先连接 GitHub')
 const meta=await request(root)
 if(meta.private!==true||meta.visibility!=='private'||meta.full_name?.toLowerCase()!==repo||meta.fork||!meta.permissions?.push)fail('仅允许写入本人可写的独立私有仓库 ma5-reviews')
 const file=root+'/contents/reviews.json'
 const remote=await request(file,undefined,true)
 let cloud={}
 if(remote){
  try{
   if(remote.type!=='file'||remote.encoding!=='base64'||!remote.sha)throw Error()
   const data=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(remote.content),c=>c.charCodeAt(0))))
   if(data.version!==1||!data.notes||Array.isArray(data.notes)||typeof data.notes!=='object')throw Error()
   for(const [d,v] of Object.entries(data.notes))cloud[d]=clean(d,v)
  }catch{fail('云端文件异常，已停止同步，未覆盖记录')}
 }
 const local={},all=await api()
 for(const [k,v] of Object.entries(all))if(k.startsWith('r'))local[k.slice(1)]=clean(k.slice(1),v)
 const conflicts=[],restores=[],marks={},prefix='ma5:sync:'+meta.id+':'
 let changed=false
 for(const d of new Set([...Object.keys(local),...Object.keys(cloud)])){
  const a=local[d],b=cloud[d],prev=localStorage.getItem(prefix+d)
  const x=a&&await fingerprint(a),y=b&&await fingerprint(b)
  if(!b||(x!==y&&prev===y)){cloud[d]=a;changed=true}
  else if(!a||(x!==y&&prev===x)){restores.push(d)}
  else if(x!==y){conflicts.push(d);continue}
  marks[d]=await fingerprint(cloud[d])
 }
 if(changed){
  const result=await request(file,{message:'Back up daily reviews',content:encode(JSON.stringify({version:1,notes:cloud})),...(remote?{sha:remote.sha}:{})})
  if(!result?.content?.sha)fail('未确认提交，请重新同步')
 }
 const current=await api()
 for(const d of restores){
  if(JSON.stringify(current['r'+d])!==JSON.stringify(all['r'+d]))fail('本机刚有修改，请再次同步')
  await api({id:'r'+d,value:cloud[d]})
  local[d]=cloud[d]
 }
 for(const [d,h] of Object.entries(marks))localStorage.setItem(prefix+d,h)
 return {local,restores,conflicts,count:Object.keys(marks).length}
}
