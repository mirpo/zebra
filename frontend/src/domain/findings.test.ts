import { describe, expect, it } from "vitest"
import type { Extracted } from "../api/types"
import { findingsOf, isOff, offTerms, setAnswer, switchOn } from "./findings"

const term = (id: string) => ({ id, name: id })
const extracted: Extracted = {
  present: [term("HP:1"), term("HP:2")],
  absent: [term("HP:2"), term("HP:3")],
  genes: ["FBN1"],
  unmapped: [],
  valid: true,
  seconds: 0,
}

describe("findingsOf", () => {
  it("adds a yes as present and a no as absent, and ignores a skip", () => {
    const answers = [
      { id: "HP:7", name: "a", answer: "yes" as const },
      { id: "HP:8", name: "b", answer: "no" as const },
      { id: "HP:9", name: "c", answer: "skip" as const },
    ]
    expect(findingsOf(extracted, [], answers)).toEqual({
      present: ["HP:1", "HP:2", "HP:7"],
      absent: ["HP:2", "HP:3", "HP:8"],
      genes: ["FBN1"],
    })
  })

  it("drops a gene its gene:symbol key turns off, and names it in the off terms by symbol", () => {
    const off = ["gene:FBN1", "present:HP:1"]
    const findings = findingsOf(extracted, off, [])
    expect(findings.genes).toEqual([])
    expect(offTerms(off, findings)).toEqual(["FBN1", "HP:1"])
  })

  it("drops an answer its answer:id key turns off, and leaves the note's row with the same term on", () => {
    const answers = [
      { id: "HP:1", name: "a", answer: "yes" as const },
      { id: "HP:8", name: "b", answer: "no" as const },
    ]
    const findings = findingsOf(extracted, ["answer:HP:1", "answer:HP:8"], answers)
    expect(findings.present).toEqual(["HP:1", "HP:2"])
    expect(findings.absent).toEqual(["HP:2", "HP:3"])
    expect(findingsOf(extracted, ["present:HP:1"], answers).present).toEqual(["HP:2", "HP:1"])
  })

  it("drops only the row a status:id key turns off", () => {
    const findings = findingsOf(extracted, ["present:HP:2"], [])
    expect(findings.present).toEqual(["HP:1"])
    expect(findings.absent).toEqual(["HP:2", "HP:3"])
  })

  it("drops a term from both lists when both its keys are off", () => {
    const findings = findingsOf(extracted, ["present:HP:2", "absent:HP:2"], [])
    expect(findings.present).toEqual(["HP:1"])
    expect(findings.absent).toEqual(["HP:3"])
  })
})

describe("switchOn", () => {
  it("removes the row's key", () => {
    expect(switchOn(["present:HP:2", "absent:HP:3"], "present:HP:2")).toEqual(["absent:HP:3"])
  })

  it("keeps the other row of the same term off", () => {
    const offIds = switchOn(["present:HP:2", "absent:HP:2"], "present:HP:2")
    expect(offIds).toEqual(["absent:HP:2"])
    expect(isOff(offIds, "present", "HP:2")).toBe(false)
    expect(isOff(offIds, "absent", "HP:2")).toBe(true)
  })
})

describe("setAnswer", () => {
  const first = [{ id: "HP:7", name: "a", answer: "yes" as const }]

  it("replaces an earlier answer to the same question", () => {
    expect(setAnswer(first, { id: "HP:7", name: "a" }, "no")).toEqual([{ id: "HP:7", name: "a", answer: "no" }])
  })

  it("removes the answer on undo", () => {
    expect(setAnswer(first, { id: "HP:7", name: "a" }, null)).toEqual([])
  })
})
