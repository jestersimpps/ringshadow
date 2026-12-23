export type FactionId = 'lamplighter' | 'gloam' | 'keth'
export type ArmorClass = 'light' | 'heavy' | 'structure'
export type PlayerId = number
export type EntityId = number

export type CoreRole = 'worker' | 'line' | 'shock' | 'support' | 'siege' | 'air' | 'capital'
export type RecruitRole = 'scout' | 'raider' | 'skyguard' | 'trick' | 'anchor' | 'bomber'
export type UnitRole = CoreRole | RecruitRole | 'spawn'
export type BuildingRole = 'hq' | 'housing' | 'barracks' | 'collector' | 'factory' | 'turret' | 'lab'

export type UnitId =
  | 'sapper' | 'linesman' | 'torchbearer' | 'corpsman' | 'longlight' | 'kestrel' | 'lighthouse'
  | 'gnaw' | 'skitter' | 'quillback' | 'dirge' | 'breaker' | 'duskwing' | 'hunger'
  | 'bearer' | 'glaive' | 'longbow' | 'caller' | 'harrow' | 'shrike' | 'huntmaster'
  | 'wirehound' | 'dustrunner' | 'skyhook' | 'jammer' | 'bulwark' | 'slagbarge'
  | 'blister' | 'grasp' | 'tangle' | 'gullet' | 'matron' | 'pall'
  | 'mote' | 'echo' | 'warden' | 'lodestar' | 'threshold' | 'eclipse'
  | 'larva' | 'door'

export type BuildingId =
  | 'landing' | 'billet' | 'muster' | 'pump' | 'motorshed' | 'floodlamp' | 'workshop'
  | 'hollow' | 'clutch' | 'warren' | 'glowroot' | 'chasm' | 'stalk' | 'marrow'
  | 'highcamp' | 'cairn' | 'ring' | 'still' | 'kennel' | 'totem' | 'reliquary'

export type UpgradeId =
  | 'lampArms1' | 'lampArms2' | 'lampPlate1' | 'lampPlate2' | 'longBarrels' | 'whitePhosphor' | 'throughShot' | 'twinRacks' | 'thickDoors'
  | 'gloamArms1' | 'gloamArms2' | 'gloamPlate1' | 'gloamPlate2' | 'litterSurge' | 'quickBlood' | 'hookedClaws' | 'barbedQuills' | 'sourBile'
  | 'kethArms1' | 'kethArms2' | 'kethPlate1' | 'kethPlate2' | 'deepStillness' | 'trophyRites' | 'threadingNeedle' | 'longRail'

export type AbilityId =
  | 'flare' | 'skippingSlug' | 'fullBeam' | 'blackout' | 'openWide'
  | 'shroud' | 'charge' | 'undertow' | 'nest' | 'carryOff'
  | 'snare' | 'namePrey' | 'divide' | 'dome' | 'openDoor'

export type ProjectileKind =
  | 'slug' | 'flame' | 'shell' | 'missile' | 'quill' | 'spit' | 'arrow' | 'bolt' | 'beam' | 'blade'
  | 'nail' | 'harpoon' | 'zap' | 'barrel' | 'lob' | 'pull'

export interface Vec2 {
  x: number
  y: number
}

export interface Cost {
  iron: number
  phosphor: number
}

export interface WeaponDef {
  damage: number
  cooldown: number
  range: number
  minRange: number
  windup: number
  projectile: ProjectileKind | null
  projectileSpeed: number
  splash: number
  bonus: Partial<Record<ArmorClass, number>>
  hitsAir: boolean
  hitsGround: boolean
}

export interface UnitDef {
  kind: 'unit'
  id: UnitId
  name: string
  faction: FactionId
  role: UnitRole
  blurb: string
  cost: Cost
  roster: number
  buildTime: number
  batch: number
  hp: number
  armor: number
  armorClass: ArmorClass
  speed: number
  radius: number
  height: number
  sight: number
  detect: number
  air: boolean
  machine: boolean
  weapon: WeaponDef | null
  skyWeapon: WeaponDef | null
  ability: AbilityId | null
  heal: number
  requires: BuildingId[]
}

export interface BuildingDef {
  kind: 'building'
  id: BuildingId
  name: string
  faction: FactionId
  role: BuildingRole
  blurb: string
  cost: Cost
  roster: number
  buildTime: number
  hp: number
  armor: number
  size: number
  height: number
  sight: number
  detect: number
  weapon: WeaponDef | null
  trains: UnitId[]
  researches: UpgradeId[]
  requires: BuildingId[]
  onVent: boolean
}

export interface UpgradeDef {
  id: UpgradeId
  name: string
  faction: FactionId
  blurb: string
  cost: Cost
  time: number
  requires: UpgradeId | null
}

export interface AbilityDef {
  id: AbilityId
  name: string
  blurb: string
  cooldown: number
  range: number
  radius: number
  duration: number
  warning: number
  targeted: boolean
  requires: UpgradeId | null
}

