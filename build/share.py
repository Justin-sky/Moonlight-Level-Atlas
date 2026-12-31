"""Share only byte-identical tails of recordings. Every page keeps its complete identity header."""
import base64,collections,gzip,json,hashlib,re
from pathlib import Path
root=Path(__file__).resolve().parent.parent
cache=root/'build/cache'
shared=root/'assets/shared'
shared.mkdir(parents=True,exist_ok=True)
hist=json.loads((cache/'inventory.json').read_bytes())
to64=base64.b64encode
def read(key):
    return gzip.decompress((cache/'web'/(key+'.gz')).read_bytes())
def pair(raw):
    pos=raw.index(b',"type":',8)
    assert pos<512
    return raw[:pos],raw[pos:]
def write(target,content):
    temp=target.with_name(target.name+'.tmp')
    temp.write_bytes(content)
    temp.replace(target)
def make():
    candidates=collections.defaultdict(list)
    for row in hist:
        if row['mode']in ('normal','hard'):continue
        candidates[(row['mode'],row['expected'],row['waves'],row['layout'])].append(row['slug'])
    layout={}
    saving=0
    after=0
    for cohort in candidates.values():
        if len(cohort)<2:continue
        groups=collections.defaultdict(list)
        for key in cohort:
            prefix,body=pair(read(key))
            groups[hashlib.sha256(body).digest()].append((key,prefix))
        for members in groups.values():
            if len(members)<2:continue
            base=members[0][0]
            _,tail=pair(read(base))
            compressed=gzip.compress(tail,compresslevel=6,mtime=0)
            data=b'"use strict";window.SharedRecording="'+to64(compressed)+b'";\n'
            write(shared/(base+'.js'),data)
            after+=len(data)
            signature=b'<script src="../../assets/shared/'+base.encode('ascii')+b'.js"></script>'
            for key,prefix in members:
                assert prefix+gzip.decompress(compressed)==read(key),key
                name,rest=key.split('-',1)
                doc=root/'levels'/name/(rest+'.html')
                html=doc.read_bytes()
                html=re.sub(rb'<script src="../../assets/shared/[a-zA-Z0-9_-]+\.js"></script>',b'',html)
                offset=html.index(b'id="pack">')+len(b'id="pack">')
                stop=html.index(b'</script>',offset)+len(b'</script>')
                content=html[:offset]+to64(prefix)+b'</script>'+signature+html[stop:]
                if content!=doc.read_bytes():write(doc,content)
                layout[key]=base
                saving+=len(html)-len(content)
    write(cache/'shared.json',json.dumps(layout,separators=(',',':')).encode())
    print('linked',len(layout),'shared files',len(set(layout.values())),'MB saved',round((saving-after)/1e6,2),collections.Counter(k.split('-')[0]for k in layout))
if __name__=='__main__':make()
