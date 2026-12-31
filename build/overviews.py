"""Generate an overview for each gameplay category and a directory of play styles."""
import csv,json,html
from pathlib import Path
root=Path(__file__).resolve().parent.parent
assets=root/'assets'
out=root/'modes'
def js(name):
    return json.loads((assets/name).read_text('utf-8').split('=',1)[1].strip().rstrip(';'))
catalog=js('catalog-data.js')
modes=catalog['modes']
items=catalog['items']
def page(m):
    name=modes[m]['name'] if m else '全部玩法'
    title=html.escape(name)
    scripts=['catalog-data','units','common']+(['facts/'+m,'rules/'+m]if m else [])+['overview']
    return f'''<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#102e38">
<title>{title} · 玩法分析 · 关卡图鉴</title>
<link rel="stylesheet" href="../assets/base.css"><link rel="stylesheet" href="../assets/overview.css">
</head>
<body data-mode="{m}">
<header class="mast" id="top"><div class="wrap">
<a class="brand" href="../index.html"><span id="brandIcon"></span>关卡图鉴</a>
<nav><a href="index.html">全部玩法</a><a href="../index.html#browse">关卡检索</a><a href="../first/index.html">第一关精读</a></nav>
<div class="right"><a class="btn" href="../玩法统计.csv" download>玩法统计 CSV ↓</a></div>
</div></header>
<main class="wrap" id="main">
<div id="boot">正在整理{title}的关卡记录…</div>
<noscript>请启用 JavaScript 查看本地记录。</noscript>
</main>
{''.join('<script src="../assets/'+key+'.js"></script>' for key in scripts)}
</body></html>
'''
def make():
    assert len(modes)==28 and len(items)==4614
    out.mkdir(exist_ok=True)
    for m in [*modes,'']:
        if m:
            data=js('facts/'+m+'.js')
            actual=[i for i in items if i['m']==m]
            assert set(data['facts'])==set(i['s']for i in actual)
            assert sum(data['cells'])==sum(data['counts'].values())==sum(i['u']for i in actual)
        (out/((m or 'index')+'.html')).write_text(page(m),encoding='utf-8',newline='\n')
    print(len(modes),'categories',len(items),'records')
if __name__=='__main__':make()
