"""Paints unit concepts with Codex: python3 art/concepts.py sheet|more|base|unit|turn|act <faction|unit> ..."""
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor

from actions import ACTIONS
from building_designs import DESIGNS, STYLE

ROOT = pathlib.Path(__file__).parent / 'concepts'
LIMIT = 420
WORKERS = 4

RULES = (
    'Original designs only: do not reproduce or resemble any creature, character, costume, vehicle, weapon or logo from any existing film, game, comic or toy line. '
    'Game sprite art for a real-time strategy game, highly detailed pre-rendered 3D look with physically believable materials, crisp edges, strong readable silhouettes at small size. '
    'Every unit is seen from the same high three-quarter camera tilted down about 45 degrees, walking towards the lower left, whole body visible, nothing cropped. '
    'Hard warm sunlight from the upper left, cool bounce light, deep contact shading on the body itself. No cast shadow, no ground, no base, no scenery. '
    'No text, letters, numbers, labels, frames or watermark. '
)
SHEET = 'One character sheet, landscape 3:2, four units in the top row and three in the bottom row, evenly spaced with wide empty gaps so no two units touch or overlap. '
MORE = 'One character sheet of six NEW units for the same faction as the attached sheet: match its style, materials, colours, camera and lighting exactly but do not repeat its units. Landscape 3:2, three units in the top row and three in the bottom row, evenly spaced with wide empty gaps so no two units touch or overlap. '
BASE = 'One sheet of seven BUILDINGS for the faction on the attached sheet: match its materials, colours, lighting and level of detail, but draw no units. Landscape 3:2, four buildings in the top row and three in the bottom row, evenly spaced with wide empty gaps so no two buildings touch or overlap. '
SINGLE = 'One single unit alone, centred, filling about 80 percent of a square image. Match the attached sheet for faction style, materials and colours, and push the detail much further. '

TURN = (
    'One turnaround sheet, landscape 3:2, showing the SAME single unit from the attached picture eight times in a grid of four columns and two rows, identical design, pose, proportions and size, wide empty gaps, nothing touching. '
    'The high camera never moves; the unit rotates in place by 45 degrees each time. Reading order, direction the unit faces: '
    '(1) straight towards the viewer, (2) lower left, (3) left, (4) upper left away from the viewer, (5) straight away showing its back, (6) upper right away from the viewer, (7) right, (8) lower right. '
)
ACT = (
    'One animation frame sheet, landscape 3:2, showing the SAME single unit from the attached picture eight times in a strict grid of four columns and two rows. '
    'Identical design, colours, camera and scale in every frame, always facing the lower left, feet on the same baseline within each row, one pose centred in each cell, wide empty gaps, nothing touching or crossing into a neighbouring cell. '
    'Effects such as flashes stay small and close to the unit. '
)

