"""What every building is, for the painter: one text per building, in the order of the sheet."""

STYLE = {
    'lamplighter': (
        'BUILDINGS of this faction are recognisable pieces of one crashed colony ship, cut up, dragged here and put to a new use: curved hull ribs, round pressure hatches, engine bells, wing panels, bent and patched with scrap, tarpaulin and chain. '
        'They stand on jacks, sledges and skids because nothing here was meant to stay. No castles, no stone, no eagles, no badges, no skulls. '
    ),
    'gloam': (
        'BUILDINGS of this faction are living organs that grew up through the ground: wet pale pink and grey flesh, veins, puckered openings, translucent sacs of glowing yellow-green bile, dark iron-crusted teeth and ribs. They breathe and drip. '
        'No purple shell, no wings, no machinery, no glass, no pipes, no eyes. '
    ),
    'keth': (
        'BUILDINGS of this faction hardly touch the ground: smooth cream-white ceramic shells, black polished iron rings and long warm-orange feathers, separate parts held in the air by magnetism with clean gaps between them, thin lines of pale jade light only in the gaps. Precise, calm, very advanced. '
        'No tents, no hides, no antlers, no wood, no crystals, no pyramids, no gold plating. '
    ),
}

DESIGNS = {
    'lamplighter': {
        'landing': 'HEADQUARTERS, largest: the blunt nose section of the ship standing upright on four splayed hydraulic landing legs, a skirt of hanging hull plates against the dust, a conveyor carrying ore up into its open belly hatch, a tall crooked mast on top with one huge lit lamp.',
        'billet': 'HOUSING, small: three round escape pods stacked like loaves and half buried, open hatches with warm light, a washing line, a water tank and a patched orange tarpaulin roof.',
        'muster': 'BARRACKS: a cargo hold lying on its side with its huge ramp door lowered, rifle racks and lockers visible inside, a drill deck with rope rails on the roof, wide orange painted stripe.',
        'pump': 'PHOSPHOR PUMP: one enormous rocket engine bell turned upside down over a glowing ground vent like a funnel, two scrap pistons rocking on top, fat patched hoses with pale green glowing liquid running into a leaning storage drum.',
        'motorshed': 'VEHICLE FACTORY, large: an open work pit between two upright wing panels, a yellow-orange gantry crane on rails straddling it, a half-built truck hanging from its chains, welding sparks, tyres and engine parts piled around.',
        'floodlamp': 'DEFENCE TURRET, small and tall: a three-legged lattice mast weighed down with scrap, carrying a turning head made of five mismatched ship landing lights in a cluster above a twin-barrelled autogun.',
        'workshop': 'RESEARCH WORKSHOP: the cracked cockpit canopy of the ship set on the ground like a greenhouse, workbenches and a glowing cutting torch inside, a long gun barrel clamped on a test stand beside it, a rack of odd antennas.',
    },
    'gloam': {
        'hollow': 'HEADQUARTERS, largest: a colossal round throat opening straight up out of the ground, thick wet lips, three inward rings of iron-crusted teeth, glowing bile deep inside, smaller birth openings bulging around the rim, curled ribs holding it open.',
        'clutch': 'HOUSING, small: a pale six-fingered root like a cupped hand rising from the soil, holding a heap of soft translucent egg sacs with curled young visible inside.',
        'warren': 'BARRACKS: a swollen lung-like mound of stretched skin full of puckered round tunnels of different sizes, claws and small limbs reaching out of a few of them.',
        'glowroot': 'PHOSPHOR DRINKER: a thick ribbed gullet arched over and plunged mouth first into a glowing ground vent, lumps of bright bile visibly travelling up through its translucent throat into three swollen hanging sacs.',
        'chasm': 'BREEDING PIT, large: a long jagged crack in the ground pulled open by eight huge curved iron-crusted ribs and strings of sinew, wet membranes stretched across it, something very large pushing up from below in a yellow-green glow.',
        'stalk': 'DEFENCE TURRET, small and tall: a muscular eyeless neck rooted in the ground by gripping toes, swollen bile sacs around its collar, ending in a flexible puckered nozzle mouth.',
        'marrow': 'EVOLUTION PIT: a sunken grinder of two counter-rotating rings of giant molar teeth crushing old bones and shell plates into a milky pool, a spine-like tongue feeding it.',
    },
    'keth': {
        'highcamp': 'HEADQUARTERS, largest: seven tall curved ceramic sails standing in a circle without touching the ground or each other, long orange feathers along their edges, in the middle one rough black iron boulder floating above a mirror-smooth dark disc.',
        'cairn': 'HOUSING, small: five smooth flattened ceramic stones floating one above the other with narrow glowing gaps, the lowest one hollow with a round sleeping niche, one orange feather streamer on top.',
        'ring': 'TRAINING GROUND: a round arena of fine black sand on a floating dish, enclosed by three thin black iron hoops tilted at different angles that turn around it, two practice blades hovering above the sand.',
        'still': 'PHOSPHOR COLLECTOR: a column of five floating iron hoops above a glowing ground vent, single beads of pale green liquid rising through them one at a time into an open ceramic bowl shaped like four petals.',
        'kennel': 'BEAST AND GLIDER FACTORY, large: two huge ribbed ceramic half shells facing each other like open hands without touching, a half-assembled long-legged walking machine floating between them, a tall perch above with a folded feathered glider.',
        'totem': 'DEFENCE TURRET, small and tall: a slender spindle of four separate ceramic segments floating in a line, carrying a turning head: one dark lens inside three nested iron rings, with a short feather crest.',
        'reliquary': 'RESEARCH SHRINE: a waist-high black disc with five trophies floating slowly around it, each inside its own thin square iron frame: a horned beast skull, a cracked helmet, a claw, a gear and a shell plate, under one wide curved ceramic canopy blade.',
    },
}
