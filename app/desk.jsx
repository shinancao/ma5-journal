'use client'
import {useState,useEffect,useRef} from 'react'
import {Validation} from './validation'
import {Stocks} from './stocks'
import {readLedger,importRows} from '../lib/ledger'
import {Cloud} from './cloud'
import {exchange,disconnect} from '../lib/reviews'
import {Chart} from './chart'
import {Market} from './market'
import {api,now,sync,finish} from '../lib/storage'

import {RefreshCw,NotebookPen,SlidersHorizontal,CalendarDays,Check,Upload,Download,ChevronDown,ChartNoAxesCombined,ChevronRight,ScanLine,BookOpen,CalendarCheck,ShieldCheck} from 'lucide-react'
const tabs=['每日选股','复盘日志','执行纪律','策略验证']
const f=x=>Number(x).toFixed(2)
function band(x){
 const sum=x.lines.slice(-4).reduce((t,b)=>t+b.c,0)
 return [Math.ceil(sum*1.005/3.995*100-1e-8)/100,Math.floor(sum*1.03/3.97*100+1e-8)/100]
}
function Review({date,notes,setNotes,previous,ready,change,connected,transfer,dirty}){
 const [v,set]=useState(notes[date]||{day:date,action:'未操作',minutes:'',remark:'',checks:[]})
 const [msg,M]=useState('')
 const edit=x=>{dirty.current=true;set({...v,...x});M('未保存')}
 async function save(){
 M('保存中…')
 try{await api({op:'save',id:'r'+date,value:v});let check=await api()
 if(check['r'+date]?.day!==date)throw Error()
 dirty.current=false;setNotes({...notes,[date]:v});M('已保存到本机')
 if(connected){M('本机已保存，正在备份…');M(await transfer())}}
 catch{M('保存失败，请重试')}
 }
 const a=Object.values(notes),timed=a.filter(x=>x.minutes!=='')
 return <><div className="stats">{[['已复盘',a.length+' 天'],['四项均执行',a.filter(x=>x.checks.length===4).length+' 天'],['平均用时',timed.length?Math.round(timed.reduce((s,x)=>s+Number(x.minutes),0)/timed.length)+' 分钟':'—']].map(([t,n])=><div key={t}><small>{t}</small><strong>{n}</strong></div>)}</div>
 <p className="call">{connected?"保存时自动同步到 GitHub 私有仓库":"当前仅保存在本机，可从右上角「数据管理」连接 GitHub 备份。"}</p><div className="grid"><section className="panel"><div className="row"><h2>当日记录</h2><input type="date" aria-label="复盘日期" value={date} max={now().slice(0,10)} onChange={e=>e.target.value&&change(e.target.value)}/></div>
 <p>上一份名单　{previous?previous.day+' · '+(previous.picks.map(x=>x.name).join('、')||'无候选'):'无历史记录'}。仅相邻交易日有效。</p>
 <div className="fields"><label>操作<select value={v.action} onChange={e=>edit({action:e.target.value})}>{['未操作','条件不符','委托未成交','撤单','实盘买入','继续持有','实盘减仓','实盘清仓','当日有买有卖','其他',...(/^模拟/.test(v.action)?[v.action]:[])].map(t=><option key={t}>{t}</option>)}</select></label>
 <label>总用时（分钟）<input type="number" inputMode="numeric" placeholder="0" min="0" max="1440" value={v.minutes} onChange={e=>edit({minutes:e.target.value})}/></label></div>
 <label>执行与结果<textarea value={v.trade||''} placeholder="计划和实际成交差在哪？未成交时有没有想追价？记录费用、收盘 MA5 和明日计划。" onChange={e=>edit({trade:e.target.value})}/></label>
 <label>一句话复盘<textarea placeholder="为什么做或没做？明天只改一个执行动作。" value={v.remark} onChange={e=>edit({remark:e.target.value})}/></label>
 <div className="row saveDesktop"><button className="primary" disabled={!ready||msg==='保存中…'||(v.minutes!==''&&(+v.minutes<0||+v.minutes>1440))} onClick={save}><Check/>保存复盘</button><small role="status">{msg}</small></div></section>
 <section className="panel"><h2>纪律自查</h2><p>按实际执行勾选，空仓也算完成一天。</p>
 {['10:00 前没有情绪单','只看昨日候选，未临时加票','按 14:50 规则执行，没有追价、补仓','检查收盘破线，记录次日退出计划'].map((t,i)=><label className="check" key={t}><input type="checkbox" checked={v.checks.includes(i)} onChange={e=>edit({checks:e.target.checked?[...v.checks,i]:v.checks.filter(x=>x!==i)})}/>{t}</label>)}
 <p className="call">20 个交易日里，记录犹豫、追价冲动和实际操作。没有信号的日子也算一天。</p><div className="row saveMobile"><button className="primary" disabled={!ready||msg==='保存中…'||(v.minutes!==''&&(+v.minutes<0||+v.minutes>1440))} onClick={save}><Check/>保存复盘</button><small role="status">{msg}</small></div></section></div>
 <section className="panel"><h2>复盘历史</h2>{!a.length&&<p>保存第一篇复盘后可按日回看。</p>}{a.sort((x,y)=>y.day.localeCompare(x.day)).map(x=><button className="history" key={x.day} onClick={()=>{change(x.day);window.scrollTo(0,0)}}><b>{x.day}</b><span>{x.action} · {x.checks.length}/4 项</span><small>{x.remark||'查看记录'}</small><ChevronRight/></button>)}</section></>
}
function Rules(){return <section className="panel rules"><h2>MA5 放量反转 · 20 个交易日小额实盘</h2><p>三组验证 v2.1，盈利能力未经验证。看板只记录，不连接券商。实际成交和持仓以券商为准。</p>
 {[
 ['开始前','先写下能承担的损失','在个股跟踪中设定小额本金上限。提前写下单笔可接受的亏损和暂停实验的条件，达到界限就暂停新交易并复盘。不因亏损临时追加本金。'],
 ['09:00–10:00','只观察，避免情绪单','先看指数、板块、承接、量能、分时和资金流。常规首次判断放在 10:00–10:30，尾盘再确认。系统性急跌或持仓放量破位等紧急情况优先处理风险并记录原因。'],
 ['15:30 后','生成下一交易日名单','仅沪深主板 A 股，收盘 4～50 元（含边界）。剔除科创板、创业板、北交所、ST、*ST、新 ST、退市标记、停牌及次新股。要求至少有 365 个自然日的交易历史及 120 根有效日线。使用新浪财经主板快照，腾讯行情前复权日线（无调整时用普通日线）。腾讯日线缺失时用新浪日线核对成交量，达标后按复权因子计算价格。核对日期与开收盘价。接口可能遗漏股票。'],
 ['A 组','确认放量上穿','昨日收盘不高于昨日 MA5。今日收阳，收盘高于 MA5 0.5%～3%，成交量至少为此前 5 日均量的 1.5 倍。'],
 ['B 组','确认动能','在 A 组中取 MACD 柱昨天 ≤ 0、今天 > 0 的股票。参数 12、26、9，使用 120 根日线初始化，临界值可能与行情软件有差异。'],
 ['C 组','筛出调整后的首次信号','在 B 组中，截至昨天的 5 次 MA5 变动至少 4 次下降，累计下跌 3%～8%，今天 MA5 的日变化高于昨天。三组分别按乖离率升序、放量倍数降序、六位代码升序各取第一。A、B 只观察。C 第一是唯一实盘候选，空缺、数据不全或不满足次日条件均不递补。'],
 ['次日 10:00','观察，不下单','10:00–10:30 查看指数、板块、个股承接、量能、分时和资金流。核实交易状态、风险公告及除权。缺数据、停牌、无价格限制、除权或系统性急跌时跳过。'],
 ['次日 14:50','核对计划与资金上限','仅限相邻交易日。价格仍高于动态 MA5 0.5%～3%，且当天最低价不低于信号日最低价。同时最多跟踪一笔实盘持仓，不加仓。超出预算、错过或未成交时不追价。成交后按券商回报填写时间、价格和数量，部分成交只记已成交股数。区间由前四日收盘价之和 S 计算，端点为 S × 1.005 ÷ 3.995 和 S × 1.03 ÷ 3.97，向内取整到分。'],
 ['收盘后','破线退出并复盘','收盘价低于当日 MA5，记录破线和次日退出计划，次日 10:00 后核对执行情况。盘中触线不单独触发，系统性暴跌或持仓放量破位等紧急风险优先，单独记录。遵守 T+1，跌停、停牌或跳空可能扩大损失。每日记录耗时、执行、成交和扣费结果。']
 ].map(([t,n,c])=><article key={t}><b>{t}</b><div><h3>{n}</h3><p>{c}</p></div></article>)}</section>}