FACTIONS = {
    'lamplighter': {
        'key': 'flat pure magenta (#ff00ff)',
        'look': (
            'FACTION: stranded human colonists on a harsh desert planet with thin air, abrasive dust and endless sun. Post-apocalyptic scavenger cyberpunk. '
            'Everything is rebuilt from a crashed colony ship: dented hull plate armour with chipped paint and weld seams, sun-bleached rag wraps and tarpaulin cloaks against the dust, '
            'sealed respirators with hoses and mismatched lenses, crude cybernetic limbs with exposed pistons and cable bundles, small cyan neon tubes and flickering screens, soot, rust, oil stains, hazard-orange painted panels. '
        ),
        'units': {
            'sapper': 'WORKER: stooped scavenger with one oversized hydraulic mining arm ending in a rock drill, a scrap basket of blue-grey ore on the back, welding visor.',
            'linesman': 'RIFLE INFANTRY: lean fighter in a ragged dust cloak and hull-plate vest, long home-made magnetic slug rifle with glowing cyan coils, a small lantern on a whip antenna.',
            'torchbearer': 'HEAVY FLAMETHROWER: broad brute wearing a suit welded together from boiler plate and car-door sized slabs, a square box helmet like a small furnace door with a single narrow glowing horizontal slit (not a round diving helmet, no portholes), one arm replaced by a hydraulic claw gripping a short wide flame projector with a burning pilot light, a tall bent chimney pipe and two dented fuel drums on the back, asbestos rag apron.',
            'corpsman': 'FIELD MEDIC AND FLARE THROWER: wiry figure with two extra thin robotic surgeon arms rising from a backpack of glowing vials, bandolier of flares, one lit flare in hand. No cross symbol.',
            'longlight': 'ARTILLERY TRUCK: long six-wheeled desert hauler with fat balloon tyres, stripped cab with welded slit armour, a huge scrap-built coilgun cannon along its spine, cooling fins, stabiliser legs, dangling chains.',
            'kestrel': 'GUNSHIP: patched-together flying machine with two big caged tilting rotors, a cockpit made from a cracked observation dome, a large searchlight under the nose, missile pods strapped on with ratchet belts.',
            'lighthouse': 'MOBILE FORTRESS: enormous tracked crawler carrying a crooked tower of stacked ship hull sections with a blazing beacon lamp at the top, a heavy twin cannon at the front, ladders, tarps, antennae, neon strips, smoke stacks.',
        },
        'recruits': {
            'wirehound': 'SCOUT AND DETECTOR: scrap-built four-legged robot hound, mismatched legs, a small spinning radar dish and three uneven camera lenses for a head, cable tail, orange painted flank plates.',
            'dustrunner': 'FAST RAIDER: rider in a flapping dust coat crouched inside one giant spiked monowheel, two scrap nail-guns fixed to the frame, exhaust pipes, orange painted wheel guards.',
            'skyhook': 'ANTI-AIR INFANTRY: stocky gunner in a rusty leg-brace exoskeleton, a four-barrelled flak harpoon launcher on one shoulder with coiled steel cable drums, orange painted shoulder plates.',
            'jammer': 'SABOTEUR TECHNICIAN: thin hooded hacker with a tall fan of bent antennae on the back, a cracked glowing cyan keyboard strapped to the forearm, two small junk drones hovering close to the shoulders, orange painted hood stripe.',
            'bulwark': 'SHIELD VEHICLE: squat half-tracked bulldozer whose front is a towering wall of layered airlock doors with gun slits and hazard stripes, tiny armoured cabin behind, large orange panels.',
            'slagbarge': 'HEAVY BOMBER: brutal flying barge held up by four salvaged ship thrusters with blue-hot nozzles, open belly racks of glowing molten slag barrels, crane arm, patched hull, large orange panels.',
        },
    },
    'gloam': {
        'key': 'flat pure blue (#0000ff)',
        'look': (
            'FACTION: a burrowing alien swarm evolved underground on a dry planet. Truly frightening and repulsive body horror. They are blind, with no eyes at all. '
            'Raw pallid pinkish-grey flesh stretched thin and wet with mucus over visible veins and twitching organs, sickly yellow-green glowing bile sacs seen through translucent skin, '
            'cracked black-violet shell plates growing out of the flesh like scabs, rust-stained iron-crusted teeth and claws, limbs with one joint too many, vertical mouths splitting open where a mouth should not be, stringy slime, clusters of blisters and breathing holes. '
            'A few shell ridges are stained orange. No gore, no human body parts. '
        ),
        'units': {
            'gnaw': 'WORKER: bloated tick-like grub on six stubby digging legs, a round grinding mouth of concentric iron teeth, a swollen translucent belly full of half-dissolved ore.',
            'skitter': 'SWARMER: low, fast, starved thing running on five uneven spidery limbs, its whole ribcage hinged open as a vertical jaw, long whip-like feeler tongues.',
            'quillback': 'SPINE SHOOTER: hunched creature whose back is a wet bed of open sockets, each holding a long iron-black quill, some half pushed out and dripping, a small sucking mouth low in front.',
            'dirge': 'SUPPORT: tall swaying stalk-like creature on a skirt of tentacle roots, a huge translucent throat sac full of glowing bile and curled larvae, ringed by flapping breathing slits that leak vapour.',
            'breaker': 'LIVING BATTERING RAM: massive low bull-sized slab of muscle, its front a cracked bone and iron wedge plate, no head, four pillar arms walking on knuckles, sores and parasites between its plates.',
            'duskwing': 'FLYER: ragged flying horror with four torn membrane wings veined like leaves, a dangling segmented abdomen dripping caustic yellow-green slime, a cluster of grasping hooks instead of a face.',
            'hunger': 'GIANT ANCIENT: colossal long centipede-like mass, plated back split along its length by one enormous toothed maw, dozens of mismatched legs, brood pouches along its flanks with small creatures pushing out through the skin.',
        },
        'recruits': {
            'blister': 'LIVING BOMB: small two-legged waddling thing almost entirely made of one overfilled quivering translucent bile sac, skin splitting at the seams, a tiny puckered mouth, orange-stained shell cap.',
            'grasp': 'AMBUSHER: flat pale radial creature with five long over-jointed grasping limbs around a central ring of rasping mouths, crusted with sand on top, orange-stained shell ridge along each limb.',
            'tangle': 'PARASITE: a crawling knot of dozens of slick ribbon worms moving as one body, frayed ends searching the air, dark cysts caught in the middle, orange-stained bands on the worms.',
            'gullet': 'ARTILLERY AND ANTI-AIR: squatting toad-shaped bulk with an enormously long folded wrinkled throat rearing up like a mortar, bile glowing up through its translucent neck, orange-stained back plates.',
            'matron': 'WALKING HATCHERY: swollen sagging brood body carried high on eight thin stilt legs, wet honeycomb of egg cells underneath with larvae dangling on strings of slime, orange-stained shell crest.',
            'pall': 'HEAVY FLYER: huge drifting sheet of stretched veined skin like a flayed sail, gas bladders along its spine, a curtain of long barbed feelers hanging below, orange-stained ribs.',
        },
    },
    'keth': {
        'key': 'flat pure magenta (#ff00ff)',
        'look': (
            'FACTION: a tall, ancient and hugely advanced alien race of ceremonial hunters whose technology looks like magic. They bend magnetism and gravity. '
            'Slender bodies with backward-bending bird legs, seamless pearl-white ceramic and dark mirror-glass armour whose pieces float slightly apart with teal light in the gaps, engraved gold filigree circuits, '
            'crescent-shaped faceless helms with one thin line of teal light, orbiting shards and rings, weapons made of solid jade-coloured light that hover near the hand without being held, short capes made of overlapping orange feather-like metal scales that drift weightlessly. '
            'Elegant, immaculate, menacing. No exposed face, no fangs, no hair, no dreadlocks. '
        ),
        'units': {
            'bearer': 'WORKER: slim robed servant-construct leading a floating ring in which chunks of blue-grey ore hang weightless and orbit.',
            'glaive': 'BLADE HUNTER: poised warrior, a long crescent glaive split into five hovering segments of jade light following its open hand, half its body dissolving into a shimmering invisibility effect.',
            'longbow': 'ARCHER: still, elegant marksman drawing a huge bow with no string, the two bow limbs floating apart, a needle of white-teal light suspended between them inside small lens-like rings that bend space.',
            'caller': 'MYSTIC SUPPORT: robed figure with four floating ceramic hands around it, holding a black sphere that pulls light and dust inwards, thin golden rings turning around it.',
            'harrow': 'SIEGE CONSTRUCT: six-legged beast-shaped war machine of pearl ceramic and dark glass, no head, a long floating rail of stacked gold rings above its spine charging a bolt of light.',
            'shrike': 'FLYER: silent origami-like blade glider folded from thin mirror-glass and pearl plates, wing segments hovering unconnected, glowing teal seams.',
            'huntmaster': 'CAPITAL UNIT: commander standing on a towering three-legged strider of pearl ceramic and gold, a great broken halo of floating shards behind it focusing into a beam, relics suspended in small glass spheres, long banners of orange metal scales.',
        },
        'recruits': {
            'mote': 'SCOUT DRONE, NOT A PERSON: no body, no head, no helm, no arms, no legs. Only a tight hovering cluster of about twenty mirror-glass and pearl splinters arranged as the wings, breast and tail of a small swift bird in flight, around one bright teal light core, thin gold wire orbits, one large solid orange metal feather as its tail.',
            'echo': 'DUELIST: slim fast warrior with two short blades of jade light, two translucent teal after-images of itself overlapping close behind its body, a solid orange metal-scale half cape.',
            'warden': 'SHIELD BEARER: broad-shouldered guardian with both palms forward, a curved wall of floating hexagonal pearl plates joined by teal light right in front of it, solid orange metal-scale mantle.',
            'lodestar': 'ANTI-AIR: robed figure raising a tall staff whose top is a turning set of nested gold rings around a tiny white star, pebbles and dust lifting off around it, solid orange metal-scale mantle.',
            'threshold': 'TELEPORT GATE: tall standing oval ring of pearl and gold walking on four short bird-like legs, inside the ring a window onto a dark starry sky, orange metal-scale streamers from its top.',
            'eclipse': 'CAPITAL FLYER: silent ring-shaped warship, a perfect black disc held in the centre of three broken pearl crescents, gold filigree, a thin teal corona, long orange metal-scale fins.',
        },
    },
}
UNITS = {unit: faction for faction, spec in FACTIONS.items() for unit in (*spec['units'], *spec['recruits'])}
TEXTS = {unit: text for spec in FACTIONS.values() for group in ('units', 'recruits') for unit, text in spec[group].items()}
GROUPS = {'sheet': 'units', 'more': 'recruits'}
WALKING = 'walking towards the lower left, '


