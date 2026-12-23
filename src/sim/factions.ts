import type {
  AbilityDef, AbilityId, BuildingDef, BuildingId, FactionDef, FactionId, UnitDef, UnitId, UpgradeDef, UpgradeId, WeaponDef,
} from '@sim/types'

const weapon = (w: Partial<WeaponDef> & Pick<WeaponDef, 'damage' | 'cooldown' | 'range'>): WeaponDef => ({
  minRange: 0,
  windup: 0.15,
  projectile: null,
  projectileSpeed: 0,
  splash: 0,
  bonus: {},
  hitsAir: false,
  hitsGround: true,
  ...w,
})

type UnitSeed = Partial<UnitDef> & Pick<UnitDef, 'id' | 'name' | 'faction' | 'role' | 'blurb' | 'cost' | 'buildTime' | 'hp' | 'speed'>

const unit = (u: UnitSeed): UnitDef => ({
  kind: 'unit',
  roster: 1,
  batch: 1,
  armor: 0,
  armorClass: 'light',
  radius: 0.4,
  height: 1,
  sight: 9,
  detect: 0,
  air: false,
  machine: false,
  weapon: null,
  skyWeapon: null,
  ability: null,
  heal: 0,
  requires: [],
  ...u,
})

type BuildingSeed = Partial<BuildingDef> & Pick<BuildingDef, 'id' | 'name' | 'faction' | 'role' | 'blurb' | 'cost' | 'buildTime' | 'hp' | 'size'>

const building = (b: BuildingSeed): BuildingDef => ({
  kind: 'building',
  roster: 0,
  armor: 1,
  height: 2,
  sight: 9,
  detect: 0,
  weapon: null,
  trains: [],
  researches: [],
  requires: [],
  onVent: false,
  ...b,
})

const c = (iron: number, phosphor = 0): { iron: number; phosphor: number } => ({ iron, phosphor })

