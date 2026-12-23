"""blender -b --factory-startup -P art/blender/build.py -- <out> [names,...]"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import corps  # noqa: E402
import gloam  # noqa: E402
import keth  # noqa: E402
import wild  # noqa: E402
from kit import export  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1:]
wanted = set(args[1].split(',')) if len(args) > 1 else None
makers = [make for faction in (corps, gloam, keth, wild) for make in faction.UNITS + getattr(faction, 'BUILDINGS', [])]
export([m for m in makers if wanted is None or m.__name__ in wanted], args[0])
