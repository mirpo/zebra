import * as stylex from "@stylexjs/stylex"
import { useId } from "react"
import { ProgressBar } from "../atoms/ProgressBar"
import { TextArea } from "../atoms/TextArea"
import { text } from "../atoms/text"
import { canAnalyse } from "../domain/quotes"
import { font, space } from "../theme/tokens.stylex"
import { NoteFooter } from "./NoteFooter"

type Props = {
  value: string
  onValueChange: (value: string) => void
  onRead: () => void
  reading: boolean
  read: boolean
  onCancel?: (() => void) | undefined
}

export function NoteInput({ value, onValueChange, onRead, reading, read, onCancel }: Props) {
  const titleId = useId()
  const fieldId = useId()
  return (
    <section aria-labelledby={titleId} {...stylex.props(text.card, styles.card)}>
      <label id={titleId} htmlFor={fieldId} {...stylex.props(text.label)}>
        Patient note
      </label>
      <TextArea
        id={fieldId}
        value={value}
        onValueChange={onValueChange}
        placeholder="Describe the patient in plain words: age, what you see, what you ruled out, any gene result."
        onSubmit={() => canAnalyse(value, reading) && onRead()}
        readOnly={reading}
      />
      <NoteFooter value={value} onRead={onRead} reading={reading} read={read} onCancel={onCancel} />
      {reading && <ProgressBar label="MedGemma 2 is finding the facts in the note" />}
    </section>
  )
}

const styles = stylex.create({
  card: { display: "flex", flexDirection: "column", gap: space.s3, fontFamily: font.ui },
})
