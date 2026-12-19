import {finish} from './lib/client.mjs'
import fs from 'node:fs'
const file=fs.readdirSync('.').find(x=>/^ma5-\d{4}-\d\d-\d\d.json$/.test(x))
const {index,rows,bars,schema,follow={},minutes={}}=JSON.parse(fs.readFileSync(file))
if(schema!==2)throw Error('需要新版行情')
const r=finish(index,rows,bars)
const history=JSON.parse(fs.readFileSync('history.json'))
console.log(r.day,r.pool,r.ok,r.needed,r.counts,r.leaders)
const old=history[r.day]
if(!old||old.version!==2||old.ok<r.ok||(!old.extra&&old.ok===r.ok))history[r.day]=r
const sessions=index[2].map(x=>x[0])
for(const record of Object.values(history)){
 const start=sessions.indexOf(record.day)
 if(start<0||start===sessions.length-1||record.version!==2)continue
 const days=sessions.slice(start+1,start+6)
 for(const sig of record.signals.concat(record.extra||[])){
  if(sig.path.length===5&&sig.path.every(Boolean))continue
  const data=follow[sig.s]||[]
  const origin=data.find(x=>x[0]===record.day)
  if(!origin||!(+origin[2]>0))continue
  const factor=sig.c/+origin[2]
  sig.path=days.map((d,i)=>{
   const k=data.findIndex(x=>x[0]===d)
   if(k<4||!(+data[k][5]>0))return sig.path[i]||null
   const [,o,c,h,l]=data[k].map(Number)
   const ma=data.slice(k-4,k+1).reduce((a,x)=>a+Number(x[2]),0)/5
   if(![o,c,h,l,ma].every(v=>Number.isFinite(v)&&v>0))return sig.path[i]||null
   return {d,ret:100*(c*factor/sig.c-1),high:100*(h*factor/sig.c-1),low:100*(l*factor/sig.c-1),broken:c<ma-1e-8}
  })
  const m=minutes[sig.s]
  if(m&&m.day===days[0]&&Math.abs(factor-1)<.00001&&sig.path[0]){
   const gap=100*(5*m.price/(sig.sum+m.price)-1)
   sig.trigger=m.low>=sig.l&&gap>=.5-1e-8&&gap<=3+1e-8
   sig.price1450=m.price
  }
 }
}
fs.writeFileSync('history.json',JSON.stringify(history))