export const UNITS: Record<UnitId, UnitDef> = {
  sapper: unit({
    id: 'sapper', name: 'Sapper', faction: 'lamplighter', role: 'worker',
    blurb: 'Digs skyiron, raises structures and patches up anything with a bolt in it.',
    cost: c(50), buildTime: 12, hp: 45, speed: 2.9, radius: 0.36,
    weapon: weapon({ damage: 5, cooldown: 1.3, range: 0.4 }),
  }),
  linesman: unit({
    id: 'linesman', name: 'Linesman', faction: 'lamplighter', role: 'line',
    blurb: 'Slug-rifle infantry. Reliable in numbers, nervous alone.',
    cost: c(55), buildTime: 17, hp: 48, speed: 2.7,
    weapon: weapon({ damage: 6.5, cooldown: 0.9, range: 5, projectile: 'slug', projectileSpeed: 40, hitsAir: true }),
  }),
  torchbearer: unit({
    id: 'torchbearer', name: 'Torchbearer', faction: 'lamplighter', role: 'shock',
    blurb: 'Pressure-suited flamer. Slow, stubborn, and very good at clearing packs of small things.',
    cost: c(80, 20), roster: 2, buildTime: 20, hp: 115, armor: 1, armorClass: 'heavy', speed: 2.6, radius: 0.48, height: 1.2,
    weapon: weapon({ damage: 9, cooldown: 1.05, range: 2, projectile: 'flame', projectileSpeed: 14, splash: 1.2, bonus: { light: 5 } }),
  }),
  corpsman: unit({
    id: 'corpsman', name: 'Corpsman', faction: 'lamplighter', role: 'support',
    blurb: 'Heals nearby troops. Throws flares that burn enemies and expose anything hiding.',
    cost: c(60, 60), roster: 2, buildTime: 24, hp: 70, speed: 2.8, ability: 'flare', heal: 7, requires: ['workshop'],
  }),
  longlight: unit({
    id: 'longlight', name: 'Longlight', faction: 'lamplighter', role: 'siege',
    blurb: 'Eight-wheeled coilgun. Outranges every emplacement but cannot hit what stands close.',
    cost: c(150, 100), roster: 3, buildTime: 34, hp: 150, armor: 1, armorClass: 'heavy', speed: 2.1, radius: 0.8, height: 1.5, sight: 10, machine: true, ability: 'skippingSlug',
    weapon: weapon({ damage: 38, cooldown: 3, range: 11, minRange: 3, windup: 0.35, projectile: 'shell', projectileSpeed: 11, splash: 1.7, bonus: { structure: 25 } }),
  }),
  kestrel: unit({
    id: 'kestrel', name: 'Kestrel', faction: 'lamplighter', role: 'air',
    blurb: 'Twin-rotor gunship. The searchlight under its nose finds hidden units.',
    cost: c(130, 90), roster: 2, buildTime: 30, hp: 135, armor: 1, speed: 4.4, radius: 0.7, height: 1, sight: 11, detect: 6, air: true, machine: true,
    weapon: weapon({ damage: 13, cooldown: 0.9, range: 5, projectile: 'missile', projectileSpeed: 16, bonus: { heavy: 5 }, hitsAir: true }),
  }),
  lighthouse: unit({
    id: 'lighthouse', name: 'Lighthouse', faction: 'lamplighter', role: 'capital',
    blurb: 'A tracked fortress carrying a beacon tower. Nothing hides anywhere near it.',
    cost: c(320, 240), roster: 6, buildTime: 58, hp: 580, armor: 3, armorClass: 'heavy', speed: 1.7, radius: 1.25, height: 3.4, sight: 12, detect: 9, machine: true,
    weapon: weapon({ damage: 30, cooldown: 1.4, range: 7.5, windup: 0.2, projectile: 'shell', projectileSpeed: 22, splash: 1.2, hitsAir: true }),
    ability: 'fullBeam', requires: ['workshop'],
  }),

  gnaw: unit({
    id: 'gnaw', name: 'Gnaw', faction: 'gloam', role: 'worker',
    blurb: 'Eats skyiron and regurgitates it into the nest. Also regurgitates the nest.',
    cost: c(50), buildTime: 12, hp: 42, speed: 2.9, radius: 0.42, height: 0.6,
    weapon: weapon({ damage: 5, cooldown: 1.2, range: 0.3 }),
  }),
  skitter: unit({
    id: 'skitter', name: 'Skitter', faction: 'gloam', role: 'line',
    blurb: 'Born two at a time. Fast, brittle, and never where you are looking.',
    cost: c(55), roster: 1, buildTime: 16, batch: 2, hp: 50, speed: 3.9, radius: 0.36, height: 0.5,
    weapon: weapon({ damage: 6, cooldown: 0.65, range: 0.3, windup: 0.1 }),
  }),
  quillback: unit({
    id: 'quillback', name: 'Quillback', faction: 'gloam', role: 'shock',
    blurb: 'Rolls into a ball and looses a fan of quills at anything on the ground or above it.',
    cost: c(80, 20), roster: 2, buildTime: 20, hp: 105, speed: 2.7, radius: 0.56, height: 0.9,
    weapon: weapon({ damage: 13, cooldown: 1, range: 5.2, windup: 0.3, projectile: 'quill', projectileSpeed: 20, hitsAir: true }),
  }),
  dirge: unit({
    id: 'dirge', name: 'Dirge', faction: 'gloam', role: 'support',
    blurb: 'Its hum knits shell back together and gives away hidden prey. Exhales a blinding shroud.',
    cost: c(60, 80), roster: 2, buildTime: 26, hp: 85, speed: 2.7, radius: 0.5, height: 1.3, detect: 7, ability: 'shroud', heal: 7, requires: ['marrow'],
  }),
  breaker: unit({
    id: 'breaker', name: 'Breaker', faction: 'gloam', role: 'siege',
    blurb: 'Wide as a doorway and built to go through one. Charges, then pounds structures flat.',
    cost: c(160, 90), roster: 3, buildTime: 34, hp: 310, armor: 2, armorClass: 'heavy', speed: 2.3, radius: 0.95, height: 1.3, ability: 'charge',
    weapon: weapon({ damage: 24, cooldown: 1.4, range: 0.5, windup: 0.25, splash: 1.1, bonus: { structure: 22 } }),
  }),
  duskwing: unit({
    id: 'duskwing', name: 'Duskwing', faction: 'gloam', role: 'air',
    blurb: 'Ash-moth the size of a skiff. Spits caustic dust over anything that bunches up.',
    cost: c(110, 80), roster: 2, buildTime: 28, hp: 115, speed: 4.6, radius: 0.65, height: 0.8, sight: 10, air: true,
    weapon: weapon({ damage: 12, cooldown: 0.95, range: 3.6, projectile: 'spit', projectileSpeed: 14, splash: 0.8, hitsAir: true }),
  }),
  hunger: unit({
    id: 'hunger', name: 'Old Hunger', faction: 'gloam', role: 'capital',
    blurb: 'Something ancient, plated and very long. Sheds live skitters as it walks.',
    cost: c(320, 220), roster: 6, buildTime: 56, hp: 760, armor: 3, armorClass: 'heavy', speed: 1.9, radius: 1.3, height: 2, sight: 10, ability: 'undertow',
    weapon: weapon({ damage: 40, cooldown: 1.5, range: 1.2, windup: 0.3, splash: 1.8 }),
    requires: ['marrow'],
  }),

  bearer: unit({
    id: 'bearer', name: 'Bearer', faction: 'keth', role: 'worker',
    blurb: 'A walking litter that carries ore, stone and the names of the dead.',
    cost: c(50), buildTime: 12, hp: 50, speed: 2.9, radius: 0.38, height: 1,
    weapon: weapon({ damage: 5, cooldown: 1.3, range: 0.4 }),
  }),
  glaive: unit({
    id: 'glaive', name: 'Glaive', faction: 'keth', role: 'line',
    blurb: 'Vanishes when still, then leaps four tiles onto its prey. The first cut lands hardest.',
    cost: c(105), roster: 2, buildTime: 25, hp: 163, armor: 1, speed: 3.1, radius: 0.45, height: 1.6,
    weapon: weapon({ damage: 17, cooldown: 1.1, range: 0.7, windup: 0.16, splash: 0.3 }),
  }),
  longbow: unit({
    id: 'longbow', name: 'Longbow', faction: 'keth', role: 'shock',
    blurb: 'Patient archer. One shaft, long range, and rarely a second one needed.',
    cost: c(105, 35), roster: 2, buildTime: 27, hp: 95, speed: 2.85, radius: 0.42, height: 1.6, sight: 10,
    weapon: weapon({ damage: 24, cooldown: 1.6, range: 6.5, windup: 0.3, projectile: 'arrow', projectileSpeed: 28, bonus: { heavy: 6 }, hitsAir: true }),
  }),
  caller: unit({
    id: 'caller', name: 'Beastcaller', faction: 'keth', role: 'support',
    blurb: 'Mends with smoke and song, and smells what hides. Casts a snare that pins prey in place.',
    cost: c(75, 80), roster: 2, buildTime: 28, hp: 90, speed: 2.85, radius: 0.42, height: 1.6, detect: 7, ability: 'snare', heal: 7, requires: ['reliquary'],
  }),
  harrow: unit({
    id: 'harrow', name: 'Harrow', faction: 'keth', role: 'siege',
    blurb: 'Walking bow of floating rings. Its bolt is heavy enough to fold a hull.',
    cost: c(170, 110), roster: 3, buildTime: 36, hp: 230, armor: 1, armorClass: 'heavy', speed: 2.6, radius: 0.85, height: 1.8, machine: true,
    weapon: weapon({ damage: 43, cooldown: 2.6, range: 9, minRange: 1.5, windup: 0.35, projectile: 'bolt', projectileSpeed: 26, splash: 1, bonus: { heavy: 20, structure: 22 } }),
  }),
  shrike: unit({
    id: 'shrike', name: 'Shrike', faction: 'keth', role: 'air',
    blurb: 'Bladed glider. Circles high, falls fast, leaves with something.',
    cost: c(140, 90), roster: 2, buildTime: 30, hp: 140, speed: 4.9, radius: 0.65, height: 0.8, sight: 11, air: true,
    weapon: weapon({ damage: 19, cooldown: 1.2, range: 3.8, projectile: 'blade', projectileSpeed: 22, hitsAir: true }),
  }),
  huntmaster: unit({
    id: 'huntmaster', name: 'Huntmaster', faction: 'keth', role: 'capital',
    blurb: 'Rides the last of the ridge-striders. Every trophy on the harness was somebody.',
    cost: c(330, 230), roster: 6, buildTime: 58, hp: 600, armor: 2, armorClass: 'heavy', speed: 2.4, radius: 1.15, height: 3.4, sight: 12,
    weapon: weapon({ damage: 41, cooldown: 1.45, range: 5.5, windup: 0.25, projectile: 'beam', projectileSpeed: 60, splash: 0.9, hitsAir: true }),
    requires: ['reliquary'], ability: 'namePrey',
  }),

  wirehound: unit({
    id: 'wirehound', name: 'Wirehound', faction: 'lamplighter', role: 'scout',
    blurb: 'Scrap dog that hears what hides. Every eight seconds it pings everything buried or invisible nearby.',
    cost: c(70, 15), buildTime: 18, hp: 95, speed: 4.6, radius: 0.42, height: 0.8, sight: 10, machine: true,
    weapon: weapon({ damage: 12, cooldown: 0.8, range: 0.4, windup: 0.12 }),
  }),
  dustrunner: unit({
    id: 'dustrunner', name: 'Dustrunner', faction: 'lamplighter', role: 'raider',
    blurb: 'One wheel, one rider, two nail guns. Never stops to shoot, and its dust hides whoever follows.',
    cost: c(90, 20), roster: 2, buildTime: 22, hp: 110, armor: 1, speed: 4.9, radius: 0.6, height: 1.5, machine: true,
    weapon: weapon({ damage: 6, cooldown: 0.45, range: 4, windup: 0.05, projectile: 'nail', projectileSpeed: 36 }),
  }),
  skyhook: unit({
    id: 'skyhook', name: 'Skyhook', faction: 'lamplighter', role: 'skyguard',
    blurb: 'Harpoon and winch. Flyers it hits are dragged to the ground, where anyone can reach them.',
    cost: c(85, 40), roster: 2, buildTime: 24, hp: 85, speed: 2.7, radius: 0.42, sight: 10,
    weapon: weapon({ damage: 17, cooldown: 1.5, range: 6.5, windup: 0.2, projectile: 'harpoon', projectileSpeed: 30, hitsAir: true }),
  }),
  jammer: unit({
    id: 'jammer', name: 'Jammer', faction: 'lamplighter', role: 'trick',
    blurb: 'Drones and static. Its zaps silence machines, and Blackout switches off everything in an area.',
    cost: c(80, 70), roster: 2, buildTime: 26, hp: 70, speed: 2.8, ability: 'blackout', requires: ['workshop'],
    weapon: weapon({ damage: 8, cooldown: 1.2, range: 5, projectile: 'zap', projectileSpeed: 60, bonus: { heavy: 4 }, hitsAir: true }),
  }),
  bulwark: unit({
    id: 'bulwark', name: 'Bulwark', faction: 'lamplighter', role: 'anchor',
    blurb: 'Three airlock doors on tracks. Keeps pushing whatever it meets until the load gets too heavy, or parks and unfolds into a wall.',
    cost: c(160, 60), roster: 3, buildTime: 34, hp: 420, armor: 3, armorClass: 'heavy', speed: 2, radius: 1.05, height: 1.6, machine: true, ability: 'openWide',
    weapon: weapon({ damage: 9, cooldown: 0.8, range: 0.5, windup: 0, splash: 1, bonus: { structure: 9 } }),
  }),
  slagbarge: unit({
    id: 'slagbarge', name: 'Slagbarge', faction: 'lamplighter', role: 'bomber',
    blurb: 'Flying foundry. Drops barrels of molten slag that keep burning. Do not stand under it when it dies.',
    cost: c(200, 160), roster: 4, buildTime: 42, hp: 300, armor: 2, armorClass: 'heavy', speed: 2.6, radius: 1.1, height: 1.2, sight: 10, air: true, machine: true, requires: ['workshop'],
    weapon: weapon({ damage: 30, cooldown: 2.6, range: 1.5, windup: 0.3, projectile: 'barrel', projectileSpeed: 5, splash: 1.5, bonus: { structure: 20 } }),
  }),

  blister: unit({
    id: 'blister', name: 'Blister', faction: 'gloam', role: 'raider',
    blurb: 'A sac of bile on short legs. Bursts on contact, and also when shot.',
    cost: c(45, 20), buildTime: 16, hp: 60, speed: 3.7, radius: 0.45, height: 0.8,
    weapon: weapon({ damage: 45, cooldown: 1, range: 0.3, windup: 0.1, splash: 1.9, bonus: { structure: 25, heavy: 15 } }),
  }),
  grasp: unit({
    id: 'grasp', name: 'Grasp', faction: 'gloam', role: 'scout',
    blurb: 'Waits under the sand, leaps on whatever passes and stays on, drinking. Its victim cannot shoot it off, but others can.',
    cost: c(60, 20), buildTime: 20, hp: 110, armor: 1, speed: 2.5, radius: 0.5, height: 0.6,
    weapon: weapon({ damage: 10, cooldown: 1, range: 0.5, windup: 0.15 }),
  }),
  tangle: unit({
    id: 'tangle', name: 'Tangle', faction: 'gloam', role: 'trick',
    blurb: 'A knot of worms that slows whatever it wraps. Cut it in half and there are two.',
    cost: c(65, 35), buildTime: 20, hp: 110, speed: 3, radius: 0.5, height: 0.6,
    weapon: weapon({ damage: 7, cooldown: 0.8, range: 0.4, windup: 0.12 }),
  }),
  gullet: unit({
    id: 'gullet', name: 'Gullet', faction: 'gloam', role: 'skyguard',
    blurb: 'Living mortar with two throats: a wide lob for the ground, a fast narrow stream for the sky.',
    cost: c(120, 60), roster: 3, buildTime: 30, hp: 190, armor: 1, armorClass: 'heavy', speed: 2.2, radius: 0.85, height: 1.3, sight: 10,
    weapon: weapon({ damage: 22, cooldown: 2.2, range: 8, minRange: 1.5, windup: 0.4, projectile: 'lob', projectileSpeed: 10, splash: 1.4, bonus: { structure: 12 }, hitsAir: true }),
    skyWeapon: weapon({ damage: 16, cooldown: 1, range: 7, windup: 0.25, projectile: 'spit', projectileSpeed: 24, hitsAir: true, hitsGround: false }),
  }),
  matron: unit({
    id: 'matron', name: 'Matron', faction: 'gloam', role: 'anchor',
    blurb: 'A hatchery on stilts. Drops live larvae on anything nearby, three times as fast when she settles down.',
    cost: c(170, 100), roster: 4, buildTime: 38, hp: 330, armor: 1, armorClass: 'heavy', speed: 2, radius: 0.95, height: 1.8, ability: 'nest', requires: ['marrow'],
    weapon: weapon({ damage: 5, cooldown: 3.6, range: 6.5, windup: 0.4 }),
  }),
  pall: unit({
    id: 'pall', name: 'Pall', faction: 'gloam', role: 'bomber',
    blurb: 'A drifting sheet of skin with barbs underneath. Wraps a soldier up and carries it away.',
    cost: c(180, 150), roster: 4, buildTime: 40, hp: 260, speed: 3, radius: 1, height: 0.8, sight: 10, air: true, ability: 'carryOff', requires: ['marrow'],
    weapon: weapon({ damage: 16, cooldown: 1.1, range: 1.4, windup: 0.25, splash: 1.1 }),
  }),
  larva: unit({
    id: 'larva', name: 'Larva', faction: 'gloam', role: 'spawn',
    blurb: 'Born angry. Does not last.',
    cost: c(0), roster: 0, buildTime: 1, hp: 22, speed: 4.2, radius: 0.24, height: 0.3, sight: 5,
    weapon: weapon({ damage: 5, cooldown: 0.7, range: 0.25, windup: 0.1 }),
  }),

  mote: unit({
    id: 'mote', name: 'Mote', faction: 'keth', role: 'scout',
    blurb: 'A bird of floating glass. Sees through sand and smoke below it.',
    cost: c(60, 30), buildTime: 18, hp: 50, speed: 5.4, radius: 0.35, height: 0.5, sight: 12, detect: 6, air: true, machine: true,
    weapon: weapon({ damage: 5, cooldown: 0.8, range: 3, projectile: 'blade', projectileSpeed: 20, hitsAir: true }),
  }),
  echo: unit({
    id: 'echo', name: 'Echo', faction: 'keth', role: 'raider',
    blurb: 'Duelist who steps out of the light twice more. Only one of the three is real.',
    cost: c(110, 40), roster: 2, buildTime: 27, hp: 145, speed: 3.5, radius: 0.42, height: 1.6, ability: 'divide',
    weapon: weapon({ damage: 15, cooldown: 0.6, range: 0.6, windup: 0.1 }),
  }),
  warden: unit({
    id: 'warden', name: 'Warden', faction: 'keth', role: 'anchor',
    blurb: 'Carries a wall of light. Pushes with it, or kneels and closes it over everyone nearby.',
    cost: c(110, 50), roster: 2, buildTime: 28, hp: 235, armor: 2, armorClass: 'heavy', speed: 2.6, radius: 0.5, height: 1.7, ability: 'dome', requires: ['reliquary'],
    weapon: weapon({ damage: 15, cooldown: 1.3, range: 0.7, windup: 0.2, splash: 0.5 }),
  }),
  lodestar: unit({
    id: 'lodestar', name: 'Lodestar', faction: 'keth', role: 'skyguard',
    blurb: 'Makes things heavy. Flyers fall out of the sky; everything else learns to walk slowly.',
    cost: c(95, 50), roster: 2, buildTime: 28, hp: 105, speed: 2.7, radius: 0.42, height: 1.7, sight: 10,
    weapon: weapon({ damage: 19, cooldown: 1.5, range: 5.5, windup: 0.3, projectile: 'pull', projectileSpeed: 80, hitsAir: true }),
  }),
  threshold: unit({
    id: 'threshold', name: 'Threshold', faction: 'keth', role: 'trick',
    blurb: 'A gate that walks. Opens a door to anywhere a hunter can see.',
    cost: c(150, 120), roster: 3, buildTime: 36, hp: 240, armor: 1, armorClass: 'heavy', speed: 2.2, radius: 0.9, height: 2, machine: true, ability: 'openDoor', requires: ['reliquary'],
  }),
  eclipse: unit({
    id: 'eclipse', name: 'Eclipse', faction: 'keth', role: 'bomber',
    blurb: 'A ring around a black disc. Its column grows heavier the longer it rests on one target.',
    cost: c(300, 250), roster: 6, buildTime: 50, hp: 320, armor: 2, armorClass: 'heavy', speed: 2.4, radius: 1.2, height: 1, sight: 11, air: true, machine: true, requires: ['reliquary'],
    weapon: weapon({ damage: 9, cooldown: 0.5, range: 3.6, windup: 0.05, projectile: 'pull', projectileSpeed: 80, hitsAir: true }),
  }),
  door: unit({
    id: 'door', name: 'Door', faction: 'keth', role: 'spawn',
    blurb: 'One end of an open Threshold. Shoot it to close both.',
    cost: c(0), roster: 0, buildTime: 1, hp: 250, speed: 0, radius: 0.7, height: 2, sight: 6, machine: true,
  }),
}

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  landing: building({
    id: 'landing', name: 'Landing Post', faction: 'lamplighter', role: 'hq',
    blurb: 'Dropped from orbit in one piece. Trains Sappers and takes in skyiron.',
    cost: c(400), roster: 14, buildTime: 70, hp: 1600, size: 5, height: 3.2, sight: 11, detect: 8, trains: ['sapper'],
  }),
  billet: building({
    id: 'billet', name: 'Billet', faction: 'lamplighter', role: 'housing',
    blurb: 'Bunks for eight. Raises the roster cap.',
    cost: c(100), roster: 8, buildTime: 20, hp: 420, size: 2, height: 1.4,
  }),
  muster: building({
    id: 'muster', name: 'Muster Hall', faction: 'lamplighter', role: 'barracks',
    blurb: 'Trains infantry.',
    cost: c(150), buildTime: 38, hp: 950, size: 3, height: 2.2, trains: ['linesman', 'torchbearer', 'corpsman'],
  }),
  pump: building({
    id: 'pump', name: 'Phosphor Pump', faction: 'lamplighter', role: 'collector',
    blurb: 'Built on a phosphor bloom. Draws a steady flow of phosphor.',
    cost: c(75), buildTime: 20, hp: 480, size: 3, height: 1.8, onVent: true,
  }),
  motorshed: building({
    id: 'motorshed', name: 'Motor Shed', faction: 'lamplighter', role: 'factory',
    blurb: 'Assembles vehicles and gunships.',
    cost: c(200, 80), buildTime: 45, hp: 1100, size: 4, height: 2.6, trains: ['longlight', 'kestrel', 'lighthouse'],
    researches: ['twinRacks', 'thickDoors'], requires: ['muster'],
  }),
  floodlamp: building({
    id: 'floodlamp', name: 'Floodlamp', faction: 'lamplighter', role: 'turret',
    blurb: 'Autogun under a bank of lamps. Exposes hidden units further out than anything else.',
    cost: c(110), buildTime: 24, hp: 420, size: 2, height: 3, sight: 10, detect: 10, requires: ['muster'],
    weapon: weapon({ damage: 13, cooldown: 0.75, range: 6.5, projectile: 'slug', projectileSpeed: 40, hitsAir: true }),
  }),
  workshop: building({
    id: 'workshop', name: 'Workshop', faction: 'lamplighter', role: 'lab',
    blurb: 'Researches weapons, plating and longer barrels.',
    cost: c(150, 60), buildTime: 34, hp: 700, size: 3, height: 1.9, requires: ['muster'],
    researches: ['lampArms1', 'lampArms2', 'lampPlate1', 'lampPlate2', 'longBarrels', 'whitePhosphor', 'throughShot'],
  }),

  hollow: building({
    id: 'hollow', name: 'Hollow', faction: 'gloam', role: 'hq',
    blurb: 'The mouth of the nest. Births Gnaws, and a free pair of skitters every 75 seconds.',
    cost: c(375), roster: 14, buildTime: 66, hp: 1500, size: 5, height: 2.6, sight: 11, detect: 7, trains: ['gnaw'],
  }),
  clutch: building({
    id: 'clutch', name: 'Clutch', faction: 'gloam', role: 'housing',
    blurb: 'A warm heap of eggs. Raises the roster cap.',
    cost: c(100), roster: 8, buildTime: 20, hp: 400, size: 2, height: 1.1,
  }),
  warren: building({
    id: 'warren', name: 'Warren', faction: 'gloam', role: 'barracks',
    blurb: 'Tunnels packed with the young. Births ground swarm.',
    cost: c(140), buildTime: 36, hp: 850, size: 3, height: 1.7, trains: ['skitter', 'quillback', 'dirge'],
  }),
  glowroot: building({
    id: 'glowroot', name: 'Glowroot', faction: 'gloam', role: 'collector',
    blurb: 'Rooted in a phosphor bloom. Drinks it slowly and shares.',
    cost: c(75), buildTime: 20, hp: 440, size: 3, height: 2.2, onVent: true,
  }),
  chasm: building({
    id: 'chasm', name: 'Chasm', faction: 'gloam', role: 'factory',
    blurb: 'A crack that goes down a long way. The large ones come up through it.',
    cost: c(190, 80), buildTime: 44, hp: 1000, size: 4, height: 1.9, trains: ['breaker', 'duskwing', 'hunger'],
    researches: ['sourBile'], requires: ['warren'],
  }),
  stalk: building({
    id: 'stalk', name: 'Spitter Stalk', faction: 'gloam', role: 'turret',
    blurb: 'Rooted, watchful and extremely sour.',
    cost: c(110), buildTime: 24, hp: 400, size: 2, height: 2.4, sight: 10, detect: 8, requires: ['warren'],
    weapon: weapon({ damage: 20, cooldown: 1.25, range: 6.5, projectile: 'spit', projectileSpeed: 16, splash: 0.7, hitsAir: true }),
  }),
  marrow: building({
    id: 'marrow', name: 'Marrow Pit', faction: 'gloam', role: 'lab',
    blurb: 'Old shells are ground down here, and better ones are planned.',
    cost: c(140, 60), buildTime: 34, hp: 650, size: 3, height: 1.4, requires: ['warren'],
    researches: ['gloamArms1', 'gloamArms2', 'gloamPlate1', 'gloamPlate2', 'litterSurge', 'quickBlood', 'hookedClaws', 'barbedQuills'],
  }),

  highcamp: building({
    id: 'highcamp', name: 'High Camp', faction: 'keth', role: 'hq',
    blurb: 'Seat of the hunt. Raises Bearers and takes in skyiron.',
    cost: c(400), roster: 16, buildTime: 70, hp: 1550, size: 5, height: 4, sight: 11, detect: 7, trains: ['bearer'],
  }),
  cairn: building({
    id: 'cairn', name: 'Cairn', faction: 'keth', role: 'housing',
    blurb: 'Stones for the fallen, shelter for the rest. Raises the roster cap.',
    cost: c(100), roster: 8, buildTime: 20, hp: 440, size: 2, height: 1.8,
  }),
  ring: building({
    id: 'ring', name: 'Proving Ring', faction: 'keth', role: 'barracks',
    blurb: 'Hunters who walk out of it are ready. Trains warriors.',
    cost: c(150), buildTime: 38, hp: 950, size: 3, height: 2.2, trains: ['glaive', 'longbow', 'caller'],
  }),
  still: building({
    id: 'still', name: 'Spirit Still', faction: 'keth', role: 'collector',
    blurb: 'Distils a phosphor bloom, one patient drop at a time.',
    cost: c(75), buildTime: 20, hp: 470, size: 3, height: 2.2, onVent: true,
  }),
  kennel: building({
    id: 'kennel', name: 'Kennel', faction: 'keth', role: 'factory',
    blurb: 'Beasts below, gliders above. Keep your hands inside the rail.',
    cost: c(210, 80), buildTime: 46, hp: 1050, size: 4, height: 2.8, trains: ['harrow', 'shrike', 'huntmaster'],
    researches: ['longRail'], requires: ['ring'],
  }),
  totem: building({
    id: 'totem', name: 'Watch Totem', faction: 'keth', role: 'turret',
    blurb: 'A carved eye on a pole. It blinks, then something dies.',
    cost: c(115), buildTime: 24, hp: 410, size: 2, height: 3.2, sight: 11, detect: 8, requires: ['ring'],
    weapon: weapon({ damage: 27, cooldown: 1.5, range: 7, projectile: 'beam', projectileSpeed: 60, hitsAir: true }),
  }),
  reliquary: building({
    id: 'reliquary', name: 'Reliquary', faction: 'keth', role: 'lab',
    blurb: 'Trophies are studied here before they are hung.',
    cost: c(150, 60), buildTime: 34, hp: 680, size: 3, height: 2.4, requires: ['ring'],
    researches: ['kethArms1', 'kethArms2', 'kethPlate1', 'kethPlate2', 'deepStillness', 'trophyRites', 'threadingNeedle'],
  }),
}

