'use client'
import {useState} from 'react'
export function Chart({rec}){
 const [hover,set]=useState(null),a=rec.lines,last=a.length-1,k=a[hover??last],delta=(k.c/a[Math.max(0,(hover??last)-1)].c-1)*100
 const lo=Math.min(...a.map(x=>Math.min(x.ma,x.l))),hi=Math.max(...a.map(x=>Math.max(x.ma,x.h))),m=Math.max(...a.map(x=>x.v)),top=hi+(hi-lo)*.06,bottom=lo-(hi-lo)*.06
 const X=i=>12+i*17,Y=v=>12+172*(top-v)/(top-bottom)
 return <section className="panel chart"><div className="row"><b>{rec.name} <small>{rec.s.slice(2)}</small></b><small>日线 · 近 35 日</small></div>
 <div className="price"><strong>{k.c.toFixed(2)}</strong><span className={delta>=0?'rise':'fall'}>{delta>=0?'+':''}{delta.toFixed(2)}%</span><span className="legend">MA5　{k.ma.toFixed(2)}</span></div>
 <svg viewBox="0 0 730 286" width="100%" role="img" aria-label={rec.name+'日K线、五日均线和成交量'} onClick={e=>{let r=e.currentTarget.getBoundingClientRect();set(Math.min(last,Math.max(0,Math.round(((e.clientX-r.left)*730/r.width-12)/17))))}} onPointerLeave={e=>{if(e.pointerType==="mouse")set(null)}} onPointerMove={e=>{let r=e.currentTarget.getBoundingClientRect();set(Math.min(last,Math.max(0,Math.round(((e.clientX-r.left)*730/r.width-12)/17))))}}>
 {[0,1,2,3,4].map(i=><g key={i}><path d={'M0 '+(12+i*43)+'H605'} stroke="#dce3ea" strokeDasharray="4 4"/><text x="727" textAnchor="end" y={17+i*43}>{(top-(top-bottom)*i/4).toFixed(2)}</text></g>)}
 {a.map((b,i)=>{let x=X(i),color=b.c>=b.o?'#dc545a':'#079977'
 return <g key={i} fill={color}><path stroke={color} strokeWidth={1.6} d={'M'+x+' '+Y(b.h)+'V'+Y(b.l)}/><rect x={x-5} width="10" y={Y(Math.max(b.o,b.c))} height={Math.max(1.8,Math.abs(Y(b.o)-Y(b.c)))}/><rect x={x-5} y={244-42*b.v/m} width={10} height={42*b.v/m} opacity=".65"/>{[2,10,18,26,33].includes(i)&&<text x={x} y="269" textAnchor="middle">{b.d.slice(5)}</text>}</g>})}
 <polyline points={a.map((b,i)=>[X(i),Y(b.ma)].join(',')).join(' ')} stroke="#df9424" strokeWidth="2.7" fill="none" strokeLinejoin="round"/>
 {hover!==null&&<path stroke="#567" strokeDasharray="4 4" d={'M'+X(hover)+' 0V246'}/>}
 </svg><div className="meta"><small>{k.d.slice(5)}</small>{['开','高','低','收'].map((n,i)=><small key={n}>{n} {[k.o,k.h,k.l,k.c][i].toFixed(2)}</small>)}</div></section>
}
