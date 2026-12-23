"""Builds every model with one Blender per faction and merges the results: python3 art/build_models.py"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / 'offline' / 'models'
OUT.parent.mkdir(exist_ok=True)
GROUPS = {name: (ROOT / 'blender' / f'{name}.py').read_text() for name in ('corps', 'gloam', 'keth', 'wild')}


def names(source):
    return [n for block in re.findall(r'^(?:UNITS|BUILDINGS) = \[(.*?)\]$', source, re.M) for n in re.findall(r'ore\(\d\)|\w+', block)]


def jobs():
    for name, source in GROUPS.items():
        ids = [re.sub(r'ore\((\d)\)', r'ore\1', n) for n in names(source)]
        half = (len(ids) + 1) // 2 if len(ids) > 8 else len(ids)
        yield from (ids[i:i + half] for i in range(0, len(ids), half))


def main():
    with tempfile.TemporaryDirectory() as folder:
        running = []
        for i, ids in enumerate(jobs()):
            path = f'{folder}/{i}'
            command = ['blender', '-b', '--factory-startup', '-P', str(ROOT / 'blender' / 'build.py'), '--', path, ','.join(ids)]
            running.append((path, ids, subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)))
        manifest, blob = [], bytearray()
        for path, ids, process in running:
            log, _ = process.communicate()
            if not pathlib.Path(f'{path}.json').exists():
                sys.exit(f'{ids}\n{log[-1500:]}')
            for entry in json.loads(pathlib.Path(f'{path}.json').read_text()):
                manifest.append({**entry, 'offset': entry['offset'] + len(blob)})
            blob += pathlib.Path(f'{path}.bin').read_bytes()
    OUT.with_suffix('.bin').write_bytes(blob)
    OUT.with_suffix('.json').write_text(json.dumps(manifest, separators=(',', ':')))
    print(len(manifest), 'models', sum(m['indices'] // 3 for m in manifest), 'triangles', len(blob) // 1024, 'KB')


main()
