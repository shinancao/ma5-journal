import {valid,calc,summary} from './scan.mjs'
export const now=()=>new Date(Date.now()+28800000).toISOString()
export function checkIndex(index){
 const day=index?.[2]?.at(-1)?.[0],ix=index&&index[0]==='sh000001'&&calc(index,day)
 if(!ix||day>now().slice(0,10)||day<'2026-12-18'||(day===now().slice(0,10)&&now().slice(11,16)<'15:30'))throw Error('未取得已收盘的上证指数日线。交易日请在 15:30 后重试。')
 return ix
}
export function prepare(rows){
 let pool=new Map(rows.filter(x=>valid(x[0])).map(x=>[x[0],x]))
 if(pool.size<3000||pool.size!==rows.length||rows.some(x=>!x[1]||![x[2],x[3],x[4]].every(Number.isFinite)||(x[4]>0&&(!x[5]||x[5]<'15:00'))))throw Error('主板快照缺失、重复或尚未收盘，已停止更新。')
 return rows.filter(([,name,c,o,v])=>!/ST|退|^N|^C/i.test(name)&&c>=4&&c<=50&&c>o&&o>0&&v>0)
}
export function finish(index,rows,bars){
 const ix=checkIndex(index),day=ix.d,todo=prepare(rows),lookup=new Map(bars.filter(Boolean).map(x=>[x[0],x]))
 let excluded=0,volOnly=0
 let items=todo.map(([s,name,c,o])=>{
 let b=lookup.get(s)
 if(!b)return null
 const lines=b[2],last=lines.at(-1)
 if(!last||last[0]!==day||Math.abs(+last[2]-c)>=.005||Math.abs(+last[1]-o)>=.005)return null
 if(lines.length<120||!(Date.parse(day)-Date.parse(lines[0][0])>=365*86400000)){excluded++;return null}
 b[1]=name
 if(b[3]==='volume'){
 if(5*Number(last[5])<1.5*lines.slice(-6,-1).reduce((t,y)=>t+Number(y[5]),0))volOnly++
 return null
 }
 let rec=calc(b,day)
 return rec&&Math.abs(rec.c-c)<.005&&Math.abs(rec.o-o)<.005?rec:null})
 const r=summary(day,rows.length,todo.length,items,'新浪财经 · 腾讯行情')
 r.ok+=excluded+volOnly;r.excluded=excluded;r.volOnly=volOnly
 if(r.ok<todo.length*.8)throw Error('有效行情不足 80%，不写入。可稍后重试或导入行情。')
 if(r.ok<r.needed)r.picks=[]
 return {...r,index:ix}
}
