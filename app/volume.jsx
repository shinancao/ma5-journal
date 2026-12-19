import {useState} from 'react'
import history from '../volume-history.json'
const thresholds=['>1','≥1.25','≥1.5'],bins=['(1, 1.25)','[1.25, 1.5)','[1.5, 2)','[2, 3)','≥3']
const pct=x=>Number.isFinite(x)?x.toFixed(2)+'%':'—'
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
function rolling(days,g,mode,i){
 const rows=days.flatMap(r=>{
  let a=r.signals.concat(r.extra).filter(x=>x.tier>g&&x.ratio>1&&(mode===2?
    x.ratio>=[1,1.25,1.5,2,3][i]&&x.ratio<[1.25,1.5,2,3,Infinity][i]:x.ratio>=[1,1.25,1.5][i]))
  a.sort((x,y)=>x.gap-y.gap||y.ratio-x.ratio||x.s.slice(2).localeCompare(y.s.slice(2)))
  return (mode===0?a.slice(0,1):a).map(x=>({...x,day:r.day}))
 })
 const good=rows.filter(x=>x.path.length===5&&x.path.every(p=>Number.isFinite(p?.ret)))
 const result={n:rows.length,valid:good.length,days:new Set(rows.map(x=>x.day)).size}
 if(!good.length)return result
 for(const d of [1,3,5]){
  const a=good.map(x=>x.path[d-1].ret).sort((a,b)=>a-b)
  result['avg'+d]=mean(a)
  result['win'+d]=100*a.filter(r=>r>1e-8).length/a.length
  if(d===5)result.median=(a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2
 }
 result.broken=100*mean(good.map(x=>Number(x.path.some(p=>p.broken))))
 result.dd=mean(good.map(x=>{
  let peak=100,dd=0
  for(const p of x.path){peak=Math.max(peak,100+p.ret);dd=Math.min(dd,100*((100+p.ret)/peak-1))}
  return dd
 }))
 return result
}
function Switch({names,value,set}){
 return <div className="modes">{names.map((name,i)=><button key={name} aria-pressed={value===i} onClick={()=>set(i)}>{name}</button>)}</div>
}
export function Volume({records}){
 const [g,G]=useState(2),[period,P]=useState(0),[mode,M]=useState(0)
 const days=records.filter(r=>Array.isArray(r.extra))
 const p=history.periods[['all','early','late'][period]]
 const labels=mode===2?bins:thresholds
 const cells=labels.map((_,i)=>p?p[['top','all','bins'][mode]][g*labels.length+i]:rolling(days,g,mode,i))
 const metrics=[['信号数','n'],['有信号天数','days'],['完整样本','valid'],['1 日上涨率','win1'],['1 日均涨跌','avg1'],['3 日上涨率','win3'],['3 日均涨跌','avg3'],['5 日上涨率','win5'],['5 日均涨跌','avg5'],['5 日中位数','median'],['平均最大回撤','dd'],['5 日破线率','broken']]
 const row=(name,values)=><div key={name}><span>{name}</span>{values.map((x,i)=><b key={i}>{x}</b>)}</div>
 return <section className="panel volume">
 <h2>放量倍数对照</h2>
 <small>当日成交量 ÷ 前 5 个交易日平均成交量，不含当日。仅比较信号，实盘候选规则未调整。</small>
 <Switch names={['近三年','至 2025','2026','新增跟踪']} value={period} set={P}/>
 <small>{p?['2023.12.19 — 2026.12.11','2023.12.19 — 2025 年末前 5 个交易日','2026 年初 — 12.11'][period]:days.length?days.at(-1).day+' — '+days[0].day:'等待首次完整采集'} · {p?p.days:days.length} 个交易日</small>
 <Switch names={['A 突破','B 翻红','C 反转']} value={g} set={G}/>
 <Switch names={['每日第一','全部信号','分段对照']} value={mode} set={M}/>
 {mode!==2?<><div className="score">{row('放量倍数',labels)}{metrics.map(([name,key],i)=>row(name,cells.map(x=>i<3?x[key]:pct(x[key]))))}</div>
 <small>{mode?'同一信号可计入多个门槛，不可相加。':'每个门槛独立排名，按乖离率升序、放量倍数降序、代码升序取首位。'}{g===2?' C 组 ≥1.5 倍第一名为原实盘候选。':''}</small></>:
 <><small>全部信号按倍数分段，区间互不重叠。点开查看各期限表现。</small>
 {labels.map((name,i)=><details key={name}><summary>{name} 倍 · {cells[i].n} 次 · 5 日均值 {pct(cells[i].avg5)}</summary>
 {metrics.map(([n,k],j)=><div className="row" key={n}>{n}<b>{j<3?cells[i][k]:pct(cells[i][k])}</b></div>)}</details>)}</>}
 <details><summary>怎样读这组数据？</summary>
 <p>从信号收盘算到第 1、3、5 个交易日收盘。仅纳入后续五天都有数据的样本。最大回撤按收盘峰谷计算，破线指五天内至少一次收盘低于当日 MA5。未模拟次日 14:50 成交、止损和费用。</p>
 <p>新浪财经日线截至 {history.end}。以当时主板 {history.pool} 只为起点，按名称排除风险等标记后 {history.eligible} 只，读取失败 {history.missing} 只。按当日原价 4–50 元、至少一年历史过滤，前复权计算信号。未逐日还原退市及 ST 名单，存在幸存者偏差。</p>
 <p>分年对比剔除跨年观察的 5 个信号日。新增跟踪只收录升级后完整采集的交易日，单独统计。</p></details></section>
}
