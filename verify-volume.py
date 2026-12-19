from playwright.sync_api import sync_playwright
import json
data=json.load(open('history.json'))
d=data['2026-12-18']
d['signals']=[];d['counts']=[0,0,0];d['leaders']=[None]*3
d['extra']=[dict(s='sz000001',name='测试公司',tier=3,c=10,gap=1,ratio=1.25,path=[dict(ret=n,broken=i==2) for i,n in enumerate([1,3,-2,5,7])])]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 t=b.new_page(is_mobile=True,has_touch=True,viewport={'width':390,'height':844})
 t.set_default_timeout(8000)
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.route('https://raw.githubusercontent.com/**',lambda r:r.fulfill(json=data,headers={'Access-Control-Allow-Origin':'*'}))
 t.goto('http://127.0.0.1:8091/?v=21#volume');t.wait_for_load_state('networkidle')
 def click(s):t.get_by_text(s,exact=True).first.tap()
 assert '80.13%' in t.locator('.score').inner_text()
 for w in [320,375,390,430,768,1280]:
  t.set_viewport_size(dict(width=w,height=810))
  for name in ['近三年','每日第一','分段对照','全部信号','2026','新增跟踪','每日第一']:
   click(name)
   assert t.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,name)
  assert '7.00%' in t.locator('.score').inner_text()
  print(w,'ok')
 click('信号跟踪')
 assert not errors,errors
