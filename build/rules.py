"""Read stage tuning and the exact formation / timer rows used by LocalChapter."""
import collections,json,runpy
from pathlib import Path
base=Path(__file__).resolve().parent
src=runpy.run_path(str(base/'tables.py'))
chapters,table,meta,inventory=[src[k]for k in ['chapters','table','meta','inventory']]
refs=json.loads((base/'cache/definitions.json').read_bytes())
out=base.parent/'assets/rules'
out.mkdir(parents=True,exist_ok=True)
labels={
    'SuggestPower':'推荐战力','suggestScore':'推荐评分','maxPower':'战力上限参数',
    'seedHp':'魔植初始生命','bosstime':'首领出场时间（秒）',
    'waveGold':'波次金币参数','waveExp':'波次经验参数','bloodDropMinPower':'回血掉落战力参数',
    'hpUpgrade':'关卡生命增幅参数','attackUp':'关卡攻击增幅参数',
    'goldsWaves':'逐段金币','Golds':'金币区间 1','Golds2':'金币区间 2',
    'Diamond':'钻石参数 1','Diamond2':'钻石参数 2',
    'HerohpUpgrade':'角色生命分档','HeroattackUp':'角色攻击分档','NowScoreRate':'评分分档',
    'waveEnchantment':'波次附魔参数','TimeBox':'宝箱时间（秒）','TimeHeart':'恢复时间（秒）',
    'endTime':'结束时间配置','BossMaxHp':'首领生命上限','soloHpRate':'单人生命系数',
    'TeamHpParam':'组队生命参数','skillSelectDuration':'技能选择时长参数',
    'mapStyle':'场景样式','time':'单局时间参数','skillSelectCount':'技能备选数量',
    'sumBossTime':'首领时间参数','chapterLevel':'副本等级','exLevel':'初始等级参数',
    'reliveType':'复活规则编号','BossAttack':'首领攻击参数','seedHurtTime':'魔植受击间隔（秒）'}
style=['','矩形区域','圆形区域','随机位置','固定位置','边缘','网格','成组冲入','半侧边缘','环形分组','成组直行','支援单位']
refresh={}
for k,t in table('Mission_RefreshType').items():
    refresh[k]=[style[t.refreshType],round(t.refreshTime,3),t.refreshParam or '']
timed={}
for k,t in table('Mission_XMission').items():
    groups=[]
    for suffix in ('','2','3','4','5'):
        ids,track,rule,count=(getattr(t,name+suffix)for name in ('EntityId','TrackId','RefreshType','RefreshCount'))
        if not ids or not count or not rule:continue
        assert rule in refresh,(k,rule)
        groups.append([rule,track,count,ids])
    timed[k]=groups
fixed={'tower':'TowerMission','kungfu':'KungFuMission','ultimate':'KungFuUltimateMission','raid':'GuildRaid'}
def dump(v):
    return json.dumps(v,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
modes=collections.defaultdict(list)
for i in inventory:modes[i['mode']].append(i)
for name,items in modes.items():
    a={}
    trows={}
    rules={}
    pool={}
    used={}
    formats=table('Mission_'+fixed[name]) if name in fixed else {}
    for item in items:
        key=item['slug']
        row=chapters[name][item['id']]
        ref=refs[key]
        values={}
        for field,label in labels.items():
            if not hasattr(row,field):continue
            v=getattr(row,field)
            if v is None or v==() or isinstance(v,str) or (not v and field not in ('hpUpgrade','attackUp')):continue
            if type(v)==tuple:
                if len(v)>25 or any(type(x)not in (int,float)for x in v):continue
                v=[round(x,3) if isinstance(x,float) else x for x in v]
            if isinstance(v,float):v=round(v,3)
            values[field]=v;used[field]=label
        a[key]={'entry':meta[key]['code'],'first':ref['rows'][0],'values':values}
        for ident in ref['rows']:
            if ref['kind']==2:
                if ident not in timed:raise ValueError([key,ident])
                trows[ident]=timed[ident]
                for rule,*other in timed[ident]:rules[rule]=refresh[rule]
            elif formats and not ref['solo']:
                w=formats[ident]
                pool[ident]=[w.PosPool,w.MonsterPool,getattr(w,'BossPool',()),w.GroupId,round(w.refreshTime,3),round(w.refreshTimeDelta,3)]
    model={'profiles':a,'labels':used,'timed':trows,'refresh':rules,'fixed':pool}
    s='"use strict";window.Tuning='+dump(model)+';\n'
    (out/(name+'.js')).write_text(s,encoding='utf8',newline='\n')
    print(name,len(a),len(trows),len(pool),len(s))
