"""Daily indicators for the startup event study. Percent units. No orders or account data."""
import numpy as np
import json,sys,time,datetime as dt,concurrent.futures as cf
from backtest import daily,get,START,END
def indicators(raw,factors,dates):
    a=[x for x in raw if x['day']<=END and float(x['volume'])>0]
    if len(a)<120:return []
    days=[x['day'] for x in a]
    assert days==sorted(set(days))
    adj=np.array([next(float(z['f']) for z in factors if z['d']<=d) for d in days])
    o,h,l,c,v=np.array([[float(x[k]) for x in a] for k in ['open','high','low','close','volume']])
    px=c.copy()
    o,h,l,c=[x/adj for x in (o,h,l,c)]
    assert np.all(np.isfinite(c)&(l>0)&(c>0)&(h>=l))
    def ma(n):
        return np.r_[np.full(n-1,np.nan),np.convolve(c,np.ones(n)/n,'valid')]
    m5,m10,m20=map(ma,[5,10,20])
    # Reset both EMAs at the beginning of each 120-bar window as in the current screener.
    e=f=c[:-119].copy(); dea=0; bar=0
    for j in range(1,120):
        price=c[j:j+len(e)]
        e=e+(price-e)*2/13;f=f+(price-f)*2/27
        dif=e-f;dea=dea+(dif-dea)*.2
        prev,bar=bar,2*(dif-dea)
    first=dt.date.fromisoformat(days[0]);out=[]
    for i in range(119,len(a)):
        d=days[i]
        if d<START or d not in dates:continue
        t=dates[d]
        if not (4<=px[i]<=50) or (dt.date.fromisoformat(d)-first).days<365:continue
        def change(x,y):return 100*(x/y-1)
        m=[m5,m10,m20]
        s,b,p=[change(x[i],x[i-1]) for x in m]
        g5,g10,g20=[change(c[i],x[i]) for x in m]
        ch=change(c[i],c[i-1])
        spread=change(max(x[i] for x in m),min(x[i] for x in m))
        vol=5*v[i]/sum(v[i-5:i])
        red=bar[i-119];prior=prev[i-119]
        mac=3 if red>0 and prior<=0 else 2 if red>0 else 1 if red>prior else 0
        loc=(c[i]-l[i])/max(h[i]-l[i],1e-10)
        release=any(c[j]<=m20[j]+1e-8 for j in range(i-5,i))
        br=max([0]+[n for n in (3,5,10) if c[i]>max(c[i-n:i])+1e-8])
        up=c[i]>o[i]
        d2=(s>.5+1e-8 and m5[i]>m10[i]+1e-8 and b>=-.10000001 and p>=-.50000001 and min(g5,g10,g20)>1e-8 and release and up and ch>=2-1e-8 and br>=5 and vol>1 and red>0 and loc>=.6-1e-8)
        tier=0
        if up and c[i-1]<=m5[i-1]+1e-8 and .5-1e-8<=g5<=3+1e-8 and vol>=1.5:
            tier=1
            if mac==3:
                tier=2
                if -8-1e-8<=change(m5[i-1],m5[i-6])<=-3+1e-8 and sum(m5[j]<m5[j-1]-1e-8 for j in range(i-5,i))>=4 and m5[i]-m5[i-1]>m5[i-1]-m5[i-2]+1e-8:tier=3
        pastmax=max(5*v[j]/sum(v[j-5:j]) for j in range(i-5,i))
        peak=[change(c[i],max(c[i-k:i])) for k in [10,20,30]]
        future=[np.nan]*13
        if i+5<len(a) and dates.get(days[i+5])==t+5 and all(dates.get(days[i+j])==t+j for j in range(1,6)):
            js=range(i+1,i+6)
            r=[change(c[j],c[i]) for j in js]
            stop=next((j for j in js if c[j]<m5[j]-1e-8),i+6)
            hi=change(max(h[i+1:i+6]),c[i])
            lo=change(min(l[i+1:i+6]),c[i])
            pre=change(max(h[i+1:min(i+6,stop+1)]),c[i])
            dd=min(change(c[j],max(c[i:j+1])) for j in js)
            future=[*r,hi,lo,pre,dd,stop-i,change(o[i+1],c[i]),int(h[i+1]==l[i+1]),change(h[i+1],c[i])]
        out.append([t,ch,s,b,p,*[change(x[i],x[i-3]) for x in m],g5,g10,g20,spread,vol,mac,loc,br,release,up,pastmax,*peak,d2,tier,*future])
    return out
names='t ch s b p s3 b3 p3 g5 g10 g20 spread vol mac loc br release up pastmax peak10 peak20 peak30 d2 tier r1 r2 r3 r4 r5 hi lo pre dd stop gap flat hi1'.split()
def main(k):
    u=json.load(open('universe.json'));dates={d:i for i,d in enumerate(u['dates'])}
    def work(s):
        try:
            time.sleep(.35)
            raw=daily(s)
            if not raw:raise ValueError()
            if raw[0]['day']>'2025-12-18' or not any(4<=float(x['close'])<=50 for x in raw if START<=x['day']<=END):return s,[]
            js=get('https://finance.sina.com.cn/realstock/company/'+s+'/qfq.js',True)
            f=json.loads(js[js.index('{'):js.rindex('}')+1])['data']
            return s,indicators(raw,f,dates)
        except Exception as err:
            print('missing',s,str(err)[:100]);return s,None
    out={};bad=[]
    with cf.ThreadPoolExecutor(5) as ex:
        for i,(s,r) in enumerate(ex.map(work,u['codes'][k::8])):
            if r is None:bad.append(s)
            elif r:out[s]=np.asarray(r,dtype='float32')
            if i%100==0:print(i,len(out),len(bad))
    print(len(out),len(bad))
    np.savez_compressed('study%d.npz'%k,names=names,bad=bad,**out)
if __name__=='__main__':main(int(sys.argv[1]))
