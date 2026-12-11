import { describe, expect, it } from "vitest"
import { kin } from "./family"

describe("kin", () => {
  it("says a relative has the patient's problem when the note names no condition", () => {
    const sister = {
      quote: "",
      relation: "sister",
      side: "unknown",
      condition: "",
      same_as_patient: true,
      age_years: null,
    } as const
    expect(kin([sister])).toEqual([{ relation: "sister", side: "", conditions: ["like the patient"] }])
  })

  it("lists a condition once, marked as shared if any mention shares it", () => {
    const mother = { quote: "", relation: "mother", side: "unknown", age_years: null } as const
    const plain = { ...mother, condition: "migraines", same_as_patient: false }
    const shared = { ...mother, condition: "migraines", same_as_patient: true }
    for (const family of [
      [plain, shared],
      [shared, plain],
    ]) {
      expect(kin(family)[0]?.conditions).toEqual(["migraines (like the patient)"])
    }
  })
})
