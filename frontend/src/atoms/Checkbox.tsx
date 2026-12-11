import * as stylex from "@stylexjs/stylex"
import { Checkbox as Base, CheckboxIndicator } from "@ui-sdk/react/checkbox"
import { Check } from "lucide-react"
import { color, radius } from "../theme/tokens.stylex"
import { control } from "./control"

type Props = { label: string; checked: boolean; onCheckedChange: (checked: boolean) => void; id?: string }

export function Checkbox({ label, checked, onCheckedChange, id }: Props) {
  return (
    <Base
      id={id}
      aria-label={label}
      checked={checked}
      onCheckedChange={(next: boolean | "indeterminate") => onCheckedChange(next === true)}
      {...stylex.props(control.interactive, control.focus, styles.box)}
    >
      <CheckboxIndicator {...stylex.props(styles.mark)}>
        <Check size={12} strokeWidth={3} aria-hidden />
      </CheckboxIndicator>
    </Base>
  )
}

const styles = stylex.create({
  box: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: "18px",
    height: "18px",
    boxSizing: "border-box",
    padding: 0,
    borderWidth: "1.5px",
    borderStyle: "solid",
    borderRadius: radius.sm,
    borderColor: { default: color.borderControl, ":is([data-checked])": color.accent },
    backgroundColor: { default: color.surface, ":is([data-checked])": color.accent },
  },
  mark: { display: "flex", color: color.onAccent },
})
