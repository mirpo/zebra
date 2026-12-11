import type { Term } from "../api/types"

export type Finding = Term & { evidence?: string }

type Span = { start: number; end: number; terms: Finding[] }
type Segment = string | (Span & { words: string })

export const utf16 = (text: string, codePoint: number) => Array.from(text).slice(0, codePoint).join("").length

export const noteLength = (text: string) => Array.from(text).length

export const NOTE_LIMIT = 20_000

export const canAnalyse = (value: string, reading: boolean) =>
  value.trim() !== "" && !reading && (value.length <= NOTE_LIMIT || noteLength(value) <= NOTE_LIMIT)

function spansOf(text: string, findings: Finding[]): Span[] {
  const length = noteLength(text)
  const all = findings
    .flatMap((term) => (term.quotes ?? []).map((q) => ({ ...q, term })))
    .filter((q) => q.start >= 0 && q.end <= length && q.start < q.end)
    .map(({ start, end, term }) => ({ start: utf16(text, start), end: utf16(text, end), term }))
    .sort((a, b) => a.start - b.start)
  const kept: Span[] = []
  for (const { start, end, term } of all) {
    const last = kept.at(-1)
    if (last && start === last.start && end === last.end) {
      last.terms.push(term)
    } else if (!last || start >= last.end) {
      kept.push({ start, end, terms: [term] })
    }
  }
  return kept
}

export function noteSegments(text: string, findings: Finding[]): Segment[] {
  const segments: Segment[] = []
  let at = 0
  for (const span of spansOf(text, findings)) {
    if (span.start > at) {
      segments.push(text.slice(at, span.start))
    }
    segments.push({ ...span, words: text.slice(span.start, span.end) })
    at = span.end
  }
  if (at < text.length) {
    segments.push(text.slice(at))
  }
  return segments
}

export function geneQuotes(text: string, symbol: string) {
  const mention = new RegExp(`(?<![\\w-])${symbol.replaceAll(".", "\\.")}(?![\\w-])`, "g")
  let at = 0
  let start = 0
  return Array.from(text.matchAll(mention), (m) => {
    start += noteLength(text.slice(at, m.index))
    at = m.index
    return { text: m[0], start, end: start + noteLength(m[0]) }
  })
}
