import {Volume} from './volume'
import {useState} from 'react'
const abc=['A','B','C'],names=['放量突破','动能确认','下跌反转']
const pct=x=>Number.isFinite(x)?(x>0?'+':'')+x.toFixed(2)+'%':'—'
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null
const complete=r=>r.version===2&&r.ok===r.needed
function perf(x){
 let peak=1,dd=0
 const path=x.path
 if(path.length!==5||!path.every(Boolean))return null
 for(const p of path){let a=1+p.ret/100;peak=Math.max(peak,a);dd=Math.min(dd,100*(a/peak-1))}
 return {dd,broken:path.some(p=>p.broken)}
}
function Stats({records}){
 const set=records.flatMap(r=>r.signals.map(x=>({...x,heads:r.leaders})))
 const [top,T]=useState(true)
 const groups=abc.map((_,i)=>set.filter(x=>x.tier>i&&(!top||x.heads[i]===x.s)))
 const stats=groups.map(g=>{
 const all=g.map(perf).filter(Boolean)
 return [g.length,...[0,2,4].flatMap(i=>{
 const a=g.map(x=>x.path[i]?.ret).filter(Number.isFinite)
 return [a.length?Math.round(a.filter(x=>x>0).length*100/a.length)+'% · '+a.length:'—',pct(mean(a))]
 }),all.length,pct(mean(all.map(a=>a.dd))),all.length?Math.round(all.filter(x=>x.broken).length*100/all.length)+'%':'—']
 })
 return <section className="panel"><h2>三组成绩单</h2><div className="modes">{['每日第一名','全部合格样本'].map((n,i)=><button key={n} aria-pressed={top===!i} onClick={()=>T(!i)}>{n}</button>)}</div>
 <div className="score">{['分组','累计信号','1 日上涨率 · 数量','1 日平均涨跌','3 日上涨率 · 数量','3 日平均涨跌','5 日上涨率 · 数量','5 日平均涨跌','完整五日样本','平均最大回撤','五日破线率'].map((n,i)=><div key={n}><span>{n}</span>{abc.map((k,j)=><b key={k}>{i?stats[j][i-1]:k+' 组'}</b>)}</div>)}</div>
 <small>只统计核验完整的信号日。上涨率旁为该期限有效样本数，未到期或缺数据不算零。各组有重叠，不可相加。回撤按信号日到第 5 日的收盘峰谷计算。</small></section>
}
function Item({x,r}){
 const p=perf(x),first=x.path.findIndex(v=>v?.broken),a=x.path.filter(Boolean)
 const labels=abc.filter((k,i)=>r.leaders[i]===x.s)
 return <article className="sig">
 <div className="row"><b>{x.name} <small>{x.s.slice(2)}</small></b><strong>{labels.length?labels.join('/')+' 第一':'入选 '+abc.slice(0,x.tier).join('/')}</strong></div>
 <p>收盘 {x.c.toFixed(2)}　放量 {x.ratio.toFixed(2)} 倍　乖离 {pct(x.gap)}</p>
 <div className="progress5">{[0,1,2,3,4].map(i=><div key={i}><small>{x.path[i]?.d.slice(5)||'第 '+(i+1)+' 日'}</small><b style={{color:x.path[i]?.ret>0?'#b74434':x.path[i]?.ret<0?'#007960':'#657586'}}>{pct(x.path[i]?.ret)}</b></div>)}</div>
 <details><summary>次日 14:50　{x.trigger==null?(x.path.length?'待核验':'待跟踪'):x.price1450.toFixed(2)+(x.trigger?' · 价格达标':' · 未达标')}</summary>
 <p>期间最高 {pct(a.length?Math.max(...a.map(y=>y.high)):null)}　最低 {pct(a.length?Math.min(...a.map(y=>y.low)):null)}</p>
 <p>五日最大回撤 {pct(p?.dd)}　{first>=0?'第 '+(first+1)+' 日收盘破 MA5':p?'五日未破线':'待跟踪'}</p></details>
 </article>
}
export function Validation({pool,day,change}){
 const [group,G]=useState(0),[all,X]=useState(false)
 const records=Object.values(pool).filter(r=>r.version===2).sort((a,b)=>b.day.localeCompare(a.day))
 const r=pool[day],list=(r.signals||[]).filter(x=>all?x.tier>group:r.leaders.includes(x.s))
 const [volume,V]=useState(location.hash==="#volume")
 const tabs=<div className="modes">{["信号跟踪","放量实验"].map((n,i)=><button key={n} aria-pressed={volume===!!i} onClick={()=>V(!!i)}>{n}</button>)}</div>
 if(volume)return <div className="lab">{tabs}<Volume records={records.filter(complete)}/></div>
 return <div className="lab">{tabs}
 <section className="panel"><div className="row"><h2>信号跟踪</h2><select aria-label="信号日期" value={day} onChange={e=>change(e.target.value)}>{Object.keys(pool).sort().reverse().map(d=><option key={d}>{d}</option>)}</select></div>
 <p>A、B 仅观察。只有 C 组第一名进入次日实盘候选，未满足条件不递补。</p>
 {r.version!==2?<p className="alert">旧版记录，未按新规则重算。</p>:<>
 {!complete(r)&&<p className="alert">数据不完整，仅展示暂定排名，不计入成绩。</p>}
 <div className="modes">{['各组第一',...abc.map((k,i)=>k+' '+r.counts[i])].map((t,i)=><button key={i} aria-pressed={all?group===i-1:i===0} onClick={()=>{X(i>0);G(i-1)}}>{t}</button>)}</div>
 {!list.length&&<p className="call">该日无符合条件的信号。</p>}
 {list.map(x=><Item x={x} r={r} key={x.s}/>)}</>}
 <small>涨跌以信号日收盘为基准，按之后 5 个市场交易日跟踪，不代表成交收益。14:50 只核对动态 MA5 区间与截至当时的最低价，不含成交、公告与资金限制。</small></section>
 <Stats records={records.filter(complete)}/>
 <section className="panel"><h2>独立排名规则</h2>{names.map((n,i)=><p key={n}><b>{abc[i]} · {n}</b>　{['放量收阳上穿 MA5','A 组内 MACD 首次翻红','B 组内前期下跌且跌势减缓'][i]}</p>)}<p>各组按照乖离率从小到大、放量倍数从大到小、六位代码升序排列。缺席不补位。</p><a className="light" href="./MA5-ABC.txt" target="_blank" rel="noopener">打开同花顺问财提示词 ↗</a></section>
 </div>
}
