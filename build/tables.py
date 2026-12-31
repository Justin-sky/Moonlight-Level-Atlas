"""Extract short names and design parameters from the local typed tables. No Unity editor required."""
import os,json
from pathlib import Path
base=Path(__file__).resolve().parent
project=base.parents[1]/'UnityVisual'
os.chdir(project)
from pathlib import Path
import struct, csv, re, io, collections, statistics as st
from collections import Counter,defaultdict
from types import SimpleNamespace as NS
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
H=table('Chapter_MainChapterHard')

L=table("Language_languagetable")
E=table('Character_entity')
models=table("Model_model")
items=table('Item_Item')
skills=table('Skill_Main')
def cn(key):
    entry=L.get(key)
    return re.sub('<[^>]*>','',str((entry.chinesesimplified or entry.CN_m) if entry else '')).replace('\n',' ').strip()
def clean(s):return bool(s and not s.isnumeric() and s.lower() not in ('null','none','n/a','undefined'))
def decode(txt):
    return dict(line.split(' ',1) for line in txt.strip().splitlines())
byid={200001:'坏蛋',200002:'大史莱姆',200003:'小史莱姆',200004:'沙虫',200009:'美杜莎',200011:'独眼法师',200018:'紫藤球',200024:'骷髅弓箭手',200027:'南瓜幽灵',200035:'瓢虫',200036:'瓢虫',200037:'骷髅弓箭手',210004:'粉色史莱姆',210005:'美杜莎',210006:'坏蛋王',210013:'南瓜幽灵',210023:'紫藤球首领',200039:"中型粉色史莱姆",200040:"小粉色史莱姆",210007:"坏蛋王·第二形态"}
byname=decode("""
Angel 天使
Badegg 坏蛋
BatMage 蝙蝠法师
BeeHive 蜂巢
BeeSmall 小蜜蜂
Bee 蜜蜂
BianFu 蝙蝠
Boar 野猪
Bomb 炸弹
BossBadegg2 坏蛋王·第二形态
BossBingMo 冰魔首领
BossCiWei 刺猬首领
BossDragon 巨龙首领
BossDuYanFaShi2 独眼法师首领
BossGoblinDemon 恶魔哥布林首领
BossGoblinGold 黄金哥布林首领
BossGoblin 哥布林首领
BossHailuo 海螺首领
BossPaiBall 排球首领
BossSlimePink 粉色史莱姆
BossSlimeRed 红色史莱姆
BossVineBall 紫藤球首领
Boss_Boar 野猪首领
Boss_GhostSummoner 幽灵召唤师首领
Boss_SnowMan 雪人首领
Bunny 兔子
Chong 虫怪
EMoCalling 恶魔召唤物
EmptyEntity 空白实体
GhostFireCenter 鬼火核心
GhostFire 鬼火
GhostSummoner 幽灵召唤师
Glowworm 萤火虫
GoblinRed 红色哥布林
Grim 死神
HaiGuZhanShi 骸骨战士
Hailuo2 海螺
HuanYingDaoZei 幻影盗贼
JJJ_SkillBox 技能箱
KongJuZhiYan 恐惧之眼
KuLouYuanCheng 骷髅弓箭手
MeiDuSha 美杜莎
MiFeng 蜜蜂
MobBat 蝙蝠
MobGhost 幽灵
Mole 鼹鼠
MoveFlower 移动花怪
MuRenZhuang 木人桩
MuTong_Gift_Big 大礼物桶
MuTong_Gift_Small 小礼物桶
NanGuaYouLIng 南瓜幽灵
NanGuaZhaDan 南瓜炸弹
NianBeast 年兽
Niao 飞鸟
Owl 猫头鹰
PenHuoLong 喷火龙
PiaoChong 瓢虫
Pollen 花粉
ScorpoinBig 巨蝎
ShengDanXueRenSheShou 雪人射手
ShengDanXueRen 圣诞雪人
ShiLaiMu 史莱姆
ShiRenHua 食人花
ShouMuZhe 守墓者
SiXing 死刑者
SlimeBig 大史莱姆
SlimePinkSmall 小粉色史莱姆
SlimeSmall 小史莱姆
SnakeNew 蛇怪
SnowMan 雪人
UndergroundWorm 沙虫
VineBall 紫藤球
Witch 女巫
Wolf 狼
XiPanGuai 吸盘怪
MoZhi 魔植
ZhiWuShouWei 植物守卫
ZhiWuZhaDan 植物炸弹
""")
knownModel=defaultdict(Counter)
for k,v in E.items():
    s=cn(v.nameLanguageId)
    if clean(s) and v.ModelID:knownModel[v.ModelID][s]+=1
def entry(k,e):
    model=Path(getattr(models.get(e.ModelID),'path','')).stem
    title=cn(e.nameLanguageId)
    official=clean(title)
    if k in byid:title=byid[k]
    elif not official:
        if e.ModelID in knownModel and len(knownModel[e.ModelID])==1:title=knownModel[e.ModelID].most_common()[0][0]
        else:title=next((s for n,s in byname.items() if model.lower().startswith(n.lower())),('参战角色' if e.Type==1 else '单位')+' '+str(k))
    extra=[]
    if e.deathClassId==4:
        try:
            record=json.loads(e.deathParams)
            extra=[record['EntityId'],record['Count']]
        except (ValueError,KeyError):pass
    return dict(n=title,m=model,s=int(official and title==cn(e.nameLanguageId)),ai=e.AIId or '',speed=round(e.MoveSpeed,2),reach=round(e.AttackDistance,2),kind=e.Type,hp=round(e.HP,2),fly=e.moveType,extra=extra)
