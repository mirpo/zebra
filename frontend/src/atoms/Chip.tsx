import * as stylex from "@stylexjs/stylex"
import type { ComponentProps, MouseEventHandler, ReactNode } from "react"
import { color, font, radius, space } from "../theme/tokens.stylex"
import { control } from "./control"

type Base = { children: ReactNode; tone?: "neutral" | "accent" }
type ButtonChip = Base &
  Omit<ComponentProps<"button">, "className" | "style" | "children"> & {
    onClick: MouseEventHandler<HTMLButtonElement>
  }
type SpanChip = Base &
  Omit<ComponentProps<"span">, "className" | "style" | "children" | "onClick"> & { onClick?: undefined }
type Props = ButtonChip | SpanChip

export function Chip(props: Props) {
  if (props.onClick) {
    const { children, tone = "neutral", ...rest } = props
    return (
      <button
        type="button"
        {...rest}
        {...stylex.props(control.interactive, control.focus, styles.base, styles.button, styles[tone])}
      >
        {children}
      </button>
    )
  }
  const { children, tone = "neutral", ...rest } = props
  return (
    <span {...rest} {...stylex.props(styles.base, styles[tone])}>
      {children}
    </span>
  )
}

const styles = stylex.create({
  base: {
    display: "inline-flex",
    alignItems: "center",
    paddingBlock: space.s1,
    paddingInline: "10px",
    borderRadius: radius.pill,
    fontFamily: font.ui,
    fontSize: font.md,
    lineHeight: font.lineHeight,
    whiteSpace: "nowrap",
  },
  button: { margin: 0 },
  neutral: {
    backgroundColor: color.surface,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.border,
    color: color.textPrimary,
  },
  accent: {
    backgroundColor: color.accentSoft,
    borderWidth: 0,
    color: color.accentSoftText,
    fontWeight: 600,
  },
})
