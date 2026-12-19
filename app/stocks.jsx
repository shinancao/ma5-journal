import {useState} from 'react'
import {Plus,ChevronDown,ArrowLeft,NotebookPen} from 'lucide-react'
import {now} from '../lib/client.mjs'
import {kinds,summarize,writeLedger} from '../lib/ledger'
const tips={买入:['放量站上 MA5','MACD 首次翻红','板块走强'],卖出:['收盘跌破 MA5','达到预期','原判断失效'],持有:['趋势仍在','缩量回踩','等待收盘确认']}
const fmt=n=>Number(n).toLocaleString('zh-CN')
export function Stocks({rows,setRows,connected,transfer,dirty,ready,pool}){
 const [chosen,choose]=useState(''),[day,D]=useState(now().slice(0,10)),[filter,F]=useState('全部'),[search,S]=useState(''),[active,A]=useState(''),[v,V]=useState(null),[msg,M]=useState('')
 const stocks=summarize(rows),match=stocks.find(s=>s.code===v?.code)
 const stat=k=>stocks.filter(s=>s.events.some(e=>e.day===day&&e.kind===k)).length
 const visible=stocks.filter(s=>(s.name+s.code).includes(search.trim())&&(filter==='全部'||(filter==='持仓中'?s.qty:filter==='已清仓'?!s.qty:s.events.some(e=>e.day===day))))
 function begin(kind,s,e){
  const t=now()
  V(e?rows.find(x=>x.id===e.id):{code:s?.code||'',name:s?.name||'',day:chosen||t.slice(0,10),time:t.slice(11,16),kind,qty:'',price:'',reason:''})
  dirty.current=true;M('');window.scrollTo(0,0)
 }
 function edit(x){V({...v,...x});M('')}
 function code(c){
  const found=stocks.find(s=>s.code===c)||Object.values(pool).flatMap(x=>x.picks).find(x=>x.s.slice(2)===c)
  edit({code:c,name:found?.name||(v.code.length===6?'':v.name)})
 }
 function cancel(){V(null);dirty.current=false;M('')}
 async function save(remove=false){
  if(!ready)return
  if(remove&&!confirm('删除这条记录并重新计算持仓？'))return
  try{
   let r={...v,name:v.name.trim(),reason:v.reason.trim(),id:v.id||crypto.randomUUID(),order:v.order||Date.now()}
   if(r.kind==='持有'){r.price='';r.qty=''}
   if(r.day>now().slice(0,10))throw Error('请选择今天或更早的日期')
   const next=v.id?rows.map(x=>x.id===v.id?(remove?{id:x.id,deleted:true}:r):x):[...rows,r]
   writeLedger(next,rows);setRows(next);cancel();A(r.code);D(r.day);choose('');F('全部');S('');window.scrollTo(0,0)
   M(connected?'本机已保存，正在备份…':'已保存到本机')
   if(connected)M(await transfer())
  }catch(e){M(e.message)}
 }
 const field=(k,title,props={})=><label>{title}<input required value={v[k]} onChange={e=>edit({[k]:e.target.value})} {...props}/></label>
 if(v)return <form className="panel ticket" onSubmit={e=>{e.preventDefault();save()}}>
 <div className="row"><button type="button" onClick={cancel}><ArrowLeft size={17}/>返回</button><h2>{v.id?'编辑记录':'新增记录'}</h2></div>
 <div className="modes">{kinds.map(k=><button type="button" aria-pressed={v.kind===k} key={k} onClick={()=>edit({kind:k})}>{k==='持有'?'持有观察':k}</button>)}</div>
 <div className="pair">{field('code','股票代码',{inputMode:'numeric',maxLength:6,placeholder:'六位代码',onChange:e=>code(e.target.value)})}{field('name','股票名称',{maxLength:20,placeholder:'输入名称'})}</div>
 {match&&<small>当前持有 {fmt(match.qty)} 股 · 已记录 {match.round} 轮</small>}
 <div className="pair">{field('day','日期',{type:'date',max:now().slice(0,10)})}{field('time','北京时间',{type:'time'})}</div>
 {v.kind!=='持有'&&<div className="pair">{field('price','成交价（元）',{inputMode:'decimal',placeholder:'0.00'})}{field('qty','数量（股）',{inputMode:'numeric',placeholder:'实际股数'})}</div>}
 {v.kind==='卖出'&&match?.qty>0&&!v.id&&<button className="fillall" type="button" onClick={()=>edit({qty:String(match.qty)})}>填入全部持股 · {fmt(match.qty)} 股</button>}
 <label>{v.kind==='持有'?'持有理由与后续观察':'为什么'+v.kind+'？'}<textarea required value={v.reason} onChange={e=>edit({reason:e.target.value})} placeholder="当时看到了什么？哪一点让你做出决定？"/></label>
 <div className="tags">{tips[v.kind].map(t=><button type="button" key={t} onClick={()=>edit({reason:v.reason?v.reason+'，'+t:t})}>{t}</button>)}</div>
 {msg&&<p role="alert" className="alert">{msg}</p>}
 <button className="primary" disabled={!ready}>保存记录</button>
 {v.id&&<button type="button" className="erase" disabled={!ready} onClick={()=>save(true)}>删除这条记录</button>}
 </form>
 return <div className="holdings">
 <div className="balance"><div className="row"><b>交易概览</b><input aria-label="统计日期" type="date" value={day} max={now().slice(0,10)} onChange={e=>{if(e.target.value){D(e.target.value);choose(e.target.value)}}}/></div>
 <div className="nums">{[['当日买入',stat('买入')],['当日卖出',stat('卖出')],['当前持仓',stocks.filter(s=>s.qty).length]].map(([k,n])=><div key={k}>{k}<strong>{n} <span>只</span></strong></div>)}</div></div>
 <div className="row bookhead"><h2>我的股票</h2><button className="primary" disabled={!ready} onClick={()=>begin('买入')}><Plus size={18}/>记一笔</button></div>
 {msg&&<p className="call" role="status">{msg}</p>}
 {stocks.length>0&&<><input type="search" placeholder="搜索名称或代码" value={search} onChange={e=>S(e.target.value)}/><div className="filters">{['全部','持仓中','已清仓','当日记录'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>F(k)}>{k}</button>)}</div></>}
 {!visible.length&&<section className="panel start"><NotebookPen/><h2>{stocks.length?'没有匹配的记录':'从第一笔买入开始'}</h2><p>{stocks.length?'试试其他日期或筛选条件。':'点「记一笔」补录买入时间和原因。之后可以在同一张卡片上记录持有、加仓和卖出。'}</p></section>}
 {visible.map(s=><section className="panel position" key={s.code}>
 <button className="stockhead" aria-expanded={active===s.code} onClick={()=>A(active===s.code?'':s.code)}><div><strong>{s.name}</strong> <small>{s.code}</small></div><b>{s.qty?fmt(s.qty)+' 股':'已清仓'}</b><ChevronDown size={18}/></button>
 <small>第 {s.round} 轮 · 最近{s.events.at(-1).label}　{s.last.day} {s.last.time}</small>
 {active!==s.code&&<p className="brief">{s.last.reason}</p>}
 {active===s.code&&<div className="timeline">{s.events.map((e,i)=><div key={e.id}>
 {s.events[i-1]?.round!==e.round&&<h3>第 {e.round} 轮 · {s.events.findLast(x=>x.round===e.round).left?'持仓中':'已清仓'}</h3>}
 <article data-kind={e.kind}><div className="row"><b>{e.label}</b><small>{e.day} {e.time}</small><button disabled={!ready} onClick={()=>begin(e.kind,s,e)}>编辑</button></div>
 <div>{e.kind!=='持有'&&'¥'+e.price+' × '+fmt(e.qty)+' 股 · '}余 {fmt(e.left)} 股</div><p>{e.reason}</p></article>
 </div>)}</div>}
 <div className="stockact">{(s.qty?['持有','买入','卖出']:['买入']).map(k=><button key={k} disabled={!ready} onClick={()=>begin(k,s)}>{k==='买入'?(s.qty?'记录加仓':'再记买入'):k==='持有'?'写观察':'记录卖出'}</button>)}</div></section>)}
 <p className="stocknote">{connected?'保存时自动备份到 GitHub 私有仓库':'仅保存在本机 · 可在数据管理中连接 GitHub'}<br/>仅用于记录，持仓按录入股数计算，不会下单。</p></div>
}
