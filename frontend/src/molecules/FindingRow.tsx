import * as stylex from "@stylexjs/stylex"
import { type Ref, useId } from "react"
import type { Term } from "../api/types"
import { Checkbox } from "../atoms/Checkbox"
import { text } from "../atoms/text"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = {
  term: Term
  evidence?: string
  on: boolean
  lit: boolean
  onToggle: (on: boolean) => void
  onLight: (id: string | null) => void
  tag?: string | undefined
  ref?: Ref<HTMLDivElement>
}

export function FindingRow({ term, evidence = term.id, on, lit, onToggle, onLight, tag, ref }: Props) {
  const boxId = useId()
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover and focus only light the row and its words; the checkbox is the control
    <div
      ref={ref}
      data-finding={evidence}
      onMouseEnter={() => onLight(evidence)}
      onMouseLeave={() => onLight(null)}
      onFocus={() => onLight(evidence)}
      onBlur={() => onLight(null)}
      {...stylex.props(styles.row, lit && styles.lit)}
    >
      <Checkbox id={boxId} label={term.name} checked={on} onCheckedChange={onToggle} />
      <span {...stylex.props(styles.body)}>
        <label htmlFor={boxId} {...stylex.props(styles.name, !on && styles.off)}>
          {term.name}
        </label>
        {tag && <span {...stylex.props(styles.tag)}>{tag}</span>}
      </span>
      <span {...stylex.props(text.meta, styles.id)}>{term.id}</span>
    </div>
  )
}

const styles = stylex.create({
  row: {
    display: "flex",
    alignItems: "center",
    gap: space.s2,
    paddingBlock: space.s2,
    paddingInline: space.s2,
    borderRadius: radius.md,
    fontFamily: font.ui,
    backgroundColor: "transparent",
  },
  lit: { backgroundColor: color.accentSoft },
  body: { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 },
  name: { fontSize: font.base, color: color.textPrimary, overflowWrap: "anywhere", cursor: "pointer" },
  id: { flexShrink: 0, whiteSpace: "nowrap" },
  off: { color: color.textMuted, textDecorationLine: "line-through" },
  tag: { fontSize: font.sm, color: color.accentSoftText },
})
