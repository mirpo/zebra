import * as stylex from "@stylexjs/stylex"
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"
import { ChevronDown } from "lucide-react"
import type { ReactNode } from "react"
import type { Candidate } from "../api/types"
import { control } from "../atoms/control"
import { ScoreBar } from "../atoms/ScoreBar"
import { text } from "../atoms/text"
import { color, font, space } from "../theme/tokens.stylex"

type Props = {
  rank: number
  candidate: Candidate
  maxScore: number
  tone?: "accent" | "ai"
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

export function DiseaseRow({ rank, candidate, maxScore, tone = "accent", open, onOpenChange, children }: Props) {
  const genes = candidate.genes.length > 0 ? candidate.genes.join(", ") : "no gene listed"
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} {...stylex.props(styles.row)}>
      <CollapsibleTrigger {...stylex.props(control.interactive, control.focus, styles.trigger)}>
        <span {...stylex.props(styles.rank)}>{rank}</span>
        <span {...stylex.props(styles.text)}>
          <span {...stylex.props(styles.name)}>{candidate.name}</span>
          <span {...stylex.props(text.meta)}>
            {candidate.id} · {genes}
          </span>
        </span>
        <span {...stylex.props(styles.score)}>
          <ScoreBar score={candidate.score} max={maxScore} label="Match score" tone={tone} />
        </span>
        <ChevronDown size={16} aria-hidden {...stylex.props(styles.chevron, open && styles.chevronOpen)} />
      </CollapsibleTrigger>
      <CollapsiblePanel {...stylex.props(styles.panel)}>{children}</CollapsiblePanel>
    </Collapsible>
  )
}

const styles = stylex.create({
  row: {
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: color.divider,
    backgroundColor: color.surface,
  },
  trigger: {
    display: "flex",
    alignItems: "center",
    gap: space.s3,
    width: "100%",
    paddingBlock: space.s3,
    paddingInline: space.s4,
    borderWidth: 0,
    backgroundColor: { default: "transparent", ":hover": color.surfaceHover },
    fontFamily: font.ui,
    color: color.textPrimary,
    textAlign: "start",
  },
  rank: {
    width: "20px",
    flexShrink: 0,
    fontSize: font.md,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  text: { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0 },
  name: { fontSize: font.lg, fontWeight: 500, lineHeight: font.lineHeight },
  score: { display: "block", flexShrink: 0 },
  chevron: { flexShrink: 0, color: color.textMuted, transition: "transform 0.15s ease-out" },
  chevronOpen: { transform: "rotate(180deg)" },
  panel: {
    paddingBlockStart: space.s1,
    paddingBlockEnd: space.s4,
    paddingInlineStart: "48px",
    paddingInlineEnd: space.s4,
    backgroundColor: color.surfaceSunken,
  },
})
