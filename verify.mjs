import {prepare,finish} from './lib/client.mjs'
import {summary,valid,calc} from './lib/scan.mjs'
import assert from 'node:assert/strict'
const rows=Array.from({length:3000},(_,i)=>['sh'+(600000+i+(i>=2000?1000:0)),'普通',10,9,100,'15:00'])
;[4,50,3.99,50.01].forEach((p,i)=>{rows[i][2]=p;rows[i][3]=p-1})
;['ST测试','*ST测试','新ST测试','退市测试'].forEach((n,i)=>rows[i+4][1]=n)
assert.deepEqual(prepare(rows).slice(0,3).map(x=>x[0]),['sh600000','sh600001','sh600008'])
for(const s of ['sh688001','sz300123','sz301000','bj920001'])assert(!valid(s))
const raw=Array.from({length:270},(_,i)=>{const p=20-Math.max(0,i-209)*.1+(i===269?.5:0);return [new Date(Date.UTC(2026,11,18-(269-i)*2)).toISOString().slice(0,10),p-.01,p,p+.05,p-.05,i===269?150:100]})
const day='2026-12-18',x=calc(['sh600008','测试',raw],day)
assert.equal(x.tier,3)
const input=rows.map(r=>[...r])
for(const r of input)r[3]=r[2]
input[8][2]=x.c;input[8][3]=x.o
for(const [age,n] of [[364,0],[365,1]]){
 const bars=structuredClone(raw);bars[0][0]=new Date(Date.parse(day)-age*86400000).toISOString().slice(0,10)
 for(let i=1;i<270;i++)bars[i][0]=new Date(Date.parse(day)-(269-i)*86400000).toISOString().slice(0,10)
 const r=finish(['sh000001','指数',raw],input,[['sh600008','测试',bars]])
 assert.equal(r.picks.length,n)
}
const samples=[{...x,tier:1,s:'sz000001',gap:.7},{...x,tier:2,s:'sh600001',gap:.9},{...x,tier:3,s:'sh600002',gap:1}]
const sum=a=>summary(day,3000,a.length,a,'fixture')
assert.deepEqual(sum(samples).leaders,samples.map(x=>x.s))
assert.deepEqual(sum([x]).leaders,[x.s,x.s,x.s])
assert.equal(sum(samples.slice(0,2)).picks.length,0)
assert.equal(sum([x,{...x,s:'sh600001'}]).picks.length,1)
console.log('PASS eligibility, age, rank, overlap and no substitution')
for(const v of [100,101,125,149,150]){
 const bars=structuredClone(raw)
 bars.at(-1)[5]=v
 const r=sum([calc(['sh600008','测试',bars],day)])
 assert.equal(r.extra.length,Number(v>100&&v<150))
 assert.equal(r.picks.length,Number(v>=150))
 if(r.extra.length)assert.equal(r.extra[0].tier,3)
}
