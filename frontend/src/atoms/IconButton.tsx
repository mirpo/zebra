import * as stylex from "@stylexjs/stylex"
import { Button as Base } from "@ui-sdk/react/button"
import type { LucideIcon } from "lucide-react"
import { color, radius } from "../theme/tokens.stylex"
import { control } from "./control"

type Props = { label: string; icon: LucideIcon; disabled?: boolean; onClick?: () => void }

export function IconButton({ label, icon: Icon, disabled = false, onClick }: Props) {
  return (
    <Base
      type="button"
      aria-label={label}
      disabled={disabled}
      {...(onClick && { onClick })}
      {...stylex.props(control.interactive, control.focus, styles.base, disabled && styles.disabled)}
    >
      <Icon size={16} aria-hidden />
    </Base>
  )
}

const styles = stylex.create({
  base: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: "30px",
    height: "30px",
    boxSizing: "border-box",
    padding: 0,
    borderWidth: "1px",
    borderStyle: "solid",
    borderRadius: radius.md,
    borderColor: color.borderControl,
    backgroundColor: { default: color.surface, ":hover": color.surfaceHover },
    color: color.textSecondary,
  },
  disabled: {
    backgroundColor: { default: color.surfaceMuted, ":hover": color.surfaceMuted },
    borderColor: color.border,
    color: color.textMuted,
  },
})
