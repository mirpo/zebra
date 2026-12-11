import * as stylex from "@stylexjs/stylex"
import { color, radius, space } from "../theme/tokens.stylex"
import { control } from "./control"

type Slot = "open" | "answered" | "skipped"

type Props = { slots: Slot[]; current: number; onSelect: (index: number) => void }

function describe(slots: Slot[], current: number) {
  const answered = slots.filter((s) => s === "answered").length
  const skipped = slots.filter((s) => s === "skipped").length
  const done = `${answered} answered${skipped ? `, ${skipped} skipped` : ""}`
  if (current < 0 || current >= slots.length) {
    return `${answered + skipped} of ${slots.length} done: ${done}`
  }
  return `Question ${current + 1} of ${slots.length}, ${done}`
}

export function Dots({ slots, current, onSelect }: Props) {
  return (
    <fieldset aria-label={describe(slots, current)} {...stylex.props(styles.row)}>
      {slots.map((slot, index) => (
        <button
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length, position-only list
          key={index}
          type="button"
          aria-label={`Question ${index + 1}${slot === "open" ? "" : `, ${slot}`}`}
          aria-current={index === current ? "step" : undefined}
          onClick={() => onSelect(index)}
          {...stylex.props(control.interactive, control.focus, styles.hit)}
        >
          <span
            {...stylex.props(
              styles.bar,
              index === current ? styles.current : slot === "open" ? styles.open : styles.done,
            )}
          />
        </button>
      ))}
    </fieldset>
  )
}

const styles = stylex.create({
  row: { display: "flex", gap: space.s1, margin: 0, padding: 0, borderWidth: 0, minWidth: 0 },
  hit: {
    display: "flex",
    alignItems: "center",
    flexGrow: 1,
    flexBasis: 0,
    height: "24px",
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.sm,
    backgroundColor: "transparent",
  },
  bar: { width: "100%", height: "4px", borderRadius: radius.pill },
  current: { backgroundColor: color.accent },
  done: { backgroundColor: color.accentHighlight },
  open: { backgroundColor: color.border },
})
