import * as stylex from "@stylexjs/stylex"
import { useId } from "react"
import { CaseCard } from "../molecules/CaseCard"
import { color, font, space } from "../theme/tokens.stylex"

export type CaseSummary = { id: string; title: string; when: string; findings: number; note: string; top: string }

type Props = { cases: CaseSummary[]; onOpen: (id: string) => void }

export function RecentCases({ cases, onOpen }: Props) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} {...stylex.props(styles.root)}>
      <div {...stylex.props(styles.head)}>
        <h2 id={titleId} {...stylex.props(styles.title)}>
          Recent cases
        </h2>
        <span {...stylex.props(styles.meta)}>Saved on this laptop.</span>
      </div>
      {cases.length === 0 ? (
        <p {...stylex.props(styles.empty)}>No cases yet. Each note you analyse is saved here.</p>
      ) : (
        <ul {...stylex.props(styles.grid)}>
          {cases.map((item) => (
            <li key={item.id} {...stylex.props(styles.item)}>
              <CaseCard
                title={item.title}
                when={item.when}
                findings={item.findings}
                note={item.note}
                top={item.top}
                onOpen={() => onOpen(item.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    width: "100%",
    maxWidth: "872px",
    marginInline: "auto",
    fontFamily: font.ui,
  },
  head: { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: space.s3 },
  title: { margin: 0, fontSize: font.lg, fontWeight: 600, color: color.textPrimary },
  meta: { fontSize: font.sm, color: color.textMuted },
  empty: { margin: 0, fontSize: font.md, color: color.textMuted },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "14px",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  item: { display: "flex" },
})
