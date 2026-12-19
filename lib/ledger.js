const storage='ma5:stock-log:v1'
export const kinds=['买入','卖出','持有']
export function validate(rows){
 if(!Array.isArray(rows))throw Error('个股记录格式错误')
 const ids=new Set()
 for(const r of rows){
  if(!r||typeof r.id!=='string'||!/^[a-f0-9-]{36}$/.test(r.id)||ids.has(r.id))throw Error('记录编号异常')
  ids.add(r.id)
  if(r.deleted===true)continue
  if(!['mood','discipline','reaction'].every(k=>r[k]==null||typeof r[k]==='string'))throw Error('个股复盘格式异常')
  if(!['code','name','day','time','reason','price','qty','kind'].every(k=>typeof r[k]==='string')||!/^\d{6}$/.test(r.code)||!r.name.trim()||!r.reason.trim()||!kinds.includes(r.kind)||!/^\d{4}-\d\d-\d\d$/.test(r.day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)||!Number.isSafeInteger(r.order))throw Error('请填写六位代码、名称、日期、时间和原因')
  if(r.kind!=='持有'&&(!/^[1-9]\d{0,9}$/.test(r.qty)||!/^\d+(\.\d{1,4})?$/.test(r.price)||!(+r.price>0)))throw Error('请填写有效的成交价和正整数股数')
 }
 summarize(rows.filter(r=>r.live===true))
 summarize(rows.filter(r=>r.live!==true))
 return rows
}
export function summarize(rows){
 const list=rows.filter(r=>!r.deleted).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)||a.order-b.order||a.id.localeCompare(b.id))
 const map=new Map()
 for(const r of list){
  const s=map.get(r.code)||{code:r.code,qty:0,cost:0,events:[],round:0}
  if(!s.qty&&r.kind!=='买入')throw Error(r.day+' '+r.name+' 当时没有持仓，请先核对买入时间和数量')
  if(!s.qty)s.round++
  const label=r.kind==='持有'?'持有':r.kind==='买入'?(s.qty?'加仓':'买入'):(s.qty===+r.qty?'清仓':'减仓')
  if(r.kind==='买入')s.cost+=Number(r.price)*Number(r.qty)
  if(r.kind==='卖出')s.cost*=1-Number(r.qty)/s.qty
  s.qty+=r.kind==='买入'?+r.qty:r.kind==='卖出'?-r.qty:0
  if(s.qty<0)throw Error(r.day+' '+r.name+' 卖出超过当时持股数')
  s.name=r.name;s.last=r;s.events.push({...r,label,round:s.round,left:s.qty})
  map.set(r.code,s)
 }
 return [...map.values()].sort((a,b)=>Number(!!b.qty)-Number(!!a.qty)||(b.last.day+b.last.time).localeCompare(a.last.day+a.last.time)||b.last.order-a.last.order)
}
export function readLedger(){return validate(JSON.parse(localStorage.getItem(storage)||'[]'))}
export function writeLedger(rows,before){
 validate(rows)
 if(JSON.stringify(readLedger())!==JSON.stringify(before))throw Error('其他页面有更新，请刷新后再试')
 localStorage.setItem(storage,JSON.stringify(rows))
}
export function importRows(rows){
 const old=readLedger(),ids=new Set(old.map(x=>x.id))
 const extra=validate(rows).filter(x=>!ids.has(x.id))
 const next=[...old,...extra]
 writeLedger(next,old)
 return next
}