const upgrade = (id: UpgradeId, faction: FactionId, name: string, blurb: string, iron: number, phosphor: number, time: number, requires: UpgradeId | null = null): UpgradeDef =>
  ({ id, faction, name, blurb, cost: c(iron, phosphor), time, requires })

const ARMS = 'All units and emplacements deal 12% more damage.'
const PLATE = 'All units gain +1 armour.'

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  lampArms1: upgrade('lampArms1', 'lamplighter', 'Hot Loads', ARMS, 100, 80, 50),
  lampArms2: upgrade('lampArms2', 'lamplighter', 'Hot Loads II', ARMS, 160, 140, 70, 'lampArms1'),
  lampPlate1: upgrade('lampPlate1', 'lamplighter', 'Welded Plate', PLATE, 100, 80, 50),
  lampPlate2: upgrade('lampPlate2', 'lamplighter', 'Welded Plate II', PLATE, 160, 140, 70, 'lampPlate1'),
  longBarrels: upgrade('longBarrels', 'lamplighter', 'Long Barrels', 'Linesmen shoot one tile further.', 100, 80, 50),
  whitePhosphor: upgrade('whitePhosphor', 'lamplighter', 'White Phosphor', 'Torchbearers and Longlights leave targets burning.', 120, 100, 55),
  throughShot: upgrade('throughShot', 'lamplighter', 'Through-Shot', 'Every fourth Linesman slug passes through and hits the enemy behind.', 110, 90, 55),
  twinRacks: upgrade('twinRacks', 'lamplighter', 'Twin Racks', 'Kestrels fire two missiles at anything armoured.', 120, 100, 55),
  thickDoors: upgrade('thickDoors', 'lamplighter', 'Thick Doors', 'An open Bulwark takes 40% less from bile, bolts and arrows.', 100, 80, 50),
  gloamArms1: upgrade('gloamArms1', 'gloam', 'Serrated Edge', ARMS, 100, 80, 50),
  gloamArms2: upgrade('gloamArms2', 'gloam', 'Serrated Edge II', ARMS, 160, 140, 70, 'gloamArms1'),
  gloamPlate1: upgrade('gloamPlate1', 'gloam', 'Second Shell', PLATE, 100, 80, 50),
  gloamPlate2: upgrade('gloamPlate2', 'gloam', 'Second Shell II', PLATE, 160, 140, 70, 'gloamPlate1'),
  litterSurge: upgrade('litterSurge', 'gloam', 'Crowded Nest', 'Hollows and Warrens each hatch one more free skitter every 75 seconds.', 120, 80, 50),
  quickBlood: upgrade('quickBlood', 'gloam', 'Quick Blood', 'The fighting swarm moves 15% faster.', 100, 90, 55),
  hookedClaws: upgrade('hookedClaws', 'gloam', 'Hooked Claws', 'Up to six Skitters climb onto any big ground unit, where its own guns cannot reach them.', 120, 100, 55),
  barbedQuills: upgrade('barbedQuills', 'gloam', 'Barbed Quills', 'Quillback quills stay in and hurt their target with every step it walks.', 110, 90, 55),
  sourBile: upgrade('sourBile', 'gloam', 'Sour Bile', 'Bile eats armour for twice as long.', 100, 90, 50),
  kethArms1: upgrade('kethArms1', 'keth', 'Honed Edge', ARMS, 100, 80, 50),
  kethArms2: upgrade('kethArms2', 'keth', 'Honed Edge II', ARMS, 160, 140, 70, 'kethArms1'),
  kethPlate1: upgrade('kethPlate1', 'keth', 'Lacquered Bone', PLATE, 100, 80, 50),
  kethPlate2: upgrade('kethPlate2', 'keth', 'Lacquered Bone II', PLATE, 160, 140, 70, 'kethPlate1'),
  deepStillness: upgrade('deepStillness', 'keth', 'Deep Stillness', 'Hunters vanish twice as fast and ambushes deal 100% bonus damage.', 120, 100, 55),
  threadingNeedle: upgrade('threadingNeedle', 'keth', 'Threading Needle', 'A Longbow shot that kills flies on to the next enemy within three tiles.', 120, 100, 55),
  longRail: upgrade('longRail', 'keth', 'Long Rail', 'Harrow bolts keep going and hit whatever stands in line behind the target.', 120, 100, 55),
  trophyRites: upgrade('trophyRites', 'keth', 'Trophy Rites', 'Bounty for each kill is doubled.', 100, 70, 45),
}

