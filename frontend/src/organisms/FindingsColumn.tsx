import * as stylex from "@stylexjs/stylex"
import { type ReactNode, useId } from "react"
import type { Extracted, Patient, Relative, Term } from "../api/types"
import { Notice } from "../atoms/Notice"
import { text } from "../atoms/text"
import { type Kin, kin } from "../domain/family"
import { answerKey, evidenceKey, geneKey, type Status } from "../domain/findings"
import type { Answer, Answered } from "../domain/questions"
import { FindingRow } from "../molecules/FindingRow"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = {
  extracted: Extracted | null
  offIds: string[]
  onToggle: (key: string, on: boolean) => void
  litId: string | null
  onLight: (id: string | null) => void
  answers: Answered[]
}

export function FindingsColumn({ extracted, offIds, onToggle, litId, onLight, answers }: Props) {
  if (extracted?.valid === false) {
    return <Notice tone="warn">Couldn't read the model's reply. Try again.</Notice>
  }
  if (!extracted) {
    return (
      <p {...stylex.props(styles.hint)}>
        Findings appear here after you analyse the note. You can turn each one off, and the list on the right re-ranks
        at once.
      </p>
    )
  }
  const card = <PatientCard patient={extracted.patient} family={extracted.family ?? []} />
  if (extracted.present.length === 0 && extracted.absent.length === 0 && extracted.genes.length === 0) {
    return (
      <div {...stylex.props(styles.column)}>
        {card}
        <p {...stylex.props(text.card, styles.none)}>
          No finding understood. Add more detail to the note, such as age, what you see and what was ruled out, then
          press Analyse again.
        </p>
      </div>
    )
  }

  const row = (key: string, term: Term, tag?: string) => (
    <FindingRow
      key={key}
      term={term}
      evidence={key}
      on={!offIds.includes(key)}
      lit={key === litId}
      onToggle={(on) => onToggle(key, on)}
      onLight={onLight}
      tag={tag}
    />
  )
  const findingRow = (status: Status) => (term: Term) => row(evidenceKey(status, term.id), term)
  const answered = (answer: Exclude<Answer, "skip">) =>
    answers.filter((q) => q.answer === answer).map((q) => row(answerKey(q.id), q, "from your answer"))
  const present = extracted.present
  const hasKeys = [
    ...present.map((term) => evidenceKey("present", term.id)),
    ...answers.filter((q) => q.answer === "yes").map((q) => answerKey(q.id)),
  ]
  const onCount = hasKeys.filter((key) => !offIds.includes(key)).length
  const yes = answered("yes")
  const no = answered("no")

  return (
    <div {...stylex.props(styles.column)}>
      {card}
      <div {...stylex.props(text.card, styles.card)}>
        <Group title="Has" meta={`${onCount} of ${hasKeys.length} on`}>
          {present.map(findingRow("present"))}
          {yes}
        </Group>
        <Group title="Doesn't have" divided>
          {extracted.absent.map(findingRow("absent"))}
          {no}
          {extracted.absent.length === 0 && no.length === 0 && (
            <span {...stylex.props(styles.muted)}>None stated in the note.</span>
          )}
        </Group>
        <Group title="Genes" divided>
          {extracted.genes.length === 0 ? (
            <span {...stylex.props(styles.muted)}>None in the note. A gene result counts like a finding.</span>
          ) : (
            extracted.genes.map((gene) => row(geneKey(gene), { id: "gene", name: gene }))
          )}
        </Group>
      </div>
    </div>
  )
}

function PatientCard({ patient, family }: { patient: Patient | null | undefined; family: Relative[] }) {
  const about = summary(patient)
  const people = kin(family)
  if (!about && people.length === 0) {
    return null
  }
  return (
    <div {...stylex.props(text.card, styles.card)}>
      <Group title="Patient">
        {about && <span>{about}</span>}
        {people.map((k) => (
          <span key={`${k.relation}/${k.side}`} {...stylex.props(styles.muted)}>
            <span {...stylex.props(styles.relation)}>{name(k)}</span>
            {k.conditions.length > 0 && ` · ${k.conditions.join(", ")}`}
          </span>
        ))}
      </Group>
    </div>
  )
}

function summary(p: Patient | null | undefined) {
  if (!p) {
    return ""
  }
  const age = (years: number) => (years < 1 ? `${Math.round(years * 12)} months` : `${years} years`)
  const parts = [
    p.age_years === null ? "" : age(p.age_years),
    p.sex === "unknown" ? "" : p.sex,
    p.onset_age_years === null ? "" : `began at ${p.onset_age_years}`,
    { yes: "parents related", no: "parents not related", unknown: "" }[p.consanguinity],
  ]
  return parts.filter(Boolean).join(" · ")
}

const name = (k: Kin) => `${k.relation[0]?.toUpperCase()}${k.relation.slice(1)}${k.side ? `, ${k.side}` : ""}`

function Group({
  title,
  meta,
  divided = false,
  children,
}: {
  title: string
  meta?: string
  divided?: boolean
  children: ReactNode
}) {
  const id = useId()
  return (
    <section aria-labelledby={id} {...stylex.props(styles.group, divided && styles.divided)}>
      <div {...stylex.props(styles.head)}>
        <h2 id={id} {...stylex.props(styles.title)}>
          {title}
        </h2>
        {meta && <span {...stylex.props(text.meta)}>{meta}</span>}
      </div>
      {children}
    </section>
  )
}

const styles = stylex.create({
  column: { display: "flex", flexDirection: "column", gap: space.s4, fontFamily: font.ui },
  card: { display: "flex", flexDirection: "column", gap: space.s3 },
  hint: {
    margin: 0,
    paddingBlock: space.s6,
    paddingInline: space.s4,
    borderWidth: "1px",
    borderStyle: "dashed",
    borderColor: color.borderStrong,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    fontFamily: font.ui,
    fontSize: font.md,
    color: color.textMuted,
  },
  none: { margin: 0, fontFamily: font.ui, fontSize: font.md, color: color.textSecondary },
  group: { display: "flex", flexDirection: "column", gap: "6px" },
  divided: {
    paddingBlockStart: "10px",
    borderTopWidth: "1px",
    borderTopStyle: "solid",
    borderTopColor: color.divider,
  },
  head: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space.s2 },
  title: { margin: 0, fontSize: font.md, fontWeight: 600, color: color.textPrimary },
  muted: { fontSize: font.md, color: color.textMuted },
  relation: { color: color.textSecondary, fontWeight: 500 },
})
