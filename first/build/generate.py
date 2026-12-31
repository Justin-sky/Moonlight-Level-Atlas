"""从 UnityVisual 表结构、地图与演示日志重建首章分析。只读游戏目录。"""
import os, json, csv, io, re, struct, math
from pathlib import Path
from collections import Counter
from types import SimpleNamespace as NS

build=Path(__file__).resolve().parent
dest=build.parent
os.chdir(dest.parents[1]/'UnityVisual')
index={r[0]:r for r in csv.reader(Path('Documentation/TableIndex.tsv').read_text(encoding='utf-8-sig').splitlines(),delimiter='\t')}
def table(name):
    info=index[name]
    cs=Path(info[3]).read_text('utf-8-sig').split('bool readImpl()')[-1].split('return true;')[0]
    fields=re.findall(r'^\s*(?:this\.)?_?(\w+)\s*=\s*(?:this\.)?read(\w+)\(\);',cs,re.M)
    raw=Path(info[2]).read_bytes()
    f=io.BytesIO(raw)
    def number(n=4):
        return int.from_bytes(f.read(n),'big',signed=True)
    def read(typ):
        typ=typ.lower()
        if typ.startswith('array'):return tuple(read(typ[5:]) for i in range(number(2)))
        if typ in ('string','localstring','commonstring'):return f.read(number(2)-2).decode()
        if typ=='int':return number()
        if typ=='float':return struct.unpack('>f',f.read(4))[0]
        if typ=='long':return number(8)
        if typ=='fp':return number(8)/65536
        raise ValueError(typ)
    rows={}
    N=number()
    for i in range(N):
        off=f.tell();size=number()
        row=NS(**{k:read(t) for k,t in fields})
        assert off+size==f.tell(),(name,i,off,size,f.tell(),row)
        rows[row.id if hasattr(row,'id') else row.ID]=row
    assert f.tell()==len(raw) and N==len(rows)==int(info[1])
    return rows

C=table('Chapter_MainChapter')
M=table('Mission_SurvivalMission')
first=[M[C[1].missionIdPrev*1000+i] for i in range(1,51)]
def kind(w):return w.missinType
replays={int(r['Chapter']):r for r in csv.DictReader(open('Assets/Data/Replays/ReplayResults.txt',encoding='utf-8-sig'),delimiter='\t')}
L=table('Language_languagetable')
def CN(key): return (L[key].chinesesimplified or L[key].CN_m) if key in L else str(key)
f=io.BytesIO(Path('Assets/Data/Maps/Waves/SeriesS/S_1_1.bytes').read_bytes())
def I():return int.from_bytes(f.read(4),'little',signed=True)
def Q():return int.from_bytes(f.read(8),'little',signed=True)/65536
def pos():return (Q(),Q(),Q())
def rect():return tuple(I() for r in range(8))
width,height,sky=I(),I(),f.read(1)
origin,area,sky0,skyArea=pos(),rect(),pos(),rect()
rects=[[rect() for r in range(I())] for t in range(4)]
tile_ids=list(f.read(width*height))
tiles=Counter(tile_ids)
doors=[(pos(),I()) for j in range(I())]
maps={}
for j in range(I()):
    k=f.read(int.from_bytes(f.read(1),'little')).decode()
    maps[k]=[(I(),pos(),Q(),Q(),[I() for a in range(I())]) for u in range(I())]
items=[(pos(),I(),Q())for _ in range(I())]
decos=[(I(),pos(),I(),I())for _ in range(I())]
assert not f.read()
E=table('Character_entity')

def pool(w):return w.firstMissionPool or w.missionPool
R=list(csv.DictReader(open('../UnityPort/Reports/chapter1.tsv',encoding='utf-8-sig'),delimiter='\t'))
def sub(k):
    row=E[k]
    if row.deathClassId!=4:return []
    aux=json.loads(row.deathParams)
    sk=aux['EntityId']
    return [sk]*aux['Count']+sub(sk)*aux['Count']
