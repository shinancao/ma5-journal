"""Build a compact, append-only dashboard from the TDX post-close archive."""
import datetime as dt, json, sys, re, zipfile, os
from pathlib import Path
import numpy as np
import pandas as pd

start=20260701
out=Path('market-close.json')
today=dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date().isoformat()
def require(test,msg):
    if not test: raise ValueError(msg)

def collect(z):
    files={i.filename.replace('\\','/').split('/')[-1][:-4].lower():i for i in z.infolist() if i.filename.lower().endswith('.day')}
    fmt=np.dtype([(k,'<f4' if k=='amt' else '<u4') for k in 'd o h l c amt vol other'.split()])
    def read(s):
        a=np.frombuffer(z.read(files[s]),dtype=fmt)
        return a[a['d']>=20260101]
    cal=read('sh000001')['d'].astype(int)
    require(np.all(np.diff(cal)>0) and (cal==start).any(),'invalid calendar')
    df=pd.DataFrame({'day':pd.to_datetime(cal.astype(str)).strftime('%Y-%m-%d')})
    df['amt']=0.
    keys=['day']
    for sym,k in [('sh000001','sh'),('sz399001','sz'),('bj899050','bj')]:
        a=read(sym)
        require(np.array_equal(a['d'],cal) and (a['amt']>0).all() and (a['c']>0).all(),sym+' incomplete')
        df[k]=a['c']/100
        df['amt']+=a['amt'].astype(float)/1e8
        keys.append(k)
        for n in [5,10,20,60]:
            col=k+str(n)
            df[col]=df[k].rolling(n).mean()
            df[col+'s']=df[col].pct_change(5,fill_method=None)*100
            keys.extend([col,col+'s'])
    df['daypct']=df.amt.pct_change()*100
    df['delta']=df.amt.diff()
    df['a5']=df.amt.rolling(5).mean()
    df['a20']=df.amt.rolling(20).mean()
    keys+=['amt','daypct','delta','a5','a20']
    codes=sorted(s for s in files if re.fullmatch('(sh60[0135]|sh68[89]|sz00[0123]|sz30[012]|bj920)[0-9]{3}',s))
    price=np.full((len(cal),len(codes)),np.nan)
    total=np.zeros(len(cal))
    for j,s in enumerate(codes):
        a=read(s)
        a=a[(a['c']>0)&(a['amt']>0)&(a['vol']>0)]
        if not len(a):continue
        ix=np.searchsorted(cal,a['d'])
        require(np.all(np.diff(ix)>0) and (ix<len(cal)).all() and np.array_equal(cal[ix],a['d']),s+' inconsistent dates')
        price[ix,j]=a['c']  # integer cents
        total[ix]+=a['amt'].astype(float)/1e8
    # Same unadjusted 20-session window as the research tables.
    for prefix,indices in [('',list(range(len(codes)))),('main',[i for i,c in enumerate(codes) if c.startswith(('sh60','sz00'))])]:
        p=pd.DataFrame(price[:,indices])
        total20=p.rolling(20).sum()
        valid=total20.notna()
        values={'valid':valid.sum(axis=1),'above':(20*p>total20).sum(axis=1),
                'high':(p>p.shift().rolling(19).max()).sum(axis=1),
                'low':(p<p.shift().rolling(19).min()).sum(axis=1)}
        for key,val in values.items():
            df[prefix+key]=val
            keys.append(prefix+key)
    mask=cal>=start
    require((abs(total[mask]/df.amt[mask]-1)<.015).all(),'exchange turnover cross-check failed')
    require((df.valid[mask]>5000).all() and (df.mainvalid[mask]>2700).all(),'incomplete coverage')
    for exchange,minimum in [('sh',2100),('sz',2600),('bj',250)]:
        require((np.isfinite(price[mask][:,[j for j,s in enumerate(codes) if s.startswith(exchange)]]).sum(axis=1)>minimum).all(),exchange+' coverage')
    tail=df.loc[mask,keys]
    require(np.isfinite(tail.iloc[:,1:].values).all(),'non-finite values')
    return json.loads(tail.to_json(orient='records',double_precision=6))

def merge(old,new):
    dates=[r['day'] for r in new]
    require(dates and dates[-1]<=today,'invalid date')
    require(dates[:len(old)]==[r['day'] for r in old],'calendar regressed or changed')
    for r,q in zip(old[-3:],new[max(0,len(old)-3):len(old)]):
        require(all(abs(r[t]-q[t])<.01 for t in ('sh','sz','bj','amt')),'index history mismatch')
    return old+new[len(old):]

if __name__=='__main__':
    old=json.loads(out.read_text()) if out.exists() else []
    with zipfile.ZipFile(sys.argv[1]) as z:
        rows=merge(old,collect(z))
    print('Latest close',rows[-1],'appended',len(rows)-len(old))
    if len(rows)>len(old):
        tmp=out.with_suffix('.tmp')
        tmp.write_text('[\n'+',\n'.join(json.dumps(r,separators=(',',':')) for r in rows)+'\n]\n')
        os.replace(tmp,out)
