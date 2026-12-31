"""Consolidate identical trial payloads, preserving each page's own manifest."""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import json
import re

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'assets' / 'formations'
BLOCK = re.compile(rb'<script type="application/octet-stream" id="chunk-(\d+)">([a-zA-Z0-9+/=]+)</script>\s*')
EXTERNAL = re.compile(rb'<script src="\.\./assets/formations/([a-zA-Z0-9_-]+)\.js"></script>\s*')
PREFIX = b'"use strict";window.FormationChunks='


def replace(path, body):
    if path.exists() and path.read_bytes() == body:
        return
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_bytes(body)
    tmp.replace(path)


def parse(page):
    source = page.read_bytes()
    ref = EXTERNAL.search(source)
    if ref:
        start, end = ref.span()
        js = (DEST / (ref[1].decode('ascii') + '.js')).read_bytes().strip()
        if not js.startswith(PREFIX) or not js.endswith(b';'):
            raise ValueError(page)
        chunks = json.loads(js[len(PREFIX):-1])
    else:
        blocks = list(BLOCK.finditer(source))
        if not blocks:
            raise ValueError(page)
        start, end = blocks[0].start(), blocks[-1].end()
        if BLOCK.sub(b'', source[start:end]).strip():
            raise ValueError('Unexpected content between groups in ' + page.name)
        chunks = {m[1].decode('ascii'): m[2].decode('ascii') for m in blocks}
    manifest = json.loads(re.search(rb'<script id="manifest" type="application/json">(.*?)</script>', source)[1])
    if list(chunks) != [str(g['n']) for g in manifest['groups']] or manifest['slug'] != page.stem:
        raise ValueError(page)
    return source[:start], json.dumps(chunks, separators=(',', ':')).encode('ascii'), source[end:]


def main():
    DEST.mkdir(exist_ok=True)
    groups = defaultdict(list)
    for page in sorted((ROOT / 'formations').glob('*.html')):
        groups[sha256(parse(page)[1]).digest()].append(page)
    total = shared = 0
    for pages in groups.values():
        if len(pages) < 2:
            continue
        name = pages[0].stem + '.js'
        expected = parse(pages[0])[1]
        members = []
        for page in pages:
            head, data, tail = parse(page)
            if data != expected:
                raise ValueError('Unequal data in ' + page.name)
            members.append((page, head, tail))
        replace(DEST / name, PREFIX + expected + b';\n')
        tag = b'<script src="../assets/formations/' + name.encode('ascii') + b'"></script>\n'
        for page, head, tail in members:
            replace(page, head + tag + tail)
            if parse(page) != (head, expected, tail):
                raise ValueError('Failed to round-trip ' + page.name)
        total += len(pages)
        shared += 1
    print(total, 'pages share', shared, 'sets of byte-identical formation records')


if __name__ == '__main__':
    main()
