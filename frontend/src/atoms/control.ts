import * as stylex from "@stylexjs/stylex"
import { color } from "../theme/tokens.stylex"

export const control = stylex.create({
  focus: {
    outline: { default: "none", ":focus-visible": `2px solid ${color.focusRing}` },
    outlineOffset: "2px",
  },
  interactive: {
    cursor: { default: "pointer", ":disabled": "not-allowed", ":is([data-disabled])": "not-allowed" },
  },
  srOnly: {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clipPath: "inset(50%)",
    whiteSpace: "nowrap",
  },
})
