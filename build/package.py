"""Build and check the portable, data-only edition from a complete checkout."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from tempfile import NamedTemporaryFile
from hashlib import sha256
import json
import re

ROOT = Path(__file__).resolve().parents[1]
LABEL = 'Moonlight-Level-Atlas'
TARGET = ROOT / (LABEL + '.zip')


def read_data(file, name):
    source = (ROOT / 'assets' / file).read_text('utf-8').strip()
    prefix = '"use strict";window.' + name + '='
    if not source.startswith(prefix) or not source.endswith(';'):
        raise ValueError(file)
    return json.loads(source[len(prefix):-1])


def contents():
    catalog = read_data('catalog-data.js', 'Atlas')
    library = read_data('units.js', 'Library')
    modes = set(catalog['modes'])
    levels = set()
    for item in catalog['items']:
        mode, _, number = item['s'].partition('-')
        if mode != item['m'] or mode not in modes or not re.fullmatch('[a-zA-Z0-9_-]+', number):
            raise ValueError(item['s'])
        levels.add(f'levels/{mode}/{number}.html')
    labs = {f'formations/{key}.html' for key in library['labs']}
    if len(levels) != catalog['stats']['expected'] or len(levels) != len(catalog['items']):
        raise ValueError('Missing or duplicate levels')
    if len(modes) != 28 or len(levels) != 4614 or len(labs) != 506:
        raise ValueError('Incomplete atlas. Finish the build and run render.py library first.')
    if sum(map(len, library['labs'].values())) != 12248:
        raise ValueError('Incomplete formation index')
    files = {'index.html', 'README.md', '关卡目录.csv', '玩法统计.csv', 'first/index.html',
             'modes/index.html', 'build/README.md', 'CHECKS.md'}
    files.update(levels | labs)
    for m in modes:
        files.update([f'modes/{m}.html', f'assets/facts/{m}.js', f'assets/rules/{m}.js'])
    for path in (ROOT / 'assets').rglob('*'):
        if path.suffix in ('.js', '.css', '.svg') and path.is_file():
            files.add(path.relative_to(ROOT).as_posix())
    return sorted(files)


def package():
    inputs = contents()
    digests = {}
    total = 0
    with NamedTemporaryFile(dir=ROOT, suffix='.tmp', delete=False) as tmp:
        staging = Path(tmp.name)
    try:
        with ZipFile(staging, 'w', ZIP_DEFLATED, compresslevel=1, allowZip64=True) as archive:
            for key in inputs:
                source = ROOT / key
                if source.resolve() != source or not source.is_file():
                    raise ValueError(key)
                body = source.read_bytes()
                if not body:
                    raise ValueError('Empty file ' + key)
                target = LABEL + '/' + key
                archive.writestr(target, body)
                digests[target] = sha256(body).digest()
                total += len(body)
        with ZipFile(staging) as archive:
            if archive.namelist() != list(digests):
                raise RuntimeError('Archive contents do not match')
            for key, expected in digests.items():
                if sha256(archive.read(key)).digest() != expected:
                    raise RuntimeError(key)
        staging.replace(TARGET)
    finally:
        staging.unlink(missing_ok=True)
    print(len(inputs), 'files verified', total, 'bytes to', TARGET.stat().st_size, 'bytes')


if __name__ == '__main__':
    package()
