import { describe, expect, it } from "vitest"
import { geneQuotes, noteLength, noteSegments, utf16 } from "./quotes"

const finding = (id: string, ...quotes: [number, number][]) => ({
  id,
  name: id,
  quotes: quotes.map(([start, end]) => ({ text: "", start, end })),
})
const words = (segments: ReturnType<typeof noteSegments>) =>
  segments.map((s) => (typeof s === "string" ? s : `[${s.words}:${s.terms.map((t) => t.id).join(",")}]`))

describe("noteSegments", () => {
  it("splits the note into text and quoted spans", () => {
    expect(words(noteSegments("tall and thin", [finding("a", [0, 4]), finding("b", [9, 13])]))).toEqual([
      "[tall:a]",
      " and ",
      "[thin:b]",
    ])
  })

  it("leaves a quote unmarked when it overlaps one that starts earlier", () => {
    expect(words(noteSegments("tall and thin", [finding("a", [0, 8]), finding("b", [5, 13])]))).toEqual([
      "[tall and:a]",
      " thin",
    ])
  })

  it("leaves a quote unmarked when it ends past the note", () => {
    expect(words(noteSegments("tall", [finding("a", [0, 99])]))).toEqual(["tall"])
  })

  it("counts offsets in code points, so an emoji is one", () => {
    expect(utf16("📝 Fever now.", 2)).toBe(3)
    expect(words(noteSegments("📝 Fever now.", [finding("a", [2, 7])]))).toEqual(["📝 ", "[Fever:a]", " now."])
  })

  it("puts two findings quoting the same range in one span", () => {
    expect(words(noteSegments("thin", [finding("a", [0, 4]), finding("b", [0, 4])]))).toEqual(["[thin:a,b]"])
  })

  it("keeps the whole note as text when there are no quotes", () => {
    expect(words(noteSegments("tall", [{ id: "a", name: "a" }, finding("b")]))).toEqual(["tall"])
  })
})

describe("noteLength", () => {
  it("counts an emoji as one character, as the API's 20,000 limit does", () => {
    expect(noteLength("📝 Fever")).toBe(7)
  })
})

describe("geneQuotes", () => {
  it("quotes each whole-word mention in code points, so it marks like a finding", () => {
    const text = "😀 A MECP2 change; MECP2X is another word. MECP2 again."
    expect(geneQuotes(text, "MECP2")).toEqual([
      { text: "MECP2", start: 4, end: 9 },
      { text: "MECP2", start: 42, end: 47 },
    ])
  })

  it("matches the symbol's case, so a gene named like a word marks no plain word", () => {
    expect(geneQuotes("Set the SET variant aside.", "SET")).toEqual([{ text: "SET", start: 8, end: 11 }])
  })
})