def units(r):return [m[0] for m in maps.get(r['Layout'],[])]
def allunits(r):return sum(([k]+sub(k) for k in units(r)),[])
names={200001:'坏蛋',200002:'大史莱姆',200003:'小史莱姆',200004:'沙虫',200009:'美杜莎',200011:'独眼法师',200018:'紫藤球',200024:'骷髅弓箭手',200027:'南瓜幽灵',200035:'瓢虫',200036:'瓢虫',200037:'骷髅弓箭手',210004:'粉色史莱姆',210005:'美杜莎',210006:'坏蛋王',210013:'南瓜幽灵',210023:'紫藤球首领'}

names.update({200039:"中型粉色史莱姆",200040:"小粉色史莱姆",210007:"坏蛋王·第二形态"})
exp=table('Exp_exp')
rewards=table('Chapter_MissionReward')
goods={1:'金币',2:'钻石',4:'体力',5000:'随机装备卷轴',111:'白银宝箱钥匙',110110:'秘语者长弓'}
reward={r.wave:'、'.join('%s × %s'%(goods[idx],count) for idx,count in r.reward) for r in rewards.values() if r.missionId==1}
trace=list(csv.DictReader(open('../UnityPort/Reports/route.tsv',encoding='utf-8-sig'),delimiter='\t'))
assert trace==list(csv.DictReader(open('../UnityPort/Reports/second.tsv',encoding='utf-8-sig'),delimiter='\t'))
start={int(r['Wave']):r for r in trace if r['State']!='Cleared'}
start[51]=trace[-1]
notes=[row.split('\t') for row in (build/'notes.tsv').read_text(encoding='utf-8').splitlines()]
assert len(notes)==len(first)==len(R)==50 and C[1].dataPath=='S_1_1'
assert (width,height)==(13,33) and doors==[((0,0,0),3)]
assert rects[0]==[area] and area[:4]==(0,0,13,33) and not items and not decos
# MissionData.FixPos maps water, stone and static collider rectangles to blocked cells.
# Check ground and air boundaries independently against the exported physics asset.
asset=Path('Assets/Data/Maps/Layouts/SeriesS/S_1_1/MapDataS_1_1.asset').read_text('utf-8-sig')
edges=[]
for body in asset.split('    - Rotation:')[1:]:
    if 'Name: Bounding' not in body:continue
    x,z=map(int,re.search(r'Position:\s+X:\s+RawValue: (-?\d+)\s+Y:\s+RawValue: (-?\d+)',body).groups())
    extent=int(re.search(r'EdgeExtent:\s+RawValue: (\d+)',body).group(1))
    assert 'IsTrigger: 0' in body and 'ShapeType: 8' in body
    x,z,extent=x/65536,z/65536,extent/65536
    dx,dz=(0,extent) if x else (extent,0)
    edges.append([x-dx,z-dz,x+dx,z+dz])
assert sorted(edges)==sorted([[-6.5,-16.5,-6.5,16.5],[6.5,-16.5,6.5,16.5],[-6.5,-16.5,6.5,-16.5],[-6.5,16.5,6.5,16.5]])
assert origin==(-6.5,0,16.5) and len(tile_ids)==429
blocked={i for i,v in enumerate(tile_ids) if not v}
obstacles=[]
for kind_name,areas in zip(['水域','石块','静态障碍'],rects[1:]):
    for col,row,cols,rows,*_ in areas:
        obstacles.append([kind_name,col,row,cols,rows])
        blocked.update(y*width+x for y in range(row,row+rows) for x in range(col,col+cols))
