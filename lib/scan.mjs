export const valid=s=>/^(sh60[0135]|sz00[0123])\d{3}$/.test(s)
export function calc([s,name,data],day){
 if((!valid(s)&&s!=='sh000001')||typeof name!='string'||/ST|退/i.test(name)||!Array.isArray(data)||data.length<120||data.at(-1)[0]!==day)return null
 const a=data.slice(-120).map(([d,o,c,h,l,v])=>[d,+o,+c,+h,+l,+v])
 if(a.some(([d,o,c,h,l,v],i)=>!/^\d{4}-\d\d-\d\d$/.test(d)||(i&&a[i-1][0]>=d)||![o,c,h,l,v].every(Number.isFinite)||Math.min(o,c)<l-0.001||Math.max(o,c)>h+0.001||l<=0||v<=0))return null
 let e=a[0][2],f=e,dea=0
 const lines=a.map(([d,o,c,h,l,v],i)=>{
 e+=(c-e)*2/13;f+=(c-f)*2/27;let dif=e-f;dea+=(dif-dea)*.2
 const ma=i<4?null:a.slice(i-4,i+1).reduce((t,k)=>t+k[2],0)/5
 return {d,o,c,h,l,v,ma,bar:2*(dif-dea)}
 })
 const k=lines.at(-1),y=lines.at(-2),ratio=k.v/(lines.slice(-6,-1).reduce((t,x)=>t+x.v,0)/5),gap=(k.c/k.ma-1)*100,drop=(y.ma/lines.at(-7).ma-1)*100
 const down=lines.slice(-6,-1).filter((x,i)=>x.ma<lines.at(i-7).ma-1e-8).length
 const setup=k.c>k.o&&y.c<=y.ma+1e-8&&gap>=.5-1e-8&&gap<=3+1e-8
 const base=setup&&ratio>=1.5
 const red=k.bar>0&&y.bar<=0
 const steep=down>=4&&drop>=-8-1e-8&&drop<=-3+1e-8&&k.ma-y.ma>y.ma-lines.at(-3).ma+1e-8
 return {s,name,...k,ratio,gap,drop,down,volumeTier:setup&&ratio>1?(red?(steep?3:2):1):0,tier:!base?0:!red?1:!steep?2:3,lines:lines.slice(-35)}
}
export function summary(day,pool,needed,items,source){
 const counted=[...new Map(items.filter(Boolean).map(x=>[x.s,x])).values()]
 const list=counted.filter(x=>x.tier).sort((a,b)=>a.gap-b.gap||b.ratio-a.ratio||a.s.slice(2).localeCompare(b.s.slice(2)))
 const counts=[1,2,3].map(i=>list.filter(x=>x.tier>=i).length)
 const leaders=[1,2,3].map(i=>list.find(x=>x.tier>=i)?.s||null)
 const signals=list.map(({lines,s,name,c,l,ma,ratio,gap,drop,down,tier,bar})=>({s,name,c,l,ma,ratio,gap,drop,down,tier,bar,sum:lines.slice(-4).reduce((a,x)=>a+x.c,0),path:[]}))
 const extra=counted.filter(x=>x.volumeTier&&!x.tier).map(({s,name,c,l,ratio,gap,volumeTier,lines})=>({s,name,c,l,ratio,gap,tier:volumeTier,sum:lines.slice(-4).reduce((a,x)=>a+x.c,0),path:[]}))
 return {version:2,extra,day,pool,needed,ok:counted.length,source,counts,signals,leaders,picks:list.filter(x=>x.tier===3).slice(0,1)}
}
