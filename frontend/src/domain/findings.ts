import type { Extracted, Findings } from "../api/types"
import type { Answer, Answered } from "./questions"

export type Status = "present" | "absent"

export const evidenceKey = (status: Status, id: string) => `${status}:${id}`

export const geneKey = (symbol: string) => `gene:${symbol}`
export const answerKey = (id: string) => `answer:${id}`

export const isOff = (offIds: string[], status: Status, id: string) => offIds.includes(evidenceKey(status, id))

export function findingsOf(extracted: Extracted, offIds: string[], answers: Answered[]): Findings {
  const on = (status: Status) => extracted[status].filter((t) => !isOff(offIds, status, t.id)).map((t) => t.id)
  const answered = (answer: Exclude<Answer, "skip">) =>
    answers.filter((a) => a.answer === answer && !offIds.includes(answerKey(a.id))).map((a) => a.id)
  return {
    present: [...on("present"), ...answered("yes")],
    absent: [...on("absent"), ...answered("no")],
    genes: extracted.genes.filter((gene) => !offIds.includes(geneKey(gene))),
  }
}

export function offTerms(offIds: string[], findings: Findings) {
  const on = new Set([...findings.present, ...findings.absent])
  const ids = offIds.map((key) => key.slice(key.indexOf(":") + 1))
  return [...new Set(ids)].filter((id) => !on.has(id))
}

export const switchOn = (offIds: string[], key: string) => offIds.filter((x) => x !== key)

export function setAnswer(answers: Answered[], term: Omit<Answered, "answer">, answer: Answer | null) {
  const rest = answers.filter((a) => a.id !== term.id)
  return answer ? [...rest, { ...term, answer }] : rest
}
