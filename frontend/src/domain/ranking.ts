import type { Candidate } from "../api/types"

type Order = "ai" | "graph"

type Differential = {
  graph: Candidate[] | null
  ai: string[] | null
  pending: boolean
  aiUnavailable: string | null
  chosen: Order
}

export function differentialRows({ graph, ai, pending, aiUnavailable, chosen }: Differential) {
  const order: Order = aiUnavailable ? "graph" : chosen
  const aiRanks = pending || aiUnavailable ? null : ai
  const aiOrder = order === "ai" ? aiRanks : null
  const graphRows = graph ?? []
  const byId = new Map(graphRows.map((c) => [c.id, c]))
  const rows = aiOrder ? aiOrder.flatMap((id) => byId.get(id) ?? []) : graphRows
  const note: "ai" | "graph" | "pending" = order === "graph" ? "graph" : aiOrder !== null ? "ai" : "pending"
  const rankOf = (id: string) => ({
    ai: aiRanks?.includes(id) ? aiRanks.indexOf(id) + 1 : null,
    graph: graphRows.findIndex((c) => c.id === id) + 1,
  })
  return { order, rows, note, rankOf }
}
