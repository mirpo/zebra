import * as stylex from "@stylexjs/stylex"
import { Button } from "../atoms/Button"
import { control } from "../atoms/control"
import { text as textStyle } from "../atoms/text"
import { type Finding, noteSegments } from "../domain/quotes"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = {
  text: string
  findings: Finding[]
  offIds: string[]
  litId: string | null
  onLight: (id: string | null) => void
  onEdit: () => void
}

export function MarkedNote({ text, findings, offIds, litId, onLight, onEdit }: Props) {
  const parts = noteSegments(text, findings).map((segment) => {
    if (typeof segment === "string") {
      return segment
    }
    const { start, words, terms } = segment
    const ids = terms.map((t) => t.evidence ?? t.id)
    const id = ids[0] ?? null
    const lit = litId !== null && ids.includes(litId)
    const toggle = () => onLight(lit ? null : id)
    return (
      // biome-ignore lint/a11y/useSemanticElements: a <button> is an atomic inline box, so a long quote could not wrap with the text
      <span
        key={start}
        role="button"
        tabIndex={0}
        data-term={ids.join(" ")}
        aria-label={`${words} (finding: ${terms.map((t) => t.name).join(", ")})`}
        onMouseEnter={() => onLight(id)}
        onMouseLeave={() => onLight(null)}
        onFocus={() => onLight(id)}
        onBlur={() => onLight(null)}
        onClick={toggle}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            toggle()
          }
        }}
        {...stylex.props(
          control.focus,
          styles.quote,
          terms.every((t) => offIds.includes(t.evidence ?? t.id)) && styles.off,
          lit && styles.lit,
        )}
      >
        {words}
      </span>
    )
  })
  return (
    <div {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.head)}>
        <span {...stylex.props(textStyle.label)}>Patient note</span>
        <Button variant="ghost" onClick={onEdit}>
          Edit
        </Button>
      </div>
      <p {...stylex.props(styles.text)}>{parts}</p>
      <p {...stylex.props(styles.hint, textStyle.meta)}>Underlined words became findings. Hover one to see which.</p>
    </div>
  )
}

const styles = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: space.s2, fontFamily: font.ui },
  head: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: space.s2 },
  text: {
    margin: 0,
    minHeight: "168px",
    boxSizing: "border-box",
    paddingBlock: "10px",
    paddingInline: space.s3,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.md,
    backgroundColor: color.surfaceSunken,
    fontSize: font.lg,
    lineHeight: 1.75,
    color: color.textPrimary,
    whiteSpace: "pre-wrap",
  },
  quote: {
    borderRadius: "3px",
    boxShadow: `inset 0 -2px 0 ${color.accent}`,
    cursor: "default",
    transition: "background-color 0.15s ease-out",
  },
  off: { boxShadow: `inset 0 -2px 0 ${color.border}` },
  lit: { backgroundColor: color.accentHighlight },
  hint: { margin: 0 },
})
