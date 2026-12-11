import * as stylex from "@stylexjs/stylex"
import { useState } from "react"
import type { Candidate, Extracted, PathData, Question } from "../api/types"
import type { Answer, Answered } from "../domain/questions"
import { HoverLine } from "../molecules/HoverLine"
import { AppHeader } from "../organisms/AppHeader"
import { DifferentialPanel } from "../organisms/DifferentialPanel"
import { FindingsColumn } from "../organisms/FindingsColumn"
import { NoteColumn } from "../organisms/NoteColumn"
import { QuestionPanel } from "../organisms/QuestionPanel"
import { color, font, space } from "../theme/tokens.stylex"

type Props = {
  model: "ready" | "down"
  diseases: number
  note: string
  onNoteChange: (note: string) => void
  onCancelEdit: () => void
  startEditing?: boolean
  onRead: () => void
  reading: boolean
  extracted: Extracted | null
  offIds: string[]
  onToggle: (key: string, on: boolean) => void
  questions: Question[]
  answers: Answered[]
  onAnswer: (term: Omit<Answered, "answer">, answer: Answer | null) => void
  graph: Candidate[] | null
  ai: string[] | null
  rerankPending: boolean
  ranking: boolean
  aiUnavailable: string | null
  paths: Record<string, PathData | null>
}

export function CasePageView({
  model,
  diseases,
  note,
  onNoteChange,
  onCancelEdit,
  startEditing = false,
  onRead,
  reading,
  extracted,
  offIds,
  onToggle,
  questions,
  answers,
  onAnswer,
  graph,
  ai,
  rerankPending,
  ranking,
  aiUnavailable,
  paths,
}: Props) {
  const [main, setMain] = useState<HTMLElement | null>(null)
  const [litId, setLitId] = useState<string | null>(null)
  const from = litId ? main?.querySelector<HTMLElement>(`[data-term~="${litId}"]`) : null
  const to = litId ? main?.querySelector<HTMLElement>(`[data-finding="${litId}"]`) : null
  const hasFindings = Boolean(
    extracted?.valid && extracted.present.length + extracted.absent.length + extracted.genes.length > 0,
  )

  return (
    <div {...stylex.props(styles.root)}>
      <AppHeader model={model} diseases={diseases} casesHref="/" />
      <main ref={setMain} {...stylex.props(styles.main)}>
        <div {...stylex.props(styles.note)}>
          <NoteColumn
            value={note}
            onValueChange={onNoteChange}
            onCancelEdit={onCancelEdit}
            startEditing={startEditing}
            onRead={onRead}
            reading={reading}
            extracted={extracted}
            modelDown={model === "down"}
            offIds={offIds}
            litId={litId}
            onLight={setLitId}
          />
          {hasFindings && <QuestionPanel questions={questions} answers={answers} onAnswer={onAnswer} />}
        </div>
        <div {...stylex.props(styles.findings)}>
          <FindingsColumn
            extracted={extracted}
            offIds={offIds}
            onToggle={onToggle}
            litId={litId}
            onLight={setLitId}
            answers={answers}
          />
        </div>
        <div {...stylex.props(styles.differential)}>
          <DifferentialPanel
            graph={graph}
            ai={ai}
            pending={rerankPending}
            ranking={ranking}
            aiUnavailable={aiUnavailable}
            paths={paths}
          />
        </div>
        <HoverLine container={main} from={from ?? null} to={to ?? null} />
      </main>
    </div>
  )
}

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    minHeight: "100vh",
    backgroundColor: color.bgApp,
    color: color.textPrimary,
    fontFamily: font.ui,
    fontSize: font.base,
    lineHeight: font.lineHeight,
  },
  main: {
    position: "relative",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: space.s5,
    paddingBlock: space.s5,
    paddingInline: space.s6,
  },
  note: {
    display: "flex",
    flexDirection: "column",
    gap: space.s4,
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: "420px",
    maxWidth: "420px",
    minWidth: 0,
  },
  findings: { flexGrow: 1, flexShrink: 1, flexBasis: "440px", maxWidth: "440px", minWidth: 0 },
  differential: { flexGrow: 999, flexShrink: 1, flexBasis: "480px", minWidth: 0 },
})