export interface FactionDef {
  id: FactionId
  name: string
  short: string
  archetype: string
  creed: string
  traits: string[]
  units: Record<CoreRole, UnitId>
  recruits: Record<RecruitRole, UnitId>
  buildings: Record<BuildingRole, BuildingId>
  upgrades: UpgradeId[]
}

export type OrderKind =
  | 'move' | 'attackMove' | 'patrol' | 'attack' | 'gather' | 'return'
  | 'place' | 'construct' | 'repair' | 'hold' | 'cast' | 'follow'

export interface Order {
  kind: OrderKind
  x: number
  y: number
  goalX: number
  goalY: number
  targetId: EntityId
  building: BuildingId | null
  ability: AbilityId | null
}

export type Command =
  | { kind: 'move'; units: EntityId[]; x: number; y: number; queue: boolean }
  | { kind: 'attackMove'; units: EntityId[]; x: number; y: number; queue: boolean }
  | { kind: 'patrol'; units: EntityId[]; x: number; y: number; queue: boolean }
  | { kind: 'smart'; units: EntityId[]; targetId: EntityId; queue: boolean }
  | { kind: 'attack'; units: EntityId[]; targetId: EntityId; queue: boolean }
  | { kind: 'stop'; units: EntityId[] }
  | { kind: 'hold'; units: EntityId[] }
  | { kind: 'place'; units: EntityId[]; building: BuildingId; x: number; y: number; queue: boolean }
  | { kind: 'cast'; units: EntityId[]; ability: AbilityId; x: number; y: number; queue: boolean }
  | { kind: 'train'; building: EntityId; unit: UnitId }
  | { kind: 'research'; building: EntityId; upgrade: UpgradeId }
  | { kind: 'cancel'; building: EntityId; index: number }
  | { kind: 'rally'; buildings: EntityId[]; x: number; y: number; targetId: EntityId }
  | { kind: 'surrender' }

export interface QueueItem {
  kind: 'unit' | 'upgrade'
  id: UnitId | UpgradeId
  time: number
  total: number
}

export type Stance = 'none' | 'open' | 'nest' | 'dome' | 'aiming' | 'under'

export interface Meal {
  id: UnitId
  owner: PlayerId
}

export interface Status {
  offUntil: number
  gunsUntil: number
  holds: number
  holdEnd: number
  shovedAt: number
  drive: number
  load: number
  pressedUntil: number
  pressedFrom: number
  slowTo: number
  corrosion: number
  corrosionUntil: number
  quilledUntil: number
  groundUntil: number
  grounded: boolean
  deafUntil: number
  namedUntil: number
  namedBy: PlayerId
  grip: EntityId
  gripUntil: number
  gripHp: number
  grippedBy: EntityId
  lifted: boolean
  stance: Stance
  stanceFrom: number
  stanceUntil: number
  shell: number
  leapUntil: number
  rammed: boolean
  pulseAt: number
  focus: number
  focusId: EntityId
  fadesAt: number
  faint: boolean
  free: boolean
  split: boolean
  veiled: boolean
  link: EntityId
  passed: number
  meal: Meal[]
  mealUntil: number
}

export type UnitAction = 'idle' | 'move' | 'attack' | 'gather' | 'build'

export interface Unit {
  kind: 'unit'
  id: EntityId
  def: UnitDef
  owner: PlayerId
  x: number
  y: number
  px: number
  py: number
  facing: number
  pfacing: number
  hp: number
  maxHp: number
  dead: boolean
  orders: Order[]
  hold: boolean
  action: UnitAction
  target: EntityId
  cooldown: number
  windup: number
  attackSeq: number
  abilityReady: number
  boostUntil: number
  braceUntil: number
  rootUntil: number
  slowUntil: number
  burnUntil: number
  stillFor: number
  hidden: boolean
  cargo: number
  work: number
  nodeId: EntityId
  guardX: number
  guardY: number
  wayX: number
  wayY: number
  wayAt: number
  stuck: number
  moved: number
  kills: number
  spawnAt: number
  lastHit: number
  seen: number
  rides: EntityId
  seat: number
  lampFrom: number
  lampAngle: number
  exposedUntil: number
  status: Status
}

export interface Building {
  kind: 'building'
  id: EntityId
  def: BuildingDef
  owner: PlayerId
  x: number
  y: number
  facing: number
  hp: number
  maxHp: number
  dead: boolean
  progress: number
  queue: QueueItem[]
  rallyX: number
  rallyY: number
  rallyTarget: EntityId
  hasRally: boolean
  target: EntityId
  cooldown: number
  windup: number
  attackSeq: number
  ventId: EntityId
  lastHit: number
  seen: number
  builders: number
  offUntil: number
}

export interface ResourceNode {
  kind: 'node'
  id: EntityId
  x: number
  y: number
  amount: number
  total: number
  miners: number
  variant: number
  dead: boolean
}

