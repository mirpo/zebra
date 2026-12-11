import * as stylex from "@stylexjs/stylex"
import { Button } from "../atoms/Button"
import { Notice } from "../atoms/Notice"
import { text } from "../atoms/text"
import { canAnalyse, NOTE_LIMIT, noteLength } from "../domain/quotes"
import { color, space } from "../theme/tokens.stylex"

const SHOW_COUNT_FROM = 0.9 * NOTE_LIMIT

type Props = {
  value: string
  onRead: () => void
  reading: boolean
  read?: boolean
  onCancel?: (() => void) | undefined
}

export function NoteFooter({ value, onRead, reading, read = false, onCancel }: Props) {
  const length = noteLength(value)
  const over = length > NOTE_LIMIT
  const limit = NOTE_LIMIT.toLocaleString("en-US")
  return (
    <>
      <div {...stylex.props(styles.footer)}>
        {length >= SHOW_COUNT_FROM && (
          <span {...stylex.props(text.meta, styles.count, over && styles.over)}>
            {length.toLocaleString("en-US")} / {limit}
          </span>
        )}
        <div {...stylex.props(styles.read)}>
          {onCancel && !reading && <Button onClick={onCancel}>Cancel</Button>}
          <Button variant="primary" disabled={!canAnalyse(value, reading)} onClick={onRead}>
            {reading ? "Analysing…" : read ? "Analyse again" : "Analyse"}
          </Button>
        </div>
      </div>
      {over && <Notice tone="warn">Shorten the note to {limit} characters.</Notice>}
    </>
  )
}

const styles = stylex.create({
  footer: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.s3 },
  count: { whiteSpace: "nowrap" },
  over: { color: color.warnText, fontWeight: 600 },
  read: { display: "flex", alignItems: "center", gap: space.s3, marginInlineStart: "auto" },
})
