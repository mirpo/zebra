import * as stylex from "@stylexjs/stylex"
import { control } from "../atoms/control"
import { text } from "../atoms/text"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = { title: string; when: string; findings: number; note: string; top: string; onOpen: () => void }

export function CaseCard({ title, when, findings, note, top, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onOpen}
      {...stylex.props(control.interactive, control.focus, text.card, styles.card)}
    >
      <span {...stylex.props(styles.head)}>
        <span {...stylex.props(styles.title)}>{title}</span>
        <span {...stylex.props(text.meta)}>{when}</span>
      </span>
      <span {...stylex.props(styles.note)}>{note}</span>
      <span {...stylex.props(styles.pills)}>
        {top ? (
          <>
            <span {...stylex.props(styles.pill, styles.top)}>Top: {top}</span>
            <span {...stylex.props(styles.pill, styles.count)}>
              {findings} finding{findings === 1 ? "" : "s"}
            </span>
          </>
        ) : (
          <span {...stylex.props(styles.pill, styles.count)}>Not analysed yet</span>
        )}
      </span>
    </button>
  )
}

const styles = stylex.create({
  card: {
    display: "flex",
    flexDirection: "column",
    gap: space.s2,
    width: "100%",
    margin: 0,
    borderColor: { default: color.border, ":hover": color.accent },
    backgroundColor: { default: color.surface, ":hover": color.surfaceHover },
    fontFamily: font.ui,
    color: color.textPrimary,
    textAlign: "start",
  },
  head: { display: "flex", justifyContent: "space-between", gap: space.s2 },
  title: { fontSize: font.sm, fontWeight: 600, color: color.textSecondary },
  note: {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: 2,
    overflow: "hidden",
    fontSize: font.base,
    lineHeight: font.lineHeight,
  },
  pills: { display: "flex", flexWrap: "wrap", gap: "6px" },
  pill: { paddingBlock: "3px", paddingInline: space.s2, borderRadius: radius.pill, fontSize: font.sm },
  top: { backgroundColor: color.accentSoft, color: color.accentSoftText },
  count: { backgroundColor: color.surfaceMuted, color: color.textSecondary },
})
