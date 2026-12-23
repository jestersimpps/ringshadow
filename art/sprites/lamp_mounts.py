"""Bake the glass centre per pose. Run like bake.py and redirect stdout to src/render/flat/lamp-mounts.json."""
from importlib import import_module
import json
from flesh import vec
from rig import move

# Forward, left, height in the same bone coordinates as each sprite rig.
SOCKETS = {
    'sapper': ('head', (0.196, 0, 1.186)),
    'linesman': ('mast', None),
    'torchbearer': ('chest', (0.238, 0, 1.387)),
    'corpsman': ('chest', (-0.345, 0.16, 0.94)),
    'longlight': ('hull', (1.315, 0.23, 0.56)),
    'kestrel': ('body', (0.768, 0, 0.483)),
    'lighthouse': ('tower', (-0.18, 0, 2.8)),
    'wirehound': ('head', (0.68, 0, 0.72)),
    'dustrunner': ('head', (0.16, 0, 1.18)),
    'skyhook': ('gun', (0.163, 0.09, 0.187)),
    'jammer': ('chest', (-0.325, 0.045, 0.95)),
    'bulwark': ('hull', (0.14, 0, 1.33)),
    'slagbarge': ('body', (1.016, 0.15, 0.75)),
}


def sockets(name, bone, local):
    rig = import_module(('lighthouse_top' if name == 'lighthouse' else name) + '_moves')
    clips = {}
    for clip, (act, count, loops) in rig.CLIPS.items():
        if clip == 'death':
            continue
        coords = []
        for i in range(count):
            pose = act(i / max(1, count if loops else count - 1))
            p = pose.whips[0][-1] - vec(0, 0, 0.111) if bone == 'mast' else move(pose.bones[bone], vec(*local))
            coords.extend(round(float(v), 3) for v in p)
        clips[clip] = coords
    return clips


if __name__ == '__main__':
    print(json.dumps({name: sockets(name, *at) for name, at in SOCKETS.items()}, separators=(',', ':')))
