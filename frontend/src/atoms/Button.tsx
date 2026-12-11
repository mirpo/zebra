import * as stylex from "@stylexjs/stylex"
import { Button as Base } from "@ui-sdk/react/button"
import type { ReactNode } from "react"
import { color, font, radius, space } from "../theme/tokens.stylex"
import { control } from "./control"

type Props = {
  children: ReactNode
  variant?: "primary" | "secondary" | "ghost"
  disabled?: boolean
  onClick?: () => void
}

export function Button({ children, variant = "secondary", disabled = false, onClick }: Props) {
  return (
    <Base
      type="button"
      disabled={disabled}
      {...(onClick && { onClick })}
      {...stylex.props(control.interactive, control.focus, styles.base, styles[variant], disabled && styles.disabled)}
    >
      {children}
    </Base>
  )
}

const styles = stylex.create({
  base: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: space.s2,
    minHeight: "36px",
    paddingBlock: 0,
    paddingInline: space.s4,
    borderRadius: radius.md,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: "transparent",
    fontFamily: font.ui,
    fontSize: font.base,
    fontWeight: 600,
    whiteSpace: "nowrap",
  },
  primary: {
    backgroundColor: { default: color.accent, ":hover": color.accentHover },
    color: color.onAccent,
  },
  secondary: {
    backgroundColor: { default: color.surface, ":hover": color.surfaceHover },
    borderColor: color.borderControl,
    color: color.textPrimary,
  },
  ghost: {
    backgroundColor: { default: "transparent", ":hover": color.surfaceMuted },
    color: color.textSecondary,
  },
  disabled: {
    backgroundColor: { default: color.surfaceMuted, ":hover": color.surfaceMuted },
    borderColor: color.border,
    color: color.textMuted,
  },
})
