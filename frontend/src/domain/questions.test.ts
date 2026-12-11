import { describe, expect, it } from "vitest"
import { currentIndex, nextOpenQuestion, questionSlots } from "./questions"

const questions = ["a", "b", "c", "d"].map((id) => ({ id }))

describe("nextOpenQuestion", () => {
  it("moves to the next question after an answer", () => {
    expect(nextOpenQuestion(questions, 0, {})).toBe("b")
  })

  it("passes over answered questions", () => {
    expect(nextOpenQuestion(questions, 0, { b: "yes", c: "skip" })).toBe("d")
  })

  it("wraps to the start", () => {
    expect(nextOpenQuestion(questions, 3, { b: "no" })).toBe("a")
  })

  it("is null when every other question is answered", () => {
    expect(nextOpenQuestion(questions, 1, { a: "yes", c: "no", d: "skip" })).toBeNull()
  })
})

const asked = (id: string) => ({ id, name: id, carriers: 3 })

describe("questionSlots", () => {
  it("keeps a handled question the list no longer has, ahead of the open ones", () => {
    const slots = questionSlots([asked("b"), asked("c")], [{ id: "a", name: "A", answer: "yes" }])
    expect(slots.map((q) => q.id)).toEqual(["a", "b", "c"])
    expect(slots[0]).toEqual({ id: "a", name: "A" })
  })

  it("shows a handled question once, from its answer, when the list still has it", () => {
    const slots = questionSlots([asked("a"), asked("b")], [{ id: "b", name: "b", answer: "skip" }])
    expect(slots).toEqual([{ id: "b", name: "b" }, asked("a")])
  })

  it("keeps an undone question open, in its place, while the list still leaves it out", () => {
    const shown = ["a", "b", "c", "d", "e"].map(asked)
    const slots = questionSlots(["b", "c", "d", "e"].map(asked), [], shown)
    expect(slots).toEqual(shown)
  })

  it("lets a new list replace an undone question, up to five slots", () => {
    const shown = ["a", "b", "c", "d", "e"].map(asked)
    const slots = questionSlots(["b", "c", "d", "e", "f"].map(asked), [], shown)
    expect(slots.map((q) => q.id)).toEqual(["b", "c", "d", "e", "f"])
  })

  it("leaves no slot for an open question once five are handled", () => {
    const answers = ["a", "b", "c", "d", "e"].map((id) => ({ id, name: id, answer: "yes" as const }))
    const slots = questionSlots([asked("f")], answers)
    expect(slots.map((q) => q.id)).toEqual(["a", "b", "c", "d", "e"])
  })
})

describe("currentIndex", () => {
  const slots = [asked("a"), asked("b"), asked("c")]

  it("follows the current question by id", () => {
    expect(currentIndex(slots, "c", {})).toBe(2)
  })

  it("starts on the first open question", () => {
    expect(currentIndex(slots, null, { a: "yes" })).toBe(1)
  })

  it("falls back to the first open question when the current one is gone", () => {
    expect(currentIndex(slots, "z", { a: "no", b: "skip" })).toBe(2)
  })

  it("shows the first question when every one is handled", () => {
    expect(currentIndex(slots, null, { a: "no", b: "skip", c: "yes" })).toBe(0)
  })
})
