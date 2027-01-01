"""Create the chapter index and the single-file viewer. No runtime server or remote assets."""
import base64
import gzip
import json
import re
import struct
from pathlib import Path


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def terrain(file):
    with file.open('rb') as stream:
        def read(fmt):
            return struct.unpack('<' + fmt, stream.read(struct.calcsize('<' + fmt)))
        w, h, sky = read('ii?')
        x, _, z = read('qqq')
        left, top = x/65536, z/65536
        read('8iqqq8i')
        rects = [[read('8i') for _ in range(read('i')[0])] for _ in range(4)]
        tiles = list(stream.read(w*h))
    assert len(tiles)==w*h and left==-w/2 and top==h/2, file
    blocked={i for i,v in enumerate(tiles) if not v}
    objects=[]
    for name,rows in zip(['水域','石块','静态障碍'],rects[1:]):
        for col,row,cols,rows,*_ in rows:
            objects.append([name,col,row,cols,rows])
            blocked.update(y*w+x for y in range(row,row+rows) for x in range(col,col+cols) if 0<=x<w and 0<=y<h)
    return dict(width=w,height=h,origin=[left,top],tiles=tiles,obstacles=objects,blocked=sorted(blocked),
                edges=[[left,top,left,-top],[-left,top,-left,-top],[left,top,-left,top],[left,-top,-left,-top]])


# Descriptive names for blank language keys, matched to the Model_model prefab.
MODEL_LABELS = {
    120013:'花粉', 120015:'蓝色炸弹', 120022:'小狼', 120027:'橙色大嘴花',
    120038:'南瓜幽灵', 120046:'大史莱姆', 120059:'红色恐惧之眼', 120067:'蜜蜂',
    120075:'紫色大嘴花', 120084:'紫色美杜莎', 120086:'红色喷火龙', 120090:'紫藤球',
    120093:'绿色小史莱姆', 120097:'红色炸弹', 120109:'蓝色骸骨战士', 120119:'蓝色雪人',
    120120:'紫色雪人', 120124:'紫色南瓜幽灵', 120128:'黄色蜂巢', 120130:'粉色天使',
    125055:'蓝色坏蛋王'
}


def make_catalog(build, chapters, characters, replays, names, translate):
    manifest=json.loads((build/'recordings/index.json').read_text('utf8'))
    assert [r['id'] for r in manifest]==list(range(1,231))
    stages=[]
    for item in manifest:
        n=item['id']
        cfg=chapters[n]
        result=replays[n]
        stages.append(dict(id=n,name=translate(cfg.chapterNameLanguageId),mode=cfg.chapterType,
            prefix=cfg.missionIdPrev,map=cfg.dataPath,waves=int(result['Wave']),frames=int(result['Frame']),
            seed=int(result['Seed']),kills=int(result['Kills']),targets=item['targets'],hits=item['hits']))
    units={}
    for uid in {k for item in manifest for k in item['units']}:
        c=characters[uid]
        name=names.get(uid) or translate(c.nameLanguageId)
        if not name or name.isdecimal():
            name=MODEL_LABELS.get(c.ModelID) or ('首领' if c.Type==3 else '目标')+' #'+str(uid)
        units[uid]=dict(name=name,boss=c.Type==3)
    files={p.stem:p for p in Path('Assets/Data/Maps/Waves').rglob('*.bytes')}
    maps={key:terrain(files[key]) for key in sorted({k for item in manifest for k in item['maps']})}
    return dict(chapters=stages,units=units,maps=maps)


def embedded_routes(page):
    """Reuse the published recordings when editing a checkout without the local gzip cache."""
    if not page.is_file():
        raise FileNotFoundError('Run pack.py with the campaign recordings before building the viewer.')
    routes = {}
    with page.open(encoding='utf8') as source:
        for line in source:
            match = re.fullmatch(r'<script type="application/octet-stream" id="route(\d+)">([A-Za-z0-9+/=]+)</script>', line.strip())
            if match:
                routes[int(match[1])] = match[2]
    if set(routes) != set(range(2, 231)):
        raise ValueError('Incomplete embedded recordings. Rebuild with pack.py.')
    return routes


def render(build, payload, catalog, output):
    script=(build/'app.js').read_text('utf8')
    for marker,filename in [('MOTION','motion.js'),('FLOW','flow.js'),('SAFETY','safety.js'),('CHAPTER','chapter.js')]:
        assert script.count('/* '+marker+' */')==1
        script=script.replace('/* '+marker+' */',(build/filename).read_text('utf8'))
    js=(build/'viewer.js').read_text('utf8')+'\nfunction mount(payload,meta){\n'+script+'\n}'
    html=(build/'page.tpl').read_text('utf8').replace('@@CSS@@',(build/'style.css').read_text('utf8')).replace('@@JS@@',js)
    html=html.replace('@@DATA@@',encode(payload)).replace('@@CATALOG@@',encode(catalog))
    start,finish=html.split('@@RECORDINGS@@')
    records=build/'recordings'
    cached=None if (records/'2.gz').is_file() else embedded_routes(output)
    tmp=output.with_suffix('.html.tmp')
    with tmp.open('w',encoding='utf8',newline='\n') as f:
        f.write(start)
        for c in catalog['chapters'][1:]:
            n=c['id']
            if cached is None:
                data=base64.b64encode((records/f'{n}.gz').read_bytes()).decode('ascii')
            else:
                data=cached[n]
                raw=gzip.decompress(base64.b64decode(data,validate=True))
                header=json.loads(raw.split(b'\n',1)[0])
                # A single event can advance the game across several wave numbers.
                if (header['id']!=n or header['seed']!=c['seed'] or header['events'][-1]['n']!=c['waves']
                        or len(header['tracks'])!=c['targets'] or len(header['hurt'])!=c['hits']):
                    raise ValueError(f'Recording mismatch for chapter {n}. Rebuild with pack.py.')
            f.write(f'<script type="application/octet-stream" id="route{n}">{data}</script>\n')
        f.write(finish)
    tmp.replace(output)
