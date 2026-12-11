import { useRef, useState } from "react"
import type { Question } from "../api/types"
import {
  type Answer,
  type Answered,
  currentIndex,
  nextOpenQuestion,
  type QuestionSlot,
  questionSlots,
} from "../domain/questions"
import { QuestionCard } from "../molecules/QuestionCard"

type Props = {
  questions: Question[]
  answers: Answered[]
  onAnswer: (term: Omit<Answered, "answer">, answer: Answer | null) => void
}

export function QuestionPanel({ questions, answers, onAnswer }: Props) {
  const [currentId, setCurrentId] = useState<string | null>(null)
  const shown = useRef(new Map<string, QuestionSlot>())

  const answerById = Object.fromEntries(answers.map((a) => [a.id, a.answer]))
  const slots = questionSlots(questions, answers, [...shown.current.values()])
  for (const slot of slots) {
    if (!shown.current.has(slot.id)) {
      shown.current.set(slot.id, slot)
    }
  }
  if (slots.length === 0) {
    return null
  }
  const index = currentIndex(slots, currentId, answerById)
  const answerThenAdvance = (id: string, answer: Answer | null) => {
    const question = slots.find((q) => q.id === id)
    if (question) {
      onAnswer({ id, name: question.name }, answer)
    }
    if (!answer) {
      return
    }
    const next = nextOpenQuestion(slots, index, answerById)
    if (next !== null) {
      setCurrentId(next)
    }
  }
  return (
    <QuestionCard
      questions={slots}
      index={index}
      answers={answerById}
      onIndex={(i) => setCurrentId(slots[i]?.id ?? null)}
      onAnswer={answerThenAdvance}
    />
  )
}