export interface Vent {
  kind: 'vent'
  id: EntityId
  x: number
  y: number
  buildingId: EntityId
  dead: boolean
}

export type Combatant = Unit | Building
export type Entity = Unit | Building | ResourceNode | Vent

export interface Projectile {
  id: number
  kind: ProjectileKind
  owner: PlayerId
  sourceId: EntityId
  targetId: EntityId
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
  tx: number
  ty: number
  tz: number
  t: number
  duration: number
  damage: number
  splash: number
  bonus: Partial<Record<ArmorClass, number>>
  slows: boolean
  burns: boolean
  pierces: boolean
  ambush: boolean
  from: UnitId | BuildingId
}

export interface Blow {
  cause: ProjectileKind | 'bite' | 'burn' | 'burst' | null
  fromX: number
  fromY: number
  by?: UnitId | BuildingId
}

export interface Zone {
  id: number
  kind: 'flare' | 'shroud' | 'snare' | 'slag' | 'dust'
  owner: PlayerId
  x: number
  y: number
  radius: number
  born: number
  until: number
}

export interface Omen {
  id: number
  ability: AbilityId
  owner: PlayerId
  sourceId: EntityId
  fromX: number
  fromY: number
  x: number
  y: number
  radius: number
  born: number
  lands: number
}

export interface Ghost {
  id: EntityId
  def: BuildingDef
  owner: PlayerId
  x: number
  y: number
  facing: number
}

export interface PlayerStats {
  ironMined: number
  phosphorMined: number
  bounty: number
  unitsBuilt: number
  unitsLost: number
  unitsKilled: number
  buildingsLost: number
  buildingsRazed: number
  history: number[]
}

export interface Player {
  id: PlayerId
  faction: FactionId
  name: string
  iron: number
  phosphor: number
  rosterUsed: number
  rosterCap: number
  upgrades: Set<UpgradeId>
  researching: Set<UpgradeId>
  built: Map<BuildingId, number>
  visible: Uint8Array
  explored: Uint8Array
  ghosts: Map<EntityId, Ghost>
  alive: boolean
  incomeRate: number
  startX: number
  startY: number
  stats: PlayerStats
}

export type SimEvent =
  | { kind: 'fire'; sourceId: EntityId; projectile: ProjectileKind | null; x: number; y: number; z: number; tx: number; ty: number; tz: number; heavy: boolean }
  | { kind: 'impact'; projectile: ProjectileKind | null; sourceId: EntityId; targetId: EntityId; x: number; y: number; z: number; splash: number; fromX: number; fromY: number; by: UnitId | BuildingId }
  | { kind: 'death'; id: EntityId; defId: UnitId | BuildingId; isBuilding: boolean; owner: PlayerId; x: number; y: number; facing: number; air: boolean; size: number; blow: Blow }
  | { kind: 'spawned'; freedFrom?: { x: number; y: number }; id: EntityId; owner: PlayerId; x: number; y: number }
  | { kind: 'buildingDone'; id: EntityId; owner: PlayerId; x: number; y: number }
  | { kind: 'buildingPlaced'; id: EntityId; owner: PlayerId; x: number; y: number }
  | { kind: 'researched'; owner: PlayerId; upgrade: UpgradeId }
  | { kind: 'cast'; ability: AbilityId; owner: PlayerId; x: number; y: number; radius: number }
  | { kind: 'underAttack'; owner: PlayerId; x: number; y: number; building: boolean }
  | { kind: 'denied'; owner: PlayerId; reason: DenyReason }
  | { kind: 'bounty'; owner: PlayerId; x: number; y: number; amount: number }
  | { kind: 'litter'; owner: PlayerId; x: number; y: number }
  | { kind: 'mined'; id: EntityId; x: number; y: number }
  | { kind: 'ambush'; x: number; y: number }
  | { kind: 'lands'; ability: AbilityId; owner: PlayerId; sourceId: EntityId; fromX: number; fromY: number; x: number; y: number; radius: number }
  | { kind: 'burst'; id: EntityId; owner: PlayerId; x: number; y: number; radius: number; fire: boolean }
  | { kind: 'ping'; owner: PlayerId; x: number; y: number; radius: number }
  | { kind: 'swallowed'; sourceId: EntityId; facing: number; slot: number; id: EntityId; defId: UnitId; owner: PlayerId; x: number; y: number }
  | { kind: 'vanished'; id: EntityId; defId: UnitId; owner: PlayerId; x: number; y: number; facing: number }
  | { kind: 'passed'; id: EntityId; owner: PlayerId; fromX: number; fromY: number; x: number; y: number }
  | { kind: 'domeBroken'; owner: PlayerId; x: number; y: number }
  | { kind: 'eliminated'; owner: PlayerId }

export type DenyReason = 'iron' | 'phosphor' | 'roster' | 'placement' | 'requires' | 'queue' | 'cooldown'
