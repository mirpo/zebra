import type { Relative } from "../api/types"

export type Kin = { relation: string; side: string; conditions: string[] }

const SIDED = new Set(["grandmother", "grandfather", "aunt", "uncle", "cousin"])

export function kin(family: Relative[]): Kin[] {
  const people = new Map<string, { relation: string; side: string; shared: Map<string, boolean> }>()
  for (const r of family) {
    const side = SIDED.has(r.relation) && r.side !== "unknown" ? r.side : ""
    const key = `${r.relation}/${side}`
    const person = people.get(key) ?? { relation: r.relation, side, shared: new Map<string, boolean>() }
    people.set(key, person)
    person.shared.set(r.condition, (person.shared.get(r.condition) ?? false) || r.same_as_patient)
  }
  return [...people.values()].map(({ relation, side, shared }) => ({
    relation,
    side,
    conditions: [...shared]
      .filter(([condition, same]) => condition || same)
      .map(([condition, same]) =>
        same ? (condition ? `${condition} (like the patient)` : "like the patient") : condition,
      ),
  }))
}
