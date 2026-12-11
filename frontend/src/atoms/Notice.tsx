import * as stylex from "@stylexjs/stylex"
import type { ReactNode } from "react"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = { tone: "ai" | "warn" | "info"; children: ReactNode }

export function Notice({ tone, children }: Props) {
  return (
    <div role={tone === "warn" ? "alert" : "status"} {...stylex.props(styles.base, styles[tone])}>
      {children}
    </div>
  )
}

const styles = stylex.create({
  base: {
    padding: space.s3,
    borderRadius: radius.md,
    fontFamily: font.ui,
    fontSize: font.md,
    lineHeight: font.lineHeight,
  },
  ai: { backgroundColor: color.aiSoft, color: color.ai },
  warn: { backgroundColor: color.warnSoft, color: color.warnText },
  info: { backgroundColor: color.surfaceMuted, color: color.textSecondary },
})
