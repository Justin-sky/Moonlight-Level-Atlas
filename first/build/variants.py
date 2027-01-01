"""Lossless, independently decodable traces for Chapter 1 candidate formations."""
import base64, gzip, itertools, json, math, pathlib, collections

def encode_variants(build,waves,maps,units,reference):
    variants={}
    counts=collections.Counter()
    with gzip.open(build/'trials.jsonl.gz','rb') as source:
        for line in source:
            sample=json.loads(line)
            n=sample['wave']; w=waves[n-1]; key=sample['key']; end=sample['last']; f=w['f']
            name=str(n)+'/'+key
            assert name not in variants and w['key']!=key and f<end<=w['end']
            assert sample['hero']==reference[f:end+1]
            actors=sample['tracks']; bullets=sample['shots']
            assert len(actors)>=len(maps[key])
            counts[sample['status']]+=1
            raw=bytearray()
            def add(*values):
                for v in values:
                    assert type(v) is int
                    k=2*v if v>=0 else -2*v-1
                    while k>=128:
                        raw.append((k&127)|128);k>>=7
                    raw.append(k)
            def sequence(seq):
                points=list(seq)
                add(len(points))
                for val,items in itertools.groupby(points):add(len(list(items)),*val)
            add(end-f,['clear','cut','defeat'].index(sample['status']),len(actors),len(bullets),actors[0]['uid'])
            for i,a in enumerate(actors):
                born=a['born']; x=a['x']; z=a['z']; cid=a['id']; state=a['state']
                assert a['uid']==actors[0]['uid']+i and born-a['warn']==(30 if i<len(maps[key]) else 10)
                if i<len(maps[key]):
                    k,sx,sz,delay=maps[key][i]
                    assert (cid,x,z,born-f)==(k,round(sx*100),round(sz*100),round(delay*30)) and born<=end
                hp=round(w['hs']*units[cid]['hp'])
                assert (not state and born>end) or (state[0][:2]==[x,z] and hp==a['max'] and len(state)==(a['died'] or end)-born+1)
                assert not a['died'] or state[-1][3]==0
                # At defeat the battle can end before the usual cleanup of zero-health actors.
                dead=a['died'] or (end if state and state[-1][3]==0 else 0)
                add(cid,born-f,dead-f if dead else 0,x,z,hp)
                steps=[]
                for px,pz,m,life in state:
                    steps.append((px-x,pz-z,m,life))
                    x,z=px,pz
                sequence(steps)
            for q in bullets:
                xy=q['xy']
                assert len(xy)%2==0 and q['first']+len(xy)//2<=end+1
                add(q['owner'],q['first']-f,q['weapon'])
                sequence((xy[i]-(xy[i-2] if i else 0),xy[i+1]-(xy[i-1] if i else 0))for i in range(0,len(xy),2))
            hurt=sample['hurt']
            assert hurt==sorted(set(hurt)) and all(f<at<=end for at in hurt)
            add(len(hurt),*(at-f for at in hurt))
            variants[name]=base64.b64encode(raw).decode('ascii')
    assert set(variants)=={str(w['n'])+'/'+k for w in waves for k in set(w['first']+w['normal']) if k!=w['key']}
    assert len(variants)==1360
    print('alternative trials',counts,'encoded bytes',sum(map(len,variants.values())))
    return variants
