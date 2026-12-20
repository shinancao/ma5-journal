import {useEffect,useRef,useState} from 'react'
import {RefreshCw,ChevronLeft,ChevronRight} from 'lucide-react'
import snapshot from '../market-close.json'
import './market.css'
const red='#bf4534',green='#00816e',navy='#173d60',gold='#be7711',blue='#356bd0',violet='#915eb6'
const nf=(n,d=0)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})
const signed=(n,d=2)=>(n>0?'+':'')+nf(n,d)
const tone=n=>n>0?red:n<0?green:navy
const cached='market.indicators.202607'
const fields=Object.keys(snapshot[0]).filter(k=>k!=='day')
function valid(x){
 return Array.isArray(x)&&x.length>=snapshot.length&&x.every((v,i)=>/^\d{4}-\d\d-\d\d$/.test(v.day)&&
 (!i||v.day>x[i-1].day)&&(i>=snapshot.length||v.day===snapshot[i].day)&&fields.every(k=>Number.isFinite(v[k]))&&
 v.valid>0&&v.mainvalid>0&&v.amt>0&&v.above<=v.valid&&v.high+v.low<=v.valid)
}
function fromCache(){try{let v=JSON.parse(localStorage.getItem(cached));if(valid(v))return v}catch{}return snapshot}
function Menu({options,value,set}){
 return <div className="mx-options">{options.map(([v,n])=><button key={v} aria-pressed={value===v} onClick={()=>set(v)}>{n}</button>)}</div>
}
function Dot({color,children}){return <span><i style={{background:color}}/>{children}</span>}
function Change({v,unit='%'}){return <b style={{color:tone(v)}}>{signed(v)}{unit}</b>}
function Plot({label,rows,lines,mode}){
 const [hover,H]=useState(null),[width,W]=useState(340),ref=useRef()
 useEffect(()=>{const ro=new ResizeObserver(([v])=>W(Math.max(225,Math.round(v.contentRect.width))));ro.observe(ref.current);return ()=>ro.disconnect()},[])
 const height=148,L=51,R=width-10,B=122,T=12,n=rows.length,vals=rows.flatMap(r=>lines.map(([k])=>r[k]))
 const min=Math.min(...vals),max=Math.max(...vals),pad=(max-min)*.085||1
 const lo=mode?0:min-pad,hi=mode==='pct'?100:max+pad
 const X=i=>n===1?(L+R)/2:L+(R-L)*i/(n-1),Y=v=>B-(v-lo)*(B-T)/(hi-lo)
 const pick=e=>H(Math.min(n-1,Math.max(0,Math.round((e.clientX-ref.current.getBoundingClientRect().left-L)*(n-1)/(R-L)))))
 const p=hover!=null&&rows[hover],ticks=[...new Set([0,Math.round((n-1)/2),n-1])]
 return <div className="mx-plot" ref={ref} tabIndex="0" role="group" aria-label={label+'，左右键逐日查看'} onKeyDown={e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();H(Math.min(n-1,Math.max(0,(hover??n-1)+(e.key==='ArrowLeft'?-1:1))))}
  if(e.key==='Escape')H(null)
 }} onPointerMove={pick} onPointerDown={pick} onPointerLeave={e=>{if(e.pointerType==='mouse')H(null)}} onPointerCancel={()=>H(null)} onBlur={()=>H(null)}>
 <svg viewBox={'0 0 '+width+' '+height} role="img" aria-label={label}>
 {[0,1,2,3,4].map(i=>{const v=lo+(hi-lo)*i/4,y=Y(v);return <g key={i}><path d={'M'+L+' '+y+' H'+R} stroke={mode==='pct'&&i===2?'#859cab':'#e0e9f0'} strokeDasharray="3 3"/><text x={L-6} y={y+4} textAnchor="end">{nf(v,hi-lo<5?2:0)}{mode==='pct'?'%':''}</text></g>})}
 {ticks.map(i=><text key={i} x={X(i)} y={143} textAnchor={n===1?'middle':i===0?'start':i===n-1?'end':'middle'}>{rows[i].day.slice(5)}</text>)}
 {lines.map(([k,color],j)=>{
 if(mode==='amount'&&!j){const w=Math.min(17,.74*(R-L)/n);return <g key={k} fill={color}>{rows.map((r,i)=><rect key={i} x={X(i)-w/2} width={w} y={Y(r[k])} height={B-Y(r[k])} rx="1"/>)}</g>}
 const path=rows.map((r,i)=>(i?'L':'M')+X(i).toFixed(2)+' '+Y(r[k]).toFixed(2)).join('')
 return <g key={k}>{mode==='pct'&&<path d={path+'L'+R+' '+B+'H'+L+'Z'} fill={color} opacity=".08"/>}<path d={path} fill="none" stroke={color} strokeWidth={j&&lines.length>3?1.5:2} strokeLinejoin="round"/><circle cx={X(n-1)} cy={Y(rows[n-1][k])} r={2.7} fill={color}/></g>
 })}
 {p&&<path d={'M'+X(hover)+' '+T+'V'+B} stroke="#45596a" strokeDasharray="4 2"/>}
 </svg>{p&&<div className="mx-tip" role="status" style={hover>n/2?{left:2}:{right:2}}>{p.day}{lines.map(([k,c,l])=><div key={k}>{l}　{nf(p[k],mode==='counts'?0:2)}{mode==='pct'?'%':''}</div>)}</div>}
 </div>
}
export function Market({day,latest}){
 const [data,D]=useState(fromCache),[idx,I]=useState('sh'),[scope,G]=useState(''),[span,S]=useState(60),[date,A]=useState(''),[status,M]=useState(''),[fold,F]=useState(false)
 const lock=useRef(false)
 async function sync(){
  if(lock.current)return
  lock.current=true;M('正在核对…')
  try{
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),12000)
   try{
    const r=await fetch('https://raw.githubusercontent.com/shinancao/ma5-journal/main/market-close.json',{cache:'no-store',credentials:'omit',signal:ac.signal})
    if(!r.ok)throw Error()
    const v=await r.json()
    if(!valid(v)||v.length<fromCache().length)throw Error()
    D(prev=>v.length>=prev.length?v:prev)
    try{localStorage.setItem(cached,JSON.stringify(v))}catch{}
    M('')
   }finally{clearTimeout(timer)}
  }catch{M('更新失败，已保留上次数据')}finally{lock.current=false}
 }
 useEffect(()=>{sync();const refresh=()=>{if(!document.hidden)sync()};document.addEventListener('visibilitychange',refresh);const timer=setInterval(refresh,900000);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh)}},[])
 useEffect(()=>{A(day===latest?'':day)},[day,latest])
 const last=data.at(-1).day,pos=data.findIndex(r=>r.day===date),end=pos<0?data.length-1:pos,d=data[end],prev=data[end-1],arr=data.slice(span?Math.max(0,end+1-span):0,end+1)
 function move(i){A(i===data.length-1?'':data[i].day)}
 const f=k=>d[scope+k],name=scope?'沪深主板':'沪深北',mas=[5,10,20,60].map((v,i)=>[idx+v,[gold,blue,violet,green][i],'MA'+v])
 const rows=arr.map(r=>({...r,pct:100*r[scope+'above']/r[scope+'valid']}))
 const pct=rows.at(-1).pct,net=f('high')-f('low')
 const plot=(label,lines,mode)=><Plot key={d.day+idx+scope+span+label} {...{label,lines,rows,mode}}/>
 return <section className="mx panel" aria-label="市场环境">
 <div className="mx-row"><div className="mx-line"><h2>市场环境</h2><span className="mx-latest">更新至 {last}</span><button title="刷新市场指标" aria-label="刷新市场指标" onClick={sync}><RefreshCw className={status==='正在核对…'?'spin':''}/></button></div>
 <div className="mx-line"><button aria-label="上一交易日" disabled={!end} onClick={()=>move(end-1)}><ChevronLeft/></button>
 <select aria-label="市场收盘日" value={d.day} onChange={e=>A(e.target.value===last?'':e.target.value)}>{data.slice().reverse().map(x=><option key={x.day}>{x.day}</option>)}</select>
 <button aria-label="下一交易日" disabled={d.day===last} onClick={()=>move(end+1)}><ChevronRight/></button>
 {d.day!==last&&<button onClick={()=>A('')}>最新</button>}<button onClick={()=>F(!fold)} aria-expanded={!fold}>{fold?'展开':'收起'}</button></div></div>
 {status&&<p role="status">{status}</p>}
 {((date&&pos<0)||day>last)&&<p>所选选股日暂无市场数据，下方显示 {d.day} 的市场指标。</p>}
 {fold?<p>成交 {nf(d.amt)} 亿 · 站上 MA20 占 {nf(pct,2)}% · 新高 {f('high')} / 新低 {f('low')}（{name}）</p>:<>
 <div className="mx-row mx-tools"><Menu options={[[20,'20 日'],[60,'60 日'],[0,'7 月起']]} value={span} set={S}/><span>截至 {d.day} · {arr.length} 个交易日</span></div>
 <div className="mx-grid">
 <article><div className="mx-row"><h3>指数均线</h3><Menu value={idx} set={I} options={[['sh','上证'],['sz','深成'],['bj','北证50']]}/></div>
 <div className="mx-num">{nf(d[idx],2)} <small>{prev&&<Change v={(d[idx]/prev[idx]-1)*100}/>}　均线较 5 日前</small></div>
 <div className="mx-legend mx-ma">{mas.map(([k,c,t])=><Dot key={k} color={c}>{t}<br/><Change v={d[k+'s']}/></Dot>)}</div>
 {plot('收盘与均线',[[idx,navy,'收盘'],...mas])}</article>
 <article><div className="mx-row"><h3>全市场成交额</h3><span>沪深北 · 亿元</span></div>
 <div className="mx-num">{nf(d.amt,2)} <small><Change v={d.daypct}/></small></div>
 <div>较前日 <Change v={d.delta} unit=" 亿"/>　5 日均额较 20 日 <Change v={100*(d.a5/d.a20-1)}/></div>
 <div className="mx-legend"><Dot color={blue}>5 日 {nf(d.a5)}</Dot><Dot color={gold}>20 日 {nf(d.a20)}</Dot></div>
 {plot('成交额与均额',[['amt','#b0cadd','成交额'],['a5',blue,'5 日均额'],['a20',gold,'20 日均额']],'amount')}</article>
 <div className="mx-row mx-scope"><strong>个股统计</strong><Menu options={[['','全市场'],['main','沪深主板']]} value={scope} set={G}/></div>
 <article><div className="mx-row"><h3>站上 20 日均线</h3><span>{name}</span></div>
 <div className="mx-num">{nf(pct,2)}% <small>{prev&&<Change v={pct-100*prev[scope+'above']/prev[scope+'valid']} unit=" 个百分点"/>}</small></div>
 <div>站上 {nf(f('above'))} 只　有效样本 {nf(f('valid'))} 只</div>
 {plot('站上占比',[['pct',green,'站上占比']],'pct')}</article>
 <article><div className="mx-row"><h3>20 日收盘新高与新低</h3><span>{name}</span></div>
 <div className="mx-num"><strong style={{color:red}}>{nf(f('high'))}</strong> <small>新高</small>　<strong style={{color:green}}>{nf(f('low'))}</strong> <small>新低</small></div>
 <div className="mx-legend"><Dot color={red}>新高</Dot><Dot color={green}>新低</Dot>净差 {signed(net,0)} 只</div>
 {plot('收盘新高新低',[[scope+'high',red,'新高'],[scope+'low',green,'新低']],'counts')}</article></div>
 <details><summary>数据来源与统计口径</summary>
 <p>通达信沪深京盘后日线。工作日北京时间 17:17 计划更新，20:17 补查，行情延迟或校验失败时保留上次完整收盘日。可轻触折线看单日数值，市场日期可独立于下方选股日期回看。图表从 2026-07-01 开始，计算均线使用更早的日线。</p>
 <p>指数各均线以 5 个交易日前为基准。全市场成交额汇总上证综指、深证成指、北证 50 的市场成交额字段，以逐只成交额合计交叉核验。下方范围切换只影响两张个股统计图。</p>
 <p>沪深北 A 股及相关存托凭证，含风险警示股。近 20 个市场交易日均有成交才计入分母。未复权收盘严格高于 20 日均价计站上，严格高于或低于此前 19 日收盘极值计新高或新低，平纪录不计。除权和退市会影响统计。</p></details></>}
 </section>
}