const ability = (id: AbilityId, name: string, blurb: string, cooldown: number, a: Partial<AbilityDef> = {}): AbilityDef =>
  ({ id, name, blurb, cooldown, range: 0, radius: 0, duration: 0, warning: 0.5, targeted: true, requires: null, ...a })

export const ABILITIES: Record<AbilityId, AbilityDef> = {
  flare: ability('flare', 'Flare', 'Reveals hidden enemies in an area and burns whoever stays in it.', 26, { range: 9, radius: 5.5, duration: 14 }),
  skippingSlug: ability('skippingSlug', 'Skipping Slug', 'Charges for two seconds, then fires flat along the ground and hits everything in the line.', 24, { range: 14, radius: 0.7, warning: 2 }),
  fullBeam: ability('fullBeam', 'Full Beam', 'Sweeps the lamp across a wide arc. Gloam in the light burn, and hidden Keth stay visible for ten seconds.', 30, { range: 9, radius: 9, duration: 4 }),
  blackout: ability('blackout', 'Blackout', 'Switches off machines, shields, doors and snares for three seconds. Deafens Gloam: no healing, no hatching, half sight.', 32, { range: 7, radius: 3.5, duration: 3 }),
  openWide: ability('openWide', 'Open Wide', 'Parks and unfolds into a long wall that stops shots from the front. Move to fold it up again.', 4, { targeted: false, warning: 0.8 }),
  shroud: ability('shroud', 'Shroud', 'Fills an area with choking dust. Enemies inside attack 40% slower.', 28, { range: 8, radius: 4.5, duration: 11 }),
  charge: ability('charge', 'Charge', 'Double speed and half damage taken. Small things are thrown aside; the first big one takes a double hit, or a triple one if something is holding it.', 20, { duration: 2.6, targeted: false, warning: 0 }),
  undertow: ability('undertow', 'Undertow', 'Dives, and comes up under a spot up to ten tiles away. Swallows up to four small enemies; kill it within six seconds to free them.', 40, { range: 10, radius: 1.9, duration: 6, warning: 2 }),
  nest: ability('nest', 'Nest', 'Folds her legs and hatches three times as fast. Move to stand up again.', 4, { targeted: false, warning: 0.8 }),
  carryOff: ability('carryOff', 'Carry Off', 'Wraps one small enemy, flies it to where the Pall came from and drops it. Hurt the Pall to make it let go.', 24, { range: 6, radius: 1.3, duration: 4 }),
  snare: ability('snare', 'Snare', 'Pulls enemy ground units towards the middle and holds them there.', 26, { range: 8, radius: 2.8, duration: 2.5 }),
  namePrey: ability('namePrey', 'Name the Prey', 'Marks one enemy for twelve seconds. Hunters see it anywhere, deal 20% more damage to it and are paid extra for the kill.', 26, { range: 11, radius: 1.6, duration: 12, warning: 0 }),
  divide: ability('divide', 'Divide', 'Two copies made of light step out for eight seconds. They hit for a quarter.', 28, { duration: 8, targeted: false, warning: 0 }),
  dome: ability('dome', 'Dome', 'Kneels and raises a field of iron dust over everyone nearby for six seconds or 300 damage. Hunters shoot out, nothing shoots in.', 34, { radius: 3, duration: 6, targeted: false }),
  openDoor: ability('openDoor', 'Open', 'Opens a door to a spot you can see, up to 25 tiles away. Troops that walk in come out there. Either end can be shot.', 45, { range: 25, radius: 1.1, duration: 12, warning: 3 }),
}

