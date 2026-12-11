import { describe, expect, it } from "vitest"
import { requestsFor } from "./client"

describe("requestsFor", () => {
  it("sends genes only to rerank and includes every handled question in the next question request", () => {
    const answers = [
      { id: "HP:7", name: "a", answer: "yes" as const },
      { id: "HP:9", name: "c", answer: "skip" as const },
    ]
    const findings = { present: ["HP:1", "HP:7"], absent: ["HP:3"], genes: ["FBN1"] }
    const requests = requestsFor({ text: "note", findings, offIds: [], diseaseIds: ["OMIM:1"], answers })
    expect(requests.rerank).toEqual({
      text: "note",
      present: ["HP:1", "HP:7"],
      absent: ["HP:3"],
      off: [],
      disease_ids: ["OMIM:1"],
      patient: null,
      genes: ["FBN1"],
    })
    expect(requests.question).toEqual({
      present: findings.present,
      absent: findings.absent,
      disease_ids: ["OMIM:1"],
      asked: ["HP:7", "HP:9"],
    })
  })

  it("names the switched-off findings for rerank, unless an answer turned the finding back on", () => {
    const findings = { present: ["HP:7"], absent: [], genes: [] }
    const offIds = ["present:HP:5", "absent:HP:6", "present:HP:7"]
    const requests = requestsFor({ text: "note", findings, offIds, diseaseIds: ["OMIM:1"], answers: [] })
    expect(requests.rerank.off).toEqual(["HP:5", "HP:6"])
  })

  it("gives rerank the patient card read from the note", () => {
    const patient = {
      quote: "",
      age_years: 61,
      sex: "female" as const,
      onset_age_years: 30,
      consanguinity: "unknown" as const,
    }
    const findings = { present: [], absent: [], genes: [] }
    const requests = requestsFor({ text: "note", findings, offIds: [], diseaseIds: ["OMIM:1"], answers: [], patient })
    expect(requests.rerank.patient).toEqual(patient)
  })
})
