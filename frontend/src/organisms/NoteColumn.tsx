import * as stylex from "@stylexjs/stylex"
import { useId, useState } from "react"
import type { Extracted } from "../api/types"
import { text } from "../atoms/text"
import { evidenceKey, geneKey } from "../domain/findings"
import { geneQuotes } from "../domain/quotes"
import { MarkedNote } from "../molecules/MarkedNote"
import { ModelDownNotice } from "../molecules/ModelDownNotice"
import { NoteFooter } from "../molecules/NoteFooter"
import { NoteInput } from "../molecules/NoteInput"
import { color, font, space } from "../theme/tokens.stylex"

type Props = {
  value: string
  onValueChange: (value: string) => void
  startEditing?: boolean
  onRead: () => void
  reading: boolean
  extracted: Extracted | null
  modelDown: boolean
  offIds: string[]
  litId: string | null
  onLight: (id: string | null) => void
  onCancelEdit: () => void
}

export function NoteColumn({
  value,
  onValueChange,
  startEditing = false,
  onRead,
  reading,
  extracted,
  modelDown,
  offIds,
  litId,
  onLight,
  onCancelEdit,
}: Props) {
  const [editing, setEditing] = useState(startEditing)
  const headingId = useId()
  const read = extracted?.valid === true
  const marked = read && !editing && !reading ? extracted : null
  return (
    <div {...stylex.props(styles.column)}>
      {marked ? (
        <div {...stylex.props(text.card, styles.marked)}>
          <MarkedNote
            text={value}
            findings={[
              ...marked.present.map((t) => ({ ...t, evidence: evidenceKey("present", t.id) })),
              ...marked.absent.map((t) => ({ ...t, evidence: evidenceKey("absent", t.id) })),
              ...marked.genes.map((g) => ({ id: "gene", name: g, evidence: geneKey(g), quotes: geneQuotes(value, g) })),
            ]}
            offIds={offIds}
            litId={litId}
            onLight={onLight}
            onEdit={() => setEditing(true)}
          />
          <NoteFooter value={value} onRead={onRead} reading={reading} read />
        </div>
      ) : (
        <NoteInput
          value={value}
          onValueChange={onValueChange}
          reading={reading}
          read={read}
          onCancel={
            read
              ? () => {
                  setEditing(false)
                  onCancelEdit()
                }
              : undefined
          }
          onRead={() => {
            setEditing(false)
            onRead()
          }}
        />
      )}
      {modelDown && !marked && <ModelDownNotice />}
      {marked && (
        <section aria-labelledby={headingId} {...stylex.props(text.card, styles.unmapped)}>
          <h2 id={headingId} {...stylex.props(text.label, styles.heading)}>
            Not understood
          </h2>
          {marked.unmapped.length === 0 ? (
            <p {...stylex.props(styles.muted)}>
              Every statement mapped to a term. Statements the model can't map show here in your own words.
            </p>
          ) : (
            <ul {...stylex.props(styles.list)}>
              {marked.unmapped.map((quote) => (
                <li key={quote} {...stylex.props(styles.quote)}>
                  “{quote}”
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}

const styles = stylex.create({
  column: { display: "flex", flexDirection: "column", gap: space.s4, fontFamily: font.ui },
  marked: { display: "flex", flexDirection: "column", gap: space.s3 },
  unmapped: { display: "flex", flexDirection: "column", gap: "6px" },
  heading: { margin: 0, fontSize: font.md, color: color.textPrimary },
  muted: { margin: 0, fontSize: font.md, color: color.textMuted },
  list: { display: "flex", flexDirection: "column", gap: space.s1, margin: 0, padding: 0, listStyle: "none" },
  quote: { fontSize: font.md, color: color.textSecondary },
})
