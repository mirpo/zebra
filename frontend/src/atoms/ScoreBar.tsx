import * as stylex from "@stylexjs/stylex"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = { score: number; max: number; label: string; tone?: "accent" | "ai" }

export function ScoreBar({ score, max, label, tone = "accent" }: Props) {
  const fraction = max > 0 ? Math.min(Math.max(score / max, 0), 1) : 0
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native <meter> cannot take the token track and fill through StyleX
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={max}
      {...stylex.props(styles.root)}
    >
      <div {...stylex.props(styles.track)}>
        <div {...stylex.props(styles.fill, styles[tone], styles.width(`${fraction * 100}%`))} />
      </div>
      <span {...stylex.props(styles.value)}>{score.toFixed(1)}</span>
    </div>
  )
}

const styles = stylex.create({
  root: { display: "flex", alignItems: "center", gap: space.s2 },
  track: {
    width: "96px",
    flexShrink: 0,
    height: "5px",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceMuted,
    overflow: "hidden",
  },
  fill: { height: "100%", borderRadius: radius.pill },
  accent: { backgroundColor: color.accent },
  ai: { backgroundColor: color.ai },
  width: (width: string) => ({ width }),
  value: {
    fontFamily: font.ui,
    fontSize: font.sm,
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
})