export const FACTIONS: Record<FactionId, FactionDef> = {
  lamplighter: {
    id: 'lamplighter', name: 'Lamplighter Corps', short: 'Lamplighters', archetype: 'Human infantry and armour',
    creed: 'First in, lamps lit.',
    traits: ['Longest range and strongest siege guns', 'Sappers repair vehicles and structures', 'Searchlights and flares expose hidden enemies'],
    units: { worker: 'sapper', line: 'linesman', shock: 'torchbearer', support: 'corpsman', siege: 'longlight', air: 'kestrel', capital: 'lighthouse' },
    recruits: { scout: 'wirehound', raider: 'dustrunner', skyguard: 'skyhook', trick: 'jammer', anchor: 'bulwark', bomber: 'slagbarge' },
    buildings: { hq: 'landing', housing: 'billet', barracks: 'muster', collector: 'pump', factory: 'motorshed', turret: 'floodlamp', lab: 'workshop' },
    upgrades: ['lampArms1', 'lampPlate1', 'longBarrels', 'whitePhosphor', 'throughShot', 'twinRacks', 'thickDoors', 'lampArms2', 'lampPlate2'],
  },
  gloam: {
    id: 'gloam', name: 'The Gloam', short: 'Gloam', archetype: 'Burrowing swarm',
    creed: 'Everything above ground is borrowed.',
    traits: ['Cheap, fast and always more of them', 'Everything heals itself out of combat', 'Hollows hatch free skitters on a timer'],
    units: { worker: 'gnaw', line: 'skitter', shock: 'quillback', support: 'dirge', siege: 'breaker', air: 'duskwing', capital: 'hunger' },
    recruits: { scout: 'grasp', raider: 'blister', skyguard: 'gullet', trick: 'tangle', anchor: 'matron', bomber: 'pall' },
    buildings: { hq: 'hollow', housing: 'clutch', barracks: 'warren', collector: 'glowroot', factory: 'chasm', turret: 'stalk', lab: 'marrow' },
    upgrades: ['gloamArms1', 'litterSurge', 'gloamPlate1', 'quickBlood', 'hookedClaws', 'barbedQuills', 'sourBile', 'gloamArms2', 'gloamPlate2'],
  },
  keth: {
    id: 'keth', name: 'The Keth', short: 'Keth', archetype: 'Elite trophy hunters',
    creed: 'Be patient. Be nothing. Then be quick.',
    traits: ['Warriors vanish when they stand still', 'First strike from hiding hits far harder', 'Every kill pays a bounty in skyiron'],
    units: { worker: 'bearer', line: 'glaive', shock: 'longbow', support: 'caller', siege: 'harrow', air: 'shrike', capital: 'huntmaster' },
    recruits: { scout: 'mote', raider: 'echo', skyguard: 'lodestar', trick: 'threshold', anchor: 'warden', bomber: 'eclipse' },
    buildings: { hq: 'highcamp', housing: 'cairn', barracks: 'ring', collector: 'still', factory: 'kennel', turret: 'totem', lab: 'reliquary' },
    upgrades: ['kethArms1', 'trophyRites', 'kethPlate1', 'deepStillness', 'threadingNeedle', 'longRail', 'kethArms2', 'kethPlate2'],
  },
}

export const FACTION_IDS: FactionId[] = ['lamplighter', 'gloam', 'keth']

export const isUnitId = (id: string): id is UnitId => id in UNITS
export const isBuildingId = (id: string): id is BuildingId => id in BUILDINGS
