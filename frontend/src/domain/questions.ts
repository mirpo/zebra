import type { Case, Question } from "../api/types"

export type Answered = Case["answers"][number]
export type Answer = Answered["answer"]

export function nextOpenQuestion(questions: { id: string }[], index: number, answers: Record<string, Answer>) {
  for (let step = 1; step < questions.length; step++) {
    const q = questions[(index + step) % questions.length]
    if (q && !(q.id in answers)) {
      return q.id
    }
  }
  return null
}

export type QuestionSlot = Omit<Question, "carriers"> & { carriers?: number }

const MAX_SLOTS = 5

export function questionSlots(
  questions: Question[],
  answers: Answered[],
  previous: QuestionSlot[] = [],
): QuestionSlot[] {
  const isAnswered = (id: string) => answers.some((a) => a.id === id)
  const handled = answers
    .filter((a, at) => answers.findIndex((b) => b.id === a.id) === at)
    .map(({ id, name }) => ({ id, name }))
  const listed: QuestionSlot[] = questions
    .filter((q) => !isAnswered(q.id))
    .slice(0, Math.max(MAX_SLOTS - handled.length, 0))
  const room = Math.max(MAX_SLOTS - handled.length - listed.length, 0)
  const undone = previous.filter((p) => !isAnswered(p.id) && !listed.some((q) => q.id === p.id)).slice(0, room)
  const shownAt = (id: string) => {
    const at = previous.findIndex((p) => p.id === id)
    return at < 0 ? previous.length : at
  }
  return [...handled, ...[...listed, ...undone].sort((x, y) => shownAt(x.id) - shownAt(y.id))]
}

export function currentIndex(slots: { id: string }[], currentId: string | null, answers: Record<string, Answer>) {
  const current = slots.findIndex((q) => q.id === currentId)
  if (current >= 0) {
    return current
  }
  return Math.max(
    slots.findIndex((q) => !(q.id in answers)),
    0,
  )
}
