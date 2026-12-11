import * as stylex from "@stylexjs/stylex"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Tone = "neutral" | "ok" | "down"
type Props = { label: string; tone: Tone }

export function StatusPill({ label, tone }: Props) {
  return (
    <span {...stylex.props(styles.pill, styles[tone])}>
      {tone !== "neutral" && <span aria-hidden {...stylex.props(styles.dot)} />}
      {label}
    </span>
  )
}

const styles = stylex.create({
  pill: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.s1,
    paddingBlock: "2px",
    paddingInline: space.s2,
    borderRadius: radius.pill,
    fontFamily: font.ui,
    fontSize: font.sm,
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  dot: {
    width: "6px",
    height: "6px",
    borderRadius: radius.pill,
    backgroundColor: "currentColor",
  },
  neutral: { backgroundColor: color.surfaceMuted, color: color.textSecondary },
  ok: { backgroundColor: color.accentSoft, color: color.accentSoftText },
  down: { backgroundColor: color.warnSoft, color: color.warnText },
})