def prompt(kind, name):
    if kind == 'base':
        background = f'The entire background is {FACTIONS[name]["key"]}, perfectly even, and that colour appears nowhere on the buildings. '
        rules = RULES.replace(WALKING, 'front towards the lower left, ').replace('Every unit', 'Every building')
        return BASE + rules + background + FACTIONS[name]['look'] + STYLE[name] + 'BUILDINGS in reading order, sized relative to each other but never tiny: ' + ' '.join(f'({i}) {text}' for i, text in enumerate(DESIGNS[name].values(), 1))
    spec = FACTIONS[name if kind in GROUPS else UNITS[name]]
    background = f'The entire background is {spec["key"]}, perfectly even, and that colour appears nowhere on the units. '
    if kind in GROUPS:
        units = ' '.join(f'({i}) {text}' for i, text in enumerate(spec[GROUPS[kind]].values(), 1))
        return (SHEET if kind == 'sheet' else MORE) + RULES + background + spec['look'] + 'UNITS in reading order, sized relative to each other but never tiny: ' + units
    if kind == 'turn':
        return TURN + RULES.replace(WALKING, '') + background + spec['look'] + 'UNIT: ' + TEXTS[name]
    if kind == 'act':
        move, ready, strike, special, end = ACTIONS[name]
        frames = f'FRAMES in reading order: (1) to (4) are four evenly spaced frames of one seamless looping movement cycle: {move}. If it has legs they must visibly swap: in frame 1 the leg on the LEFT side of the picture is stretched forward and the other trails; in frame 3 this is reversed, the leg on the RIGHT side of the picture is stretched forward and the left one trails; frames 2 and 4 are the passing poses in between. (5) {ready}. (6) {strike}. (7) {special}. (8) destroyed: {end}. '
        return ACT + RULES.replace(WALKING, '') + background + spec['look'] + 'UNIT: ' + TEXTS[name] + ' ' + frames
    return SINGLE + RULES + background + spec['look'] + 'UNIT: ' + TEXTS[name]


