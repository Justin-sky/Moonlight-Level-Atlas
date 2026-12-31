"""Compile a file:// catalog. Each actual detail page contains only one compressed stage."""
import sys,base64,csv,json,html,re,gzip
from pathlib import Path
base=Path(__file__).resolve().parent
dest=base.parent
cache=base/'cache'
source=dest/'first'
def readjson(file):return json.loads(file.read_bytes())
def dump(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
inventory=readjson(cache/'inventory.json')
db=readjson(cache/'tables.json')
modes={}
for line in (base/'modes.tsv').read_text('utf8').splitlines():
    m,name,group,tag,logic=line.split('\t')
    modes[m]={'name':name,'group':group,'tag':tag,'logic':logic}
assert len(inventory)==4614 and len(modes)==28 and set(modes)==set(r['mode'] for r in inventory)
def relative(l):
    name=l['slug'].split('-',1)[1]
    assert re.fullmatch('[a-zA-Z0-9_-]+',name)
    return f"levels/{l['mode']}/{name}.html"
def write(path,text):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_name(path.name+'.tmp')
    tmp.write_text(text,encoding='utf8',newline='\n')
    tmp.replace(path)
def detail(l,title,meta,pack):
    path=dest/relative(l)
    start='<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#102e38">'
    start+='<title>'+html.escape(title)+' · 关卡图鉴</title><link rel="stylesheet" href="../../assets/base.css"><link rel="stylesheet" href="../../assets/viewer.css"></head>'
    start+='<body><div id="boot">正在读取关卡数据…</div><noscript>请使用支持 JavaScript 的现代浏览器打开此离线页面。</noscript>'
    start+='<script id="spec" type="application/json">'+dump(dict(slug=l['slug'],**meta))+'</script>\n'
    start+='<script type="application/octet-stream" id="pack">'
    end='</script>\n'+''.join('<script src="../../assets/'+s+'.js"></script>' for s in ('catalog-data','units','common','codec','core','map','viewer'))+'</body></html>\n'
    size=len(start.encode())+len(end.encode())+4*((pack.stat().st_size+2)//3)
    if 'rebuild' not in sys.argv and path.exists() and path.stat().st_size==size and path.stat().st_mtime>max(pack.stat().st_mtime,(cache/'tables.json').stat().st_mtime,Path(__file__).stat().st_mtime):
        return False
    body=base64.b64encode(pack.read_bytes()).decode()
    write(path,start+body+end)
    return True
def library():
    units=dict(units=db['units'],skills=db['skills'])
    units['first']=[v.split('\t')for v in (source/'build/notes.tsv').read_text('utf8').splitlines()]
    units['labs']={}
    for f in (cache/'lab-index').glob('*.json'):
        if (dest/'formations'/(f.stem+'.html')).is_file():units['labs'][f.stem]=readjson(f)['groups']
    write(dest/'assets/units.js','"use strict";window.Library='+dump(units)+';\n')
    print('Comparison pages',len(units['labs']))
def make():
    assert (source/'index.html').is_file(), 'Generate the first chapter first'
    for k,mode in modes.items(): mode['total']=sum(l['mode']==k for l in inventory)
    library()
    items=[];missing=[];created=0
    files={f.stem:f for f in (cache/'entries').glob('*.json')}
    rows=[['玩法','编号','关卡','主地图','地形列表','波次数','已到达编号数','用时秒','结果','击杀','伤害','敌方轨迹数','有位移轨迹数','同时在场峰值','石块水域与阻挡区域合计','页内地址']]
    for l in inventory:
        key=l['slug'];m=l['mode']
        meta=db['details'][key]
        if key not in files:
            missing.append(key);continue
        i=readjson(files[key])
        pack=cache/'packs'/(key+'.json.gz')
        assert i['slug']==key and l['waves']==i['waves'] and l['expected']=='/'.join(str(i[k])for k in ['outcome','frames','kills','damage']),key
        name=meta['name']
        label=(modes[m]['name']+' · 第 '+str(l['id'])+' 关 · ' if m in ('hard','normal') else modes[m]['name']+' · ' if not name.startswith(modes[m]['name']) else '')+name
        if m in ('normal','hard'):
            meta['extra']['rewards']={k:[s.replace('物品 110110','秘语者长弓') for s in v] for k,v in meta['extra']['rewards'].items()}
        if m=='peak':meta['extra']['rounds']=1
        draw=m=='pvp' and bool((json.loads(gzip.decompress(pack.read_bytes())).get('match')or{}).get('draw'))
        compact=cache/'web'/(key+'.gz')
        if compact.exists() and compact.stat().st_mtime>=pack.stat().st_mtime:pack=compact
        elif 'partial' not in sys.argv:raise ValueError('Run compact.cjs first for '+key)
        created+=detail(l,label,meta,pack)
        ok=i['outcome']=='Cleared'
        items.append(dict(s=key,m=m,id=l['id'],title=name,geo=l['layout'],kind=i['chapterType'],room=l['room'],w=l['waves'],seen=i['seen'],f=i['frames'],k=i['kills'],h=i['damage'],ok=ok,p=i['peak'],u=i['foes'],v=i['moved'],b=i['blocked'],maps=i['geometry'],ids=i['monsters'],a=i['alternate']))
        if draw:items[-1]['draw']=True
        if i['bossOnly']:items[-1]['solo']=True
        if i['opponent']:items[-1]['duel']=True
        rows.append([modes[m]['name'],l['id'],name,l['layout'],'、'.join(i['geometry']),i['waves'],i['seen'],round(i['frames']/30,3),'通过' if ok else '平局' if draw else '战败',i['kills'],i['damage'],i['foes'],i['moved'],i['peak'],i['blocked'],relative(l)])
    if missing and 'partial' not in sys.argv:raise RuntimeError(f'{len(missing)} missing, beginning {missing[:4]}')
    if not missing:
        assert sum(l['w']for l in items)==136379
        assert sum(l['f']for l in items)==49970148
        assert sum(l['k']for l in items)==1456131
        assert sum(not l['ok']for l in items)==621
    stats=dict(pages=len(items),expected=len(inventory),waves=sum(x['w']for x in items),frames=sum(x['f']for x in items),kills=sum(x['k']for x in items))
    write(dest/'assets/catalog-data.js','"use strict";window.Atlas='+dump(dict(modes=modes,items=items,stats=stats))+';\n')
    with (dest/'关卡目录.csv').open('w',encoding='utf-8-sig',newline='')as f:csv.writer(f).writerows(rows)
    with (dest/'玩法统计.csv').open('w',encoding='utf-8-sig',newline='') as f:
        doc=csv.writer(f)
        doc.writerow(['分组','玩法','入口数','配置段数','帧数','通过','战败','平局','击杀数','敌方轨迹','有位移','含内部阻挡的入口','在场峰值','设计观察'])
        for key,v in modes.items():
            entries=[e for e in items if e['m']==key]
            def accum(k):return sum(e[k]for e in entries)
            draws=sum(bool(e.get('draw'))for e in entries)
            doc.writerow([v['group'],v['name'],len(entries),accum('w'),accum('f'),accum('ok'),len(entries)-accum('ok')-draws,draws,accum('k'),accum('u'),accum('v'),sum(e['b']>0 for e in entries),max((e['p'] for e in entries),default=0),v['tag']])
    print(stats,'updated',created,'pending',len(missing))
if __name__=='__main__':
    if 'library' in sys.argv:library()
    else:make()