terrain=dict(width=width,height=height,origin=[origin[0],origin[2]],tiles=tile_ids,edges=edges,obstacles=obstacles,blocked=sorted(blocked))
xp=0
level=1
out=[]
records=[]
spawns=[]
labels=['','小怪','首领','天使','宝箱']
for j,(r,w) in enumerate(zip(R,first)):
    n=j+1
    t=kind(w)
    key=r['Layout']
    assert w.id==int(r['Mission']) and t==int(r['Type']) and w.hpUpgrade==int(r['Health']) and w.attackUp==int(r['Attack'])
    assert (not key and not pool(w)) or (key in pool(w) and list(map(int,r['IDs'].split(',')))==units(r))
    a=start.get(n) or start[n+1]
    b=start.get(n+1) or start[n+2]
    fr,end=int(a['Frame']),int(b['Frame'])
    assert 0<=fr<=end and (fr==end)==(t in (3,4))
    hs=(100+w.hpUpgrade)/100
    atk=(100+w.attackUp)/100
    mobs=allunits(r)
    hp=round(sum(E[k].HP for k in mobs)*hs)
    assert len(mobs)==int(b['Kills'])-int(a['Kills'])
    assert hp==int(b['Damage'])-int(a['Damage'])
    gain=sum(int(E[k].exp*E[k].expDropRate) for k in mobs)
    xp+=gain
    upgraded=xp>=exp[level].waveExp
    if upgraded:level+=1
    title,desc=notes[j]
    actors=maps.get(key,[])
    for num,(k,(x,y,z),ang,d,extras) in enumerate(actors):
        spawns.append([n,w.id,key,num+1,k,names[k],round(x,3),round(z,3),round(d,3),round(d+1,3),round(E[k].HP*hs),len(sub(k))])
    assert len(actors)==int(r['Units'])
    out.append(dict(n=n,id=w.id,t=t,title=title,desc=desc,key=key,first=w.firstMissionPool,normal=w.missionPool,
        f=fr,end=end,skip=n not in start,hs=hs,atk=atk,hp=hp,count=len(mobs),gain=gain,xp=xp,lv=level,up=upgraded,
        hero=[int(a['HP']),int(a['Max']),round(float(a['Attack']),2)],reward=reward.get(n,'')))
    summary='、'.join(f'{names[k]} × {count}' for k,count in Counter(units(r)).items())
    records.append([n,w.id,labels[t],title,key or '—',summary,len(actors),len(mobs)-len(actors),len(mobs),hp,
        hs if actors else '',atk if actors else '',gain,xp,level,fr,end,round(fr/30,3),round((end-fr)/30,3),
        reward.get(n,''),desc,'演示跳过，沿用后波起点' if n not in start else ''])
assert int(replays[1]['Frame'])==end==11278 and int(replays[1]['Kills'])==sum(d['count'] for d in out)==283
assert sum(d['hp'] for d in out)==int(replays[1]['Damage'])==371820 and len(spawns)==226
keys=set(k for w in first for k in w.missionPool+w.firstMissionPool)
formations={k:[[p,round(x,2),round(z,2),round(d+1,2)] for p,(x,y,z),rot,d,e in maps[k]] for k in sorted(keys)}
unitspec={p:dict(name=names[p],hp=int(E[p].HP),extra=sub(p),xp=int(E[p].exp*E[p].expDropRate)) for p in names}
assert all(p in unitspec for v in formations.values() for p,x,z,t in v)
def export(name,header,records):
    buf=io.StringIO()
    writer=csv.writer(buf)
    writer.writerow(header.split('|'))
    writer.writerows(records)
    data=buf.getvalue()
    (dest/name).write_bytes(data.encode('utf-8-sig'))
    return data
