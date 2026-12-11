import * as stylex from "@stylexjs/stylex"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "../atoms/Button"
import { Dots } from "../atoms/Dots"
import { IconButton } from "../atoms/IconButton"
import { text } from "../atoms/text"
import type { Answer, QuestionSlot } from "../domain/questions"
import { color, font, space } from "../theme/tokens.stylex"

type Props = {
  questions: QuestionSlot[]
  index: number
  answers: Record<string, Answer>
  onIndex: (index: number) => void
  onAnswer: (id: string, answer: Answer | null) => void
}

const ANSWERED: Record<Answer, ReactNode> = {
  yes: (
    <>
      Answered: <strong>yes, added as present</strong>
    </>
  ),
  no: (
    <>
      Answered: <strong>no, added as absent</strong>
    </>
  ),
  skip: "Skipped",
}

export function QuestionCard({ questions, index, answers, onIndex, onAnswer }: Props) {
  const question = questions[index]
  if (!question) {
    return null
  }
  const answer = answers[question.id]

  return (
    <section aria-label="Suggested questions" {...stylex.props(text.card, styles.card)}>
      <div {...stylex.props(styles.head)}>
        <span {...stylex.props(text.label, styles.title)}>Questions that would move the list</span>
        <IconButton
          label="Previous question"
          icon={ChevronLeft}
          disabled={index === 0}
          onClick={() => onIndex(index - 1)}
        />
        <span {...stylex.props(text.meta, styles.position)}>
          {index + 1} of {questions.length}
        </span>
        <IconButton
          label="Next question"
          icon={ChevronRight}
          disabled={index === questions.length - 1}
          onClick={() => onIndex(index + 1)}
        />
      </div>
      <p {...stylex.props(styles.prompt)}>Does the patient have {question.name}?</p>
      {question.carriers !== undefined && (
        <p {...stylex.props(styles.why)}>
          {question.name}. {question.carriers} of your top 10 list it, so either answer moves the list.
        </p>
      )}
      {answer ? (
        <div {...stylex.props(styles.actions, styles.answered)}>
          <span {...stylex.props(styles.picked)}>{ANSWERED[answer]}</span>
          <Button variant="ghost" onClick={() => onAnswer(question.id, null)}>
            Undo
          </Button>
        </div>
      ) : (
        <div {...stylex.props(styles.actions)}>
          <span {...stylex.props(styles.choice)}>
            <Button variant="primary" onClick={() => onAnswer(question.id, "yes")}>
              Yes
            </Button>
          </span>
          <span {...stylex.props(styles.choice)}>
            <Button onClick={() => onAnswer(question.id, "no")}>No</Button>
          </span>
          <Button variant="ghost" onClick={() => onAnswer(question.id, "skip")}>
            Skip
          </Button>
        </div>
      )}
      <Dots
        slots={questions.map((q) => (!(q.id in answers) ? "open" : answers[q.id] === "skip" ? "skipped" : "answered"))}
        current={index}
        onSelect={onIndex}
      />
    </section>
  )
}

const styles = stylex.create({
  card: { display: "flex", flexDirection: "column", gap: space.s3, fontFamily: font.ui },
  head: { display: "flex", alignItems: "center", gap: space.s1 },
  title: { flexGrow: 1, color: color.accentSoftText },
  position: { minWidth: "40px", textAlign: "center" },
  prompt: { margin: 0, fontFamily: font.display, fontSize: font.xl, fontWeight: 500, color: color.textPrimary },
  why: { margin: 0, fontSize: font.md, lineHeight: font.lineHeight, color: color.textMuted },
  actions: { display: "flex", alignItems: "center", gap: space.s2 },
  choice: { display: "grid", flexGrow: 1, flexBasis: 0, minHeight: "44px" },
  answered: { justifyContent: "space-between" },
  picked: { fontSize: font.md, color: color.textPrimary },
})
