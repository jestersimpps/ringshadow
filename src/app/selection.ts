import type { Building, Entity, EntityId, PlayerId, ResourceNode, Unit, Vent } from '@sim/types'
import type { World } from '@sim/world'

const ROLE_ORDER = ['capital', 'support', 'siege', 'air', 'shock', 'line', 'spawn', 'worker']

export class Selection {
  readonly ids = new Set<EntityId>()
  readonly groups: EntityId[][] = Array.from({ length: 10 }, () => [])
  subgroup = 0

  constructor(private readonly world: World, private readonly player: PlayerId | null) {}

  get units(): Unit[] {
    return this.entities().filter((e): e is Unit => e.kind === 'unit')
  }

  get buildings(): Building[] {
    return this.entities().filter((e): e is Building => e.kind === 'building')
  }

  get resource(): ResourceNode | Vent | null {
    return this.entities().find((e): e is ResourceNode | Vent => e.kind === 'node' || e.kind === 'vent') ?? null
  }

  get ownUnits(): Unit[] {
    return this.units.filter((u) => u.owner === this.player)
  }

  get ownBuildings(): Building[] {
    return this.buildings.filter((b) => b.owner === this.player)
  }

  entities(): Entity[] {
    const list: Entity[] = []
    for (const id of this.ids) {
      const e = this.world.entity(id)
      if (e && !e.dead) list.push(e)
    }
    return list
  }

  types(): string[] {
    const units = this.units
    if (units.length) {
      return [...new Map(units.map((u) => [u.def.id, u.def])).values()].sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role)).map((d) => d.id)
    }
    return [...new Set(this.buildings.map((b) => b.def.id))]
  }

  lead(): Unit | Building | null {
    const types = this.types()
    const id = types[this.subgroup % Math.max(1, types.length)]
    return this.units.find((u) => u.def.id === id) ?? this.buildings.find((b) => b.def.id === id) ?? null
  }

  set(ids: Iterable<EntityId>): void {
    this.ids.clear()
    this.subgroup = 0
    for (const id of ids) this.ids.add(id)
  }

  toggle(ids: readonly EntityId[]): void {
    const all = ids.every((id) => this.ids.has(id))
    for (const id of ids) {
      if (all) this.ids.delete(id)
      else this.ids.add(id)
    }
    const units = this.units
    if (units.length) for (const b of this.buildings) this.ids.delete(b.id)
    const resource = this.resource
    if (resource && this.ids.size > 1) this.ids.delete(resource.id)
    this.subgroup = 0
  }

  prune(): void {
    for (const id of this.ids) {
      const e = this.world.entity(id)
      const lost = !e || e.dead || (e.kind === 'unit' && this.player !== null && !this.world.canSee(this.player, e))
      if (lost) this.ids.delete(id)
    }
  }

  assign(slot: number, add: boolean): void {
    const mine = [...this.ownUnits, ...this.ownBuildings].map((e) => e.id)
    this.groups[slot] = add ? [...new Set([...(this.groups[slot] as EntityId[]), ...mine])] : mine
  }

  recall(slot: number): boolean {
    const live = (this.groups[slot] as EntityId[]).filter((id) => {
      const e = this.world.entity(id)
      return e && !e.dead
    })
    this.groups[slot] = live
    if (live.length) this.set(live)
    return live.length > 0
  }

  groupOf(id: EntityId): number {
    return this.groups.findIndex((g) => g.includes(id))
  }
}