export default function Home({first}){
 const [tab,T]=useState(location.hash==='#volume'?3:0),[pool,P]=useState({[first.day]:first}),[notes,N]=useState({}),[day,D]=useState(first.day),[date,R]=useState(first.day),[ready,A]=useState(false),[busy,B]=useState(''),[msg,M]=useState(''),[sym,S]=useState(''),[io,I]=useState(false)
 const [rows,L]=useState([]),[daily,Y]=useState(false)
 function switchMode(to){
 if(to===daily)return
 if(dirty.current&&!confirm('放弃未保存的修改？'))return
 dirty.current=false;Y(to)
 }
 const touched=useRef(false),dirty=useRef(false),lock=useRef(false)
 const [connected,C]=useState(false),[pending,Q]=useState(false),[status,H]=useState(''),[revision,V]=useState(0)
 function off(){disconnect();C(false);H('已断开，本机和云端记录均保留。')}
 async function transfer(token){
 if(lock.current)return '另一次同步进行中，请稍后重试'
 if(dirty.current){H('请先保存正在编辑的复盘。');return}
 lock.current=true;Q(true);H('正在核对私有仓库…')
 try{
 const x=await exchange(token)
 N(x.local);L(x.events);C(true)
 if(x.restores.includes(date)&&!dirty.current)V(n=>n+1)
 const result='已同步 '+x.count+' 篇每日总结、'+x.events.filter(e=>!e.deleted).length+' 条个股记录，恢复每日总结 '+x.restores.length+' 篇。'+(x.conflicts.length?'以下日期有不同版本，已分别保留，未覆盖：'+x.conflicts.join('、'):'')
 H(result)
 return x.conflicts.length?'本机已保存。'+result:'本机与 GitHub 均已保存'
 }catch(e){disconnect();C(false);H('同步未完成。'+e.message);return '本机已保存，云端未确认。请在数据管理中重连。'}
 finally{Q(false);lock.current=false}
 }
 const days=Object.keys(pool).sort().reverse(),r=pool[day],partial=r.ok<r.needed||r.version!==2,selected=r.picks.find(x=>x.s===sym)||r.index
 async function init(){
 try{L(readLedger());let data=await api(),a={[first.day]:first},b={}
 for(let [k,v] of Object.entries(data))if(k[0]!=='s'||v.version===2||!a[v.day])(k[0]==='s'?a:b)[v.day]=v
 let d=Object.keys(a).sort().at(-1);P(a);N(b);D(d);R(d);A(true);M('')}
 catch{M('历史记录暂时无法加载，请刷新重试。')}}
 useEffect(()=>{init().then(()=>refresh(true))},[])
 async function refresh(auto=false){
 B('同步中')
 try{
 const {latest,extras}=await sync(),all=await api()
 P(prev=>{const next={...prev};for(const [k,v] of Object.entries(all))if(k.startsWith('s')&&(v.version===2||!next[v.day]))next[v.day]=extras[v.day]&&v.ok===v.needed?{...v,extra:extras[v.day]}:v;return next})
 if(!auto){D(latest);R(latest);S('');M('已同步，最新收盘日 '+latest)}
 else if(!touched.current){D(d=>d===first.day&&latest>d?latest:d);R(d=>d===first.day&&latest>d?latest:d)}
 }catch{M('同步失败，当前显示本机已有记录。请核对日期后重试。')}finally{B('')}
 }
 async function update(file){
 B('核对行情');M('')
 try{
 let rec
 if(file){let {index,rows,bars,schema,notes:records,events=[]}=JSON.parse(await file.text())
 if(records){
 const next={...notes};let n=0;const merged=importRows(events);L(merged)
 for(const [d,v] of Object.entries(records)){
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||d!==v.day||!Array.isArray(v.checks)||!['action','trade','remark','minutes'].every(k=>v[k]==null||['string','number'].includes(typeof v[k])))throw Error('备份格式错误')
 if(!next[d]){await api({id:'r'+d,value:v});next[d]=v;n++}
 }
 N(next);if(connected)await transfer();M('新增 '+n+' 篇复盘，现有 '+merged.filter(e=>!e.deleted).length+' 条个股记录');T(0);return
 }
 if(schema!==2)throw Error('请使用新版行情脚本。');rec=finish(index,rows,bars)}
 else return
 let old=pool[rec.day]
 if(old?.version===2&&rec.ok<=old.ok)throw Error('已保存该日相同或更完整的数据。')
 await api({op:'save',id:'s'+rec.day,value:rec})
 let data=await api()
 if(data['s'+rec.day]?.ok!==rec.ok)throw Error('保存未确认，请刷新。')
 P({...pool,[rec.day]:rec});D(rec.day);R(rec.day);S('');T(0);M('已记录 '+rec.day)
 }catch(e){M(e.message+' 既有记录保留。')}finally{B('')}}
 function backup(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({pool,notes,events:readLedger()})],{type:'application/json'}));a.download='MA5-'+days[0]+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 return <><header><div className="wrap"><div className="brand"><i><ChartNoAxesCombined/></i>五日线手记</div><nav>{[0,3,1,2].map(i=>{let n=tabs[i];let Icon=[ScanLine,NotebookPen,BookOpen,ChartNoAxesCombined][i];return <button key={n} className={tab===i?'on':''} onClick={()=>{if(i!==tab&&dirty.current&&!confirm('未保存的修改会丢失，继续切换？'))return;if(i!==tab)dirty.current=false;if(i===1&&tab!==1)Y(false);touched.current=true;T(i);I(false);M('');window.scrollTo(0,0)}}><Icon/>{n}</button>})}</nav><button className="tools" onClick={()=>I(!io)}><SlidersHorizontal/>数据管理</button></div></header>
 <main className="wrap" onChangeCapture={()=>{touched.current=true}} onClickCapture={()=>{touched.current=true}}>
 {io&&<Cloud connected={connected} pending={pending||!ready} status={status} run={transfer} off={off}/> }
 {io&&<section className="panel io"><div className="row"><h2>数据管理</h2><button onClick={()=>I(false)}>收起</button></div><p>工作日北京时间 15:47 计划筛选，打开时同步。休市、运行延迟或行情异常时请核对收盘日期。未连接 GitHub 时复盘只保存在本机。清除网站数据前请先同步或导出。换设备后可导入复盘，已有日期会保留。</p><div className="actions"><a href="./ma5.py" download><Download/>行情脚本</a><label className="button"><Upload/>导入行情或复盘<input type="file" accept=".json" hidden disabled={!ready||!!busy||pending||dirty.current} onChange={e=>{let x=e.target.files?.[0];if(x)update(x);e.target.value=''}}/></label><button onClick={backup} disabled={!ready}><Download/>导出全部记录</button></div></section>}
 <div className="heading"><div><h1>{['收盘选股','交易复盘','执行纪律','策略验证'][tab]}</h1><p>{['沪深主板 · 4–50 元 · 仅 C 组第一名备选','按股票回看每笔买卖，按日总结执行情况。','固定信号、观察时点和退出条件。','A / B / C 各取第一，保留全部合格样本。'][tab]}</p></div>
 {tab===0&&<div className="actions"><label className="selector" data-value={day}><CalendarDays/><select aria-label="选股日期" value={day} onChange={e=>{D(e.target.value);R(e.target.value);S('')}}>{days.map(d=><option key={d}>{d}</option>)}</select><ChevronDown/></label><button className="primary" onClick={()=>refresh()} disabled={!ready||!!busy}><RefreshCw className={busy?'spin':''}/>同步选股</button></div>}
 </div>
 {(msg||busy)&&<div role="status" className="alert">{busy?busy+' · 请保持页面打开':msg}</div>}
 {tab===0?<><Market day={day} latest={days[0]}/><div className="market"><div className="grid">
 <Chart key={selected.s+day} rec={selected}/>
 <section className="panel funnel"><div className="row"><h2>筛选过程</h2><span className="chip">{partial?'部分数据':'已核验 '+r.ok+' 只'}</span></div>
 <div className="row top"><span>主板快照</span><b>{r.pool.toLocaleString('en-US')} 只</b></div>
 {[['价位及阳线初筛',r.needed],['A　放量上穿 MA5',r.counts[0]],['B　MACD 首次翻红',r.counts[1]],['C　前期下行减速',r.counts[2]]].map(([t,n],i)=><div className="stage" key={t}><div className="row"><span>{t}</span><b>{n}</b></div><div className="track"><i style={{width:(100*n/([r.pool,r.ok,...r.counts][i]||1))+'%'}}/></div></div>)}
 <small>{r.ok} / {r.needed} 只已核对，其中 {r.excluded||0} 只历史不足，按规则排除。</small></section>
 </div>
 <section className="panel candidates"><div className="row"><h2>次日实盘候选 · C <em>{r.picks.length}</em></h2><button className="light" onClick={()=>{R(day);Y(true);T(1);window.scrollTo(0,0)}}><NotebookPen/>{notes[day]?'查看复盘':'写复盘'}</button></div>
 <p><button className="light" onClick={()=>{T(3);window.scrollTo(0,0)}}>查看 A、B、C 各组第一和跟踪结果 →</button></p>
 {r.version!==2?<p className="alert">当前仅有旧版数据，请同步新版名单。旧信号不作实盘候选。</p>:partial&&<p className="alert">{r.needed-r.ok} 只日线未通过校验，结果仅供核对，数据补齐前不作为入场依据。</p>}
 {partial||!r.picks.length?<div className="empty"><i><CalendarCheck/></i><div><b>{partial?'暂无可用实盘名单':'C 组无候选，A、B 不递补'}</b><p>{partial?'请稍后重试，缺失数据可能改变结果。':'下一交易日不开新仓，已有持仓继续按规则检查。'}</p></div></div>:<>{r.picks.map(x=><button className="stock" key={x.s} onClick={()=>{S(x.s);requestAnimationFrame(()=>document.querySelector(".chart")?.scrollIntoView({block:"center"}))}}><b>{x.name} <small>{x.s.slice(2)}</small></b><span>MA5 {f(x.ma)} · 放量 {f(x.ratio)} 倍</span><span>次日观察区间 ¥{band(x).map(f).join(' – ')} · 信号低点 {f(x.l)}</span><ChevronRight/></button>)}<button className="light" onClick={()=>{S('');requestAnimationFrame(()=>document.querySelector(".chart")?.scrollIntoView({block:"center"}))}}>查看上证指数</button></>}
 </section>
 </div><section className="panel"><div className="row"><h2>选股历史</h2><small>{days.length} 个交易日</small></div>{days.map(d=><button key={d} className="history" onClick={()=>{D(d);R(d);S('');window.scrollTo(0,0)}}><b>{d}</b><span>{pool[d].picks.map(x=>x.name).join('、')||(pool[d].ok===pool[d].needed?'无候选':'数据不全')}</span><small>{notes[d]?'已复盘':'待复盘'}</small><ChevronRight/></button>)}</section>
 <footer>{r.source}　·　收盘日 {day}　·　工作日 15:47 计划更新 · 非实时行情</footer>
 </>:tab===3?<Validation pool={pool} day={day} change={D}/>:tab===1?<><div className="journalModes">{['个股跟踪','每日总结'].map((k,i)=><button key={k} aria-pressed={daily===!!i} onClick={()=>switchMode(!!i)}>{k}</button>)}</div>
 {!daily?<Stocks rows={rows} setRows={L} connected={connected} transfer={transfer} dirty={dirty} ready={ready&&!pending} pool={pool}/>:<Review key={date+revision} dirty={dirty} connected={connected} transfer={transfer} date={date} notes={notes} setNotes={N} ready={ready&&!pending} previous={pool[days.find(d=>d<date)]} change={d=>{if(d!==date&&(!dirty.current||confirm('放弃未保存的修改？'))){dirty.current=false;R(d)}}}/>}</>:<Rules/>}
 <footer><ShieldCheck/>{connected?"GitHub 已连接":"本机保存 · 数据管理可开启备份"}　·　MA5 v2.1　·　实盘记录，不自动下单</footer>
 </main></>}