def paint(kind, name):
    target = ROOT / f'{kind}_{name}.png'
    start = time.time()
    with tempfile.TemporaryDirectory() as work:
        reference = {'sheet': [], **dict.fromkeys(('more', 'base'), ['-i', str(ROOT / f'sheet_{name}.png')]), 'unit': ['-i', str(ROOT / f'sheet_{UNITS.get(name)}.png')], **dict.fromkeys(('turn', 'act'), ['-i', str(ROOT / 'cut' / f'{name}.png')])}[kind]
        text = f'Use your built-in image generation tool (not the imagegen skill) to create ONE image, then copy the resulting PNG into the current directory as out.png. Do nothing else.\n\nImage: {prompt(kind, name)}'
        command = ['codex', 'exec', '--skip-git-repo-check', '--sandbox', 'workspace-write', '-c', 'model_reasoning_effort="low"', '-C', work, *reference, '--', text]
        run = subprocess.run(command, capture_output=True, text=True, timeout=LIMIT, stdin=subprocess.DEVNULL)
        made = pathlib.Path(work) / 'out.png'
        if made.exists():
            shutil.copy(made, target)
        print(target.name, 'ok' if made.exists() else 'FAILED ' + (run.stdout + run.stderr)[-500:], round(time.time() - start), 's', flush=True)


if __name__ == '__main__':
    ROOT.mkdir(exist_ok=True)
    mode, names = sys.argv[1], sys.argv[2:]
    with ThreadPoolExecutor(WORKERS) as pool:
        list(pool.map(lambda n: paint(mode, n), names or (FACTIONS if mode in (*GROUPS, 'base') else UNITS)))
