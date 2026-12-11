import * as stylex from "@stylexjs/stylex"
import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack } from "@ui-sdk/react/progress"
import { color, font, space } from "../theme/tokens.stylex"

type Props = { label: string }

export function ProgressBar({ label }: Props) {
  return (
    <Progress value={null} {...stylex.props(styles.root)}>
      <ProgressLabel {...stylex.props(styles.label)}>{label}</ProgressLabel>
      <ProgressTrack {...stylex.props(styles.track)}>
        <ProgressIndicator {...stylex.props(styles.fill)} />
      </ProgressTrack>
    </Progress>
  )
}

const sweep = stylex.keyframes({
  from: { transform: "translateX(-100%)" },
  to: { transform: "translateX(250%)" },
})

const styles = stylex.create({
  root: { display: "flex", flexDirection: "column", gap: space.s2, width: "100%", fontFamily: font.ui },
  label: { fontSize: font.sm, fontWeight: 500, color: color.textSecondary },
  track: {
    position: "relative",
    height: "3px",
    overflow: "hidden",
    borderRadius: "999px",
    backgroundColor: color.surfaceMuted,
  },
  fill: {
    position: "absolute",
    insetBlock: 0,
    insetInlineStart: 0,
    width: "40%",
    backgroundColor: color.ai,
    animationName: { default: sweep, "@media (prefers-reduced-motion: reduce)": "none" },
    animationDuration: "1.2s",
    animationTimingFunction: "ease-in-out",
    animationIterationCount: "infinite",
  },
})
