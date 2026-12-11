import * as stylex from "@stylexjs/stylex"
import { Textarea as Base } from "@ui-sdk/react/textarea"
import { color, font, radius, space } from "../theme/tokens.stylex"
import { control } from "./control"

type Props = {
  label?: string
  id?: string
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  variant?: "boxed" | "bare"
  onSubmit?: () => void
  readOnly?: boolean
}

export function TextArea({
  label,
  id,
  value,
  onValueChange,
  placeholder,
  variant = "boxed",
  onSubmit,
  readOnly = false,
}: Props) {
  return (
    <Base
      id={id}
      aria-label={label}
      readOnly={readOnly}
      value={value}
      onValueChange={(next: string) => onValueChange(next)}
      onKeyDown={(event) => {
        if (onSubmit && event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          onSubmit()
        }
      }}
      {...(placeholder && { placeholder })}
      {...stylex.props(control.focus, styles.field, variant === "bare" && styles.bare, readOnly && styles.readOnly)}
    />
  )
}

const styles = stylex.create({
  field: {
    display: "block",
    width: "100%",
    minHeight: "260px",
    boxSizing: "border-box",
    paddingBlock: space.s3,
    paddingInline: space.s3,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.borderControl,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    color: color.textPrimary,
    fontFamily: font.ui,
    fontSize: font.base,
    lineHeight: font.lineHeight,
    resize: "vertical",
    "::placeholder": { color: color.textMuted },
  },
  readOnly: { color: color.textSecondary },
  bare: { minHeight: "120px", paddingBlock: 0, paddingInline: 0, borderWidth: 0, fontSize: "16px", lineHeight: 1.5 },
})
