import * as stylex from "@stylexjs/stylex"
import { color, font, radius, space } from "../theme/tokens.stylex"

export const text = stylex.create({
  label: { fontSize: font.sm, fontWeight: 600, color: color.textSecondary },
  meta: { fontSize: font.sm, color: color.textMuted, fontVariantNumeric: "tabular-nums" },
  card: {
    backgroundColor: color.surface,
    borderWidth: "1px",
    borderStyle: "solid",
    borderColor: color.border,
    borderRadius: radius.lg,
    padding: space.s4,
  },
})