units={k:entry(k,v)for k,v in E.items()}
for i,s in [(-1,'小幽灵'),(-2,'左路目标'),(-3,'中路目标'),(-4,'右路目标')]:units[i]={'n':s,'s':0}
skillnames={k:cn(e.LanguageNameId) for k,e in skills.items() if clean(cn(e.LanguageNameId))}
goods={k:cn(v.nameID) or v.note for k,v in items.items()}
stars=table('Chapter_Star')
rewardByMode={}
for key,source in [('normal','Chapter_MissionReward'),('hard','Chapter_HardMissionReward')]:
    values=defaultdict(dict)
    for v in table(source).values():
        values[v.missionId][v.wave]=['%s × %s'%(goods.get(code,'物品 '+str(code)),n)for code,n in v.reward]
    rewardByMode[key]=values
towerRewards=defaultdict(list)
for v in table('Chapter_TowerReward').values():
    towerRewards[v.missionId]+=['%s × %s'%(goods.get(code,'物品 '+str(code)),n)for code,n in v.missionReward]
def getTarget(ch):
    values=[]
    for key in ch.starCondition:
        st=stars[key]
        suffix=' 秒' if st.condition==1 else ''
        values.append(cn(st.langId).replace('{0}',str(st.paramData)+suffix))
    return values
chapters={
 'normal':C,'hard':H,'activity':'Activity','tower':'Tower','jungle':'Jungle','gold':'GoldDungeon','arena':'Arena','peak':'PeakArena','boss':'WorldBoss','warzone':'WorldBoss','guildboss':'WorldBoss','serverboss':'WorldBoss',
 'tradeguild':'Arena','tradeuser':'Arena','guard':'Pet','abyss':'Abyss','ultimate':'KungFuUltimate','kungfu':'KungFu','pvp':'PVP','raid':'GuildRaid',
 'expedition':'GuildFight','heroarena':'HeroArena','dark':'DarkInvasion','arcade':'DarkInvasion','team':'TeamCopy','endless':'Endless','divine':'DivineCasting','rift':'CalamityRift_CalamityRiftBoss'
}
for k,v in list(chapters.items()):
    if isinstance(v,str):chapters[k]=table(v if '_'in v else 'Chapter_'+v)
def normal_name(m):return units.get(m,{}).get('n','角色 '+str(m))
inventory=json.loads((base/'cache/inventory.json').read_bytes())
meta={}
for l in inventory:
    key=l['mode'];id=l['id']
    row=chapters[key][id]
    title=l['title'];summary='';extras={}
    code=getattr(row,'missionIdPrev',0)
    if key in ('normal','hard'):
        extras['stars']=getTarget(row)
        extras['rewards']=rewardByMode[key][id]
    elif key=='tower':
        title='封印之塔 · '+str(id-11000)+' 层'
        extras['prize']=towerRewards[id]
        if row.maxPower:extras['power']=row.maxPower
    elif key=='jungle':title='丛林 · 第 '+str(row.level)+' 关'
    elif key=='gold':title='金币洞窟 · '+str(id)
    elif key=='guard':title='守卫魔植 · '+str(id)
    elif key in ('boss','guildboss','serverboss','warzone'):
        title=normal_name(row.BossId)+' · '+str(id)
        extras['boss']=row.BossId
    elif key=='rift':
        title='灾厄裂隙 · '+str(id)
        extras['pool']=[normal_name(k) for k in row.BossNodePool]
    elif key in ('kungfu','ultimate'):
        title=l['title']+' · '+str(id)
        extras['resist']=cn(getattr(row,'resistanceskillLanguageId',0)) or cn(row.NameId)
    elif key=='team':
        loc=cn(row.chapterNameLanguageId)
        title=(loc if clean(loc) else '组队副本')+' · '+str(id)
        extras['bossTime']=row.sumBossTime
    elif key=='activity':
        title={20001:'限时生存',20002:'丛林生存',20011:'幽灵小径'}.get(id,'六层挑战')+' · '+str(id)
    elif key=='raid':
        title=('公会突袭 · '+normal_name(row.bossId) if row.bossId else '公会突袭')+' · '+str(id)
    elif key=='pvp':
        title=({1000015:'足球对战',1000016:'组队争夺'}.get(id,'礼物争夺'))+' · '+str(id)+' / '+str(l['room'])
    else:title+=' · '+str(id)
    for field,out in [('targetText','goal'),('attrScaleForLoop','loopScale'),('bossStageTime','bossTime'),('boss','endBoss'),('round','rounds')]:
        val=getattr(row,field,None)
        if not val or field=='boss'and not isinstance(val,int):continue
        if field=='targetText':
            val=cn(val)
            if '{' in val or not clean(val):continue
        extras[out]=round(val,3) if type(val)==float else val
    meta[l['slug']]={'name':title,'code':code,'extra':extras}
dest=base/'cache/tables.json'
if __name__=='__main__':dest.write_text(json.dumps(dict(units=units,skills=skillnames,details=meta),ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(len(meta),'profiles,',len(units),'units,',len(skillnames),'skill names')
