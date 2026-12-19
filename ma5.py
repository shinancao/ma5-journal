"""Python 3.9+ · 交易日北京时间 15:30 后运行 python3 ma5.py，将生成的 JSON 导入五日线手记。仅访问新浪财经和腾讯行情。"""
import os, re, json, time, urllib.request, concurrent.futures, datetime
def get(url,raw=False):
    for i in range(3):
        try:
            req=urllib.request.Request(url,headers={"Referer":"https://finance.sina.com.cn/"})
            with urllib.request.urlopen(req,timeout=14) as res:
                return res.read().decode("utf-8",errors="replace") if raw else json.load(res)
        except Exception:
            time.sleep(1+i)
    raise RuntimeError("读取失败 "+url)
def bars(s):
    try:
        time.sleep(.3)
        r=get("https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param="+s+",day,,,270,qfq")["data"][s]
        return [s,r["qt"][s][1],[x[:6] for x in (r.get("qfqday") or r["day"])]]
    except Exception:
        try:
            return backup(s)
        except Exception:
            print("日线缺失",s)
def backup(s):
    a=get("https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData?symbol="+s+"&scale=240&ma=no&datalen=270")
    low=s!="sh000001" and len(a)>=6 and 5*float(a[-1]["volume"])<=sum(float(x["volume"]) for x in a[-6:-1])
    factors=[]
    if s!="sh000001" and not low and len(a)>=120:
        raw=get("https://finance.sina.com.cn/realstock/company/"+s+"/qfq.js",True)
        factors=json.loads(raw[raw.index("{"):raw.rindex("}")+1])["data"]
        if not factors:raise ValueError("复权因子为空")
    rows=[]
    for x in a:
        factor=next(float(z["f"]) for z in factors if z["d"]<=x["day"]) if factors else 1
        rows.append([x["day"],*[round(float(x[k])/factor,3) for k in ["open","close","high","low"]],float(x["volume"])/100])
    if not rows:raise ValueError("无日线")
    return [s,"上证指数" if s=="sh000001" else "",rows,"volume" if low else "sina"]
def page(p):
    return get("https://vip.stock.finance.sina.com.cn/quotes_service/api/json_v2.php/Market_Center.getHQNodeData?page="+str(p)+"&num=100&sort=symbol&asc=1&node=hs_a&symbol=&_s_r_a=page") or []
def follow_bar(s):
    try:
        r=get("https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param="+s+",day,,,120,qfq")["data"][s]
        return [x[:6] for x in (r.get("qfqday") or r["day"])][-42:]
    except Exception:
        return []
def snapshot(s):
    try:
        a=get("https://quotes.sina.cn/cn/api/json_v2.php/CN_MarketDataService.getKLineData?symbol="+s+"&scale=5&ma=no&datalen=60")
        a=[x for x in a if x["day"][:10]==day and "09:35"<=x["day"][11:16]<="14:50"]
        if len(set(x["day"] for x in a))==46 and a[-1]["day"][11:16]=="14:50":
            return dict(day=day,price=float(a[-1]["close"]),low=min(float(x["low"]) for x in a))
    except Exception:
        pass
if __name__=="__main__":
    now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
    if now.weekday()<5 and (now.hour,now.minute)<(15,30):
        raise SystemExit("请在北京时间 15:30 后运行")
    index=bars("sh000001")
    day=index[2][-1][0]
    if day < "2026-12-18" or day>now.date().isoformat():raise SystemExit("交易日异常")
    print(day,flush=True)
    rows=[]
    for i in range(1,81):
        a=page(i)
        for x in a:
            if re.fullmatch("(sh60[0135]|sz00[0123])[0-9]{3}",x["symbol"]):
                rows.append([x["symbol"],x["name"],float(x["trade"]),float(x["open"]),float(x["volume"]),x["ticktime"]])
        if len(a)<100:break
        time.sleep(.2)
    codes=[s for s,n,c,o,v,t in rows if 4<=c<=50 and c>o>0 and v and not re.search("ST|退|^N|^C",n,re.I)]
    print(day,"主板",len(rows),"待核验",len(codes))
    data=[]
    with concurrent.futures.ThreadPoolExecutor(5) as ex:
        for k,b in enumerate(ex.map(bars,codes)):
            if b:data.append(b)
            if k%50==0:print(k,"/",len(codes))
    follow,minutes={},{}
    if os.path.exists("history.json"):
        history=json.load(open("history.json",encoding="utf8"))
        sessions=[x[0] for x in index[2]]
        track=set()
        fresh=set()
        for d,rec in history.items():
            if d not in sessions[-31:-1]:continue
            for sig in rec.get("signals",[])+rec.get("extra",[]):
                if len(sig["path"])<5 or not all(sig["path"]):track.add(sig["s"])
                if d==sessions[-2]:fresh.add(sig["s"])
        for b in data:
            if b[0] in track and len(b)==3:follow[b[0]]=b[2][-42:]
        missing=sorted(track-set(follow))
        with concurrent.futures.ThreadPoolExecutor(5) as ex:
            follow.update(zip(missing,ex.map(follow_bar,missing)))
            minutes=dict(zip(sorted(fresh),ex.map(snapshot,sorted(fresh))))
    filename="ma5-"+day+".json"
    with open(filename,"w",encoding="utf-8") as f:
        json.dump(dict(schema=2,follow=follow,minutes=minutes,index=index,rows=rows,bars=data),f,ensure_ascii=False)
    print("请导入",filename)