csv1=export('stage-01-waves.csv','波次|任务ID|类型|看点|默认布阵|预设敌人|预设数|追加数|总目标|总生命估算|生命倍率|攻击倍率|基础经验|累计经验|预计等级|演示起帧|结束帧|演示起点秒|演示耗时秒|里程碑奖励|设计解读|演示备注',records)
csv2=export('stage-01-spawns.csv','波次|任务ID|默认布阵|序号|角色ID|角色名|横坐标X|纵坐标Z|开始预警秒|出场秒|初始生命估算|派生目标数',spawns)
sim=json.loads((build/'trace.json').read_bytes())
assert (sim['fps'],sim['seed'],sim['frames'],sim['checks'],sim['kills'],sim['damage'])==(30,1027,end,len(trace),283,371820)
assert sim['motion']==['Idle','Moving','Aim','Attack','Dash','Born']
hero=json.loads((build/'hero.json').read_text('utf-8-sig'))
assert len(hero['xy'])==end+1 and [[round(x*100),round(z*100)] for x,z in hero['xy']]==sim['hero']
hero['note']='玩家坐标也按输入与移速单独推算过，全部 11,279 个采样点与离线战斗模块一致（保留两位小数）。'
actors=sim['tracks']
assert [a['uid'] for a in actors]==list(range(1,284))
rows=[]
for w in out:
    base=w['f']
    initial=formations.get(w['key'],[])
    tracks=[a for a in actors if a['wave']==w['n']]
    shots=[q for q in sim['shots'] if q['wave']==w['n']]
    assert len(tracks)==w['count'] and sum(a['max'] for a in tracks)==w['hp']
    assert Counter(a['id'] for a in tracks)==Counter(allunits(R[w['n']-1]))
    for i,a in enumerate(tracks):
        cid=a['id']
        first,death,state=a['born'],a['died'],a['state']
        assert base<=a['queued']<=a['warn']<first<death<=w['end']
        assert len(state)==death-first+1 and state[-1][3]==0 and all(0<p[3]<=a['max'] for p in state[:-1])
        assert state[0][:2]==[a['x'],a['z']] and a['max']==round(w['hs']*E[cid].HP)
        assert all(-650<=x<=650 and -1650<=z<=1650 and 0<=action<len(sim['motion']) for x,z,action,hp in state)
        if i<len(initial):
            k,x,z,delay=initial[i]
            assert (cid,a['x'],a['z'],first-base)==(k,round(x*100),round(z*100),round(delay*30))
            assert a['queued']==base and first-a['warn']==30
        else:
            assert first-a['warn']==10 and a['queued']>base
        # Distance is the sum of actual steps, including the lethal frame. A return trip counts.
        steps=[math.hypot(x[0]-y[0],x[1]-y[1]) for x,y in zip(state,state[1:])]
        a['move']=next((first+f for f,v in enumerate(steps,1) if v),None)
        a['dist']=round(sum(steps)/100,2)
        a['dash']=next((first+f for f,p in enumerate(state) if p[2]==4),None)
        def stamp(f):return round((f-base)/30,3) if f is not None else ''
        origin='预设' if i<len(initial) else '第二形态' if cid==210007 else '分裂'
        rows.append([w['n'],i+1,a['uid'],cid,names[cid],origin,a['max'],stamp(first),stamp(a['move']),stamp(a['dash']),
                     stamp(death),a['dist'],a['x']/100,a['z']/100,state[-1][0]/100,state[-1][1]/100,
                     first,death,sum(1 for q in shots if q['owner']==a['uid'])])
    for q in shots:
        assert q['owner'] in {a['uid'] for a in tracks}
        assert q['xy'] and len(q['xy'])%2==0 and base<=q['first']<q['first']+len(q['xy'])//2<=w['end']
    w['tracks'],w['shots']=tracks,shots
    w['moved']=sum(a['move'] is not None for a in tracks)
    w['peak'],w['peakFrame']=max(((sum(a['born']<=f<a['died'] for a in tracks),f) for f in sorted(set(a['born'] for a in tracks))),
                                  key=lambda p:p[0],default=(0,base))
assert len(rows)==283 and sum(w['moved'] for w in out)==176
assert out[7]['moved']==9 and max(a['died'] for a in out[7]['tracks'])==1880
assert out[35]['moved']==17 and out[35]['peak']==15
assert sum(len(w['shots']) for w in out)==len(sim['shots'])==478
csv3=export('stage-01-movement.csv','波次|波内编号|全关编号|角色ID|角色名|来源|初始生命|出场秒|首次位移秒|首次冲锋秒|击杀秒|总路程格|出生X|出生Z|击杀X|击杀Z|出场全关帧|击杀全关帧|留存弹道数',rows)
import runpy
variants=runpy.run_path(str(build/'variants.py'))['encode_variants'](build,out,formations,unitspec,sim['hero'])
payload=dict(waves=out,units=unitspec,maps=formations,hero=hero,terrain=terrain,variants=variants,exports=[csv1,csv2,csv3])
js=(build/'app.js').read_text('utf-8').replace('/* MOTION */',(build/'motion.js').read_text('utf-8'))
page=(build/'page.tpl').read_text('utf-8').replace('@@CSS@@',(build/'style.css').read_text('utf-8')).replace('@@JS@@',js)
assert page.count('@@DATA@@')==1
(dest/'index.html').write_text(page.replace('@@DATA@@',json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')),encoding='utf-8')
print('verified 50 waves, 226 entries, 283 tracks (176 moved), 478 enemy shot paths, 371820 HP, 11278 frames,',len(keys),'layouts.')
