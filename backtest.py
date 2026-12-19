from ma5 import page,get
import math,datetime as dt,sys,json,re,concurrent.futures as cf,statistics as st,time
END='2026-12-18'
START='2023-12-19'
def daily(s):
    return get('https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData?symbol='+s+'&scale=240&ma=no&datalen=1023')
def universe():
    pool={}
    for i in range(1,81):
        a=page(i)
        for x in a:
            if re.fullmatch(r'(sh60[0135]|sz00[0123])[0-9]{3}',x['symbol']):pool[x['symbol']]=x['name']
        if len(a)<100:break
        time.sleep(.2)
    assert len(pool)>3000
    codes=[s for s,n in pool.items() if not re.search('ST|退|^N|^C',n,re.I)]
    dates=[x['day'] for x in daily('sh000001') if x['day']<=END]
    assert dates[-1]==END and dates[0]<'2022-12-19' and len(set(dates))==len(dates)
    print(len(pool),len(codes),dates[0],dates[-1])
    json.dump(dict(pool=len(pool),codes=sorted(codes),dates=dates),open('universe.json','w'))
def study(s,raw,factors,dates,idx):
    data=[x for x in raw if x['day']<=END and float(x['volume'])>0]
    if not data:return []
    first=dt.date.fromisoformat(data[0]['day'])
    days=[x['day'] for x in data]
    assert sorted(set(days))==days
    vol=[int(x['volume']) for x in data]
    close=[float(x['close']) for x in data]
    c=[x/next(float(z['f']) for z in factors if z['d']<=d) for x,d in zip(close,days)]
    assert all(math.isfinite(x) and x>0 for x in c)
    ma=[sum(c[i-4:i+1])/5 if i>=4 else 0 for i in range(len(c))]
    rows=[]
    for i in range(119,len(c)):
        d=days[i]
        if d<START or d not in idx or idx[d]+5>=len(dates):continue
        if not 4<=close[i]<=50 or close[i]<=float(data[i]['open']) or c[i-1]>ma[i-1]+1e-8:continue
        if (dt.date.fromisoformat(d)-first).days<365:continue
        g=(c[i]/ma[i]-1)*100
        v=vol[i]*5/sum(vol[i-5:i])
        if not .5-1e-8<=g<=3+1e-8 or v<=1:continue
        e=f=c[i-119];dea=bar=0
        for price in c[i-118:i+1]:
            e+=(price-e)*2/13;f+=(price-f)*2/27
            dif=e-f;dea+=(dif-dea)*.2
            prev,bar=bar,2*(dif-dea)
        tier=1
        if prev<=0<bar:
            tier=2
            drop=(ma[i-1]/ma[i-6]-1)*100
            if sum(ma[j]<ma[j-1]-1e-8 for j in range(i-5,i))>=4 and -8-1e-8<=drop<=-3+1e-8 and ma[i]-ma[i-1]>ma[i-1]-ma[i-2]+1e-8:tier=3
        path=None
        if days[i+1:i+6]==dates[idx[d]+1:idx[d]+6]:
            r=[100*(x/c[i]-1) for x in c[i+1:i+6]]
            dd=min((100+x)/(100+max([0]+r[:j+1]))-1 for j,x in enumerate(r))*100
            path=[r[0],r[2],r[4],dd,int(any(c[j]<ma[j]-1e-8 for j in range(i+1,i+6)))]
        rows.append([d,s[2:],tier,g,v,path])
    return rows
def shard(k):
    u=json.load(open('universe.json'));dates=u['dates'];idx={d:i for i,d in enumerate(dates)}
    def work(s):
        try:
            time.sleep(.25)
            raw=daily(s)
            if not raw:raise ValueError()
            if raw[0]['day']>'2025-12-18' or not any(4<=float(x['close'])<=50 for x in raw if START<=x['day']<=END):return s,[]
            js=get('https://finance.sina.com.cn/realstock/company/'+s+'/qfq.js',True)
            factors=json.loads(js[js.index('{'):js.rindex('}')+1])['data']
            return s,study(s,raw,factors,dates,idx)
        except Exception as e:
            print('missing',s,type(e).__name__)
            return s,None
    out=[];bad=[]
    with cf.ThreadPoolExecutor(5) as ex:
        for i,(s,r) in enumerate(ex.map(work,u['codes'][k::4])):
            if r is None:bad.append(s)
            else:out.extend(r)
            if i%100==0:print(i,len(out),len(bad),flush=True)
    json.dump([out,bad],open('part%d.json'%k,'w'),separators=(',',':'))
def stats(rows):
    good=[x[-1] for x in rows if x[-1]]
    obj=dict(n=len(rows),days=len(set(x[0] for x in rows)),valid=len(good))
    if good:
        for i,j in enumerate([1,3,5]):
            r=[z[i] for z in good]
            obj['avg'+str(j)]=round(st.mean(r),4)
            obj['win'+str(j)]=round(100*sum(x>1e-8 for x in r)/len(r),3)
        obj.update(median=round(st.median(r),4),dd=round(st.mean(x[3] for x in good),4),broken=round(100*st.mean(x[4] for x in good),3))
    return obj
def aggregate():
    u=json.load(open('universe.json'));allrows=[];bad=[]
    for i in range(4):
        a,b=json.load(open('part%d.json'%i));allrows+=a;bad+=b
    allrows.sort(key=lambda x:(x[0],x[3],-x[4],x[1]))
    result=dict(start=START,end=END,last=u['dates'][-6],pool=u['pool'],eligible=len(u['codes']),missing=len(bad),periods={})
    for label,lo,hi in [('all',START,END),('early',START,'2025-12-31'),('late','2026-01-01',END)]:
        days=[d for d in u['dates'][:-5] if lo<=d<=hi and (label!='early' or u['dates'][u['dates'].index(d)+5]<=hi)]
        valid=set(days)
        tables={'days':len(days),'all':[],'top':[],'bins':[]}
        for tier in [1,2,3]:
            base=[x for x in allrows if x[0] in valid and x[2]>=tier]
            for v in [1,1.25,1.5]:
                a=[x for x in base if x[4]>=v]
                top={}
                for x in a:top.setdefault(x[0],x)
                tables['all'].append(stats(a));tables['top'].append(stats(list(top.values())))
            for l,h in [(1,1.25),(1.25,1.5),(1.5,2),(2,3),(3,math.inf)]:
                tables['bins'].append(stats([x for x in base if l<=x[4]<h]))
        result['periods'][label]=tables
    print('coverage',len(u['codes']),len(bad),'signals',len(allrows))
    assert len(bad)<.2*len(u['codes']) and len(allrows)>100
    json.dump(result,open('volume-history.json','w'),separators=(',',':'))
if __name__=='__main__':
    mode=sys.argv[1]
    if mode=='universe':universe()
    elif mode=='aggregate':aggregate()
    else:shard(int(mode))
