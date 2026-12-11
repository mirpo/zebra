import { describe, expect, it } from "vitest"
import type { Candidate } from "../api/types"
import { differentialRows } from "./ranking"

const candidate = (id: string): Candidate => ({ id, name: id, score: 1, matched: [], hallmarks: [], genes: [] })
const graph = ["a", "b", "c"].map(candidate)
const ai = ["c", "a", "b"]
const base = { graph, ai, pending: false, aiUnavailable: null, chosen: "ai" as const }
const ids = (rows: Candidate[]) => rows.map((c) => c.id)

describe("differentialRows", () => {
  it("shows MedGemma's order on its tab", () => {
    const view = differentialRows(base)
    expect(ids(view.rows)).toEqual(["c", "a", "b"])
    expect(view.note).toBe("ai")
  })

  it("shows the graph order on the graph tab", () => {
    const view = differentialRows({ ...base, chosen: "graph" })
    expect(ids(view.rows)).toEqual(["a", "b", "c"])
    expect(view.note).toBe("graph")
  })

  it("shows the graph order while MedGemma's is pending", () => {
    const view = differentialRows({ ...base, pending: true })
    expect(view.order).toBe("ai")
    expect(ids(view.rows)).toEqual(["a", "b", "c"])
    expect(view.note).toBe("pending")
  })

  it("switches to the graph tab when MedGemma is unavailable", () => {
    const view = differentialRows({ ...base, aiUnavailable: "down" })
    expect(view.order).toBe("graph")
    expect(ids(view.rows)).toEqual(["a", "b", "c"])
  })

  it("drops an id MedGemma returns that the graph doesn't have", () => {
    expect(ids(differentialRows({ ...base, ai: ["z", "b"] }).rows)).toEqual(["b"])
  })

  it("has no rows before the graph ranking arrives", () => {
    expect(differentialRows({ ...base, graph: null }).rows).toEqual([])
  })
})

describe("rankOf", () => {
  it("gives the graph and MedGemma rank of a row", () => {
    expect(differentialRows(base).rankOf("a")).toEqual({ ai: 2, graph: 1 })
  })

  it("hides MedGemma's rank while pending or unavailable", () => {
    expect(differentialRows({ ...base, pending: true }).rankOf("a")).toEqual({ ai: null, graph: 1 })
    expect(differentialRows({ ...base, aiUnavailable: "down" }).rankOf("a")).toEqual({ ai: null, graph: 1 })
  })

  it("has no MedGemma rank for a disease missing from its order", () => {
    expect(differentialRows({ ...base, ai: ["a"] }).rankOf("c")).toEqual({ ai: null, graph: 3 })
  })
})
