"""Store the recorded, integer-valued samples losslessly for the offline chapter viewer."""
import csv
import gzip
import json
import sys
from pathlib import Path

import numpy as np

build = Path(__file__).resolve().parent
records = build / 'recordings'
records.mkdir(exist_ok=True)
assets = build.parents[2] / 'UnityVisual/Assets'
with (assets / 'Data/Replays/ReplayResults.txt').open(encoding='utf-8-sig') as f:
    results = {int(r['Chapter']): r for r in csv.DictReader(f, delimiter='\t')}


def columns(arrays, width):
    # Difference each axis across the whole stream. Group low/high bytes before gzip.
    values = np.concatenate(arrays, dtype='<i4').reshape(-1, width)
    delta = np.diff(values, axis=0, prepend=np.zeros((1, width), dtype='<i4'))
    assert np.array_equal(np.cumsum(delta, axis=0), values)
    return delta.view('u1').T.tobytes()


def pack(source, n):
    r = json.loads(gzip.decompress((source / f'{n}.json.gz').read_bytes()))
    expected = results[n]
    frames = int(expected['Frame'])
    assert r['id'] == n and r['seed'] == int(expected['Seed'])
    assert len(r['hero']) == 2 * (frames + 1) and r['events'][0]['f'] == 0
    assert r['events'][-1]['n'] == int(expected['Wave'])
    assert sum(t['died'] != 0 for t in r['tracks']) == int(expected['Kills'])
    assert all(0 < f <= frames for f in r['hurt'])
    hero = columns([r.pop('hero')], 2)
    bodies, bullets = [], []
    for a in r['tracks']:
        states = a.pop('state')
        bodies.append(states)
        a['size'] = len(states) // 4
        last = a['born'] + a['size'] - 1
        assert a['size'] > 0 and last <= frames and (not a['died'] or a['died'] == last)
    for q in r['shots']:
        shots = q.pop('xy')
        bullets.append(shots)
        q['size'] = len(shots) // 2
        assert q['first'] + q['size'] <= frames + 1
    # Single UTF-8 header line, followed by three typed streams.
    payload = json.dumps(r, separators=(',', ':')).encode() + b'\n' + hero
    payload += columns(bodies, 4)
    if bullets:
        payload += columns(bullets, 2)
    raw = gzip.compress(payload, compresslevel=5, mtime=0)
    (records / f'{n}.gz').write_bytes(raw)
    return dict(id=n, maps=sorted(set(e['map'] for e in r['events'])),
                units=sorted(set(a['id'] for a in r['tracks'])), size=len(raw),
                targets=len(bodies), shots=len(bullets), hits=len(r['hurt']))


if __name__ == '__main__':
    src = Path(sys.argv[1])
    manifest = []
    for n in range(1, 231):
        manifest.append(pack(src, n))
        if n % 10 == 0:
            print(n, 'verified, bytes', sum(r['size'] for r in manifest), flush=True)
    (records / 'index.json').write_text(json.dumps(manifest, separators=(',', ':')), encoding='utf-8')
