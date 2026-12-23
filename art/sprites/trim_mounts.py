"""Offline sockets for sprite details. Run with python3 -B art/sprites/trim_mounts.py."""
from importlib import import_module
import json
from pathlib import Path
from flesh import vec
from rig import move


def joints(name):
    result = {}
    for clip, (act, count, loops) in import_module(name + '_moves').CLIPS.items():
        if clip == 'death':
            continue
        coords = []
        for i in range(count):
            pose = act(i / (count if loops else count - 1))
            if name == 'sapper':
                bone = pose.bones['bit']
                points = [move(bone, vec(0, 0, 0)), bone[:3, 0]]
            else:
                bone = pose.bones['chest']
                points = [move(bone, vec(-0.115, 0, 1.235)), -bone[:3, 0]]
            coords.append([round(float(v), 4) for point in points for v in point])
        result[clip] = coords
    return result


if __name__ == '__main__':
    units = ('sapper', 'echo', 'glaive', 'longbow', 'caller', 'warden', 'bearer', 'lodestar')
    target = Path(__file__).resolve().parents[2] / 'scripts/bake/trim-mounts.json'
    target.write_text(json.dumps({name: joints(name) for name in units}, separators=(',', ':')) + '\n')
