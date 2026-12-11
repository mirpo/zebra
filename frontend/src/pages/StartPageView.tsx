import * as stylex from "@stylexjs/stylex"
import { Notice } from "../atoms/Notice"
import { AppHeader } from "../organisms/AppHeader"
import { type CaseSummary, RecentCases } from "../organisms/RecentCases"
import { StartHero } from "../organisms/StartHero"
import { color, font } from "../theme/tokens.stylex"

type Props = {
  model: "ready" | "down"
  diseases: number
  examples: { label: string; text: string }[]
  cases: CaseSummary[]
  note: string
  onNoteChange: (note: string) => void
  onRead: () => void
  reading: boolean
  error: string | null
  onOpenCase: (id: string) => void
}

export function StartPageView({
  model,
  diseases,
  examples,
  cases,
  note,
  onNoteChange,
  onRead,
  reading,
  error,
  onOpenCase,
}: Props) {
  return (
    <div {...stylex.props(styles.root)}>
      <AppHeader model={model} diseases={diseases} />
      <main {...stylex.props(styles.main)}>
        {error && <Notice tone="warn">{error}</Notice>}
        <StartHero
          value={note}
          onValueChange={onNoteChange}
          onRead={onRead}
          reading={reading}
          modelDown={model === "down"}
          examples={examples}
        />
        <RecentCases cases={cases} onOpen={onOpenCase} />
      </main>
    </div>
  )
}

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    minHeight: "100vh",
    backgroundColor: color.bgApp,
    color: color.textPrimary,
    fontFamily: font.ui,
    fontSize: font.base,
    lineHeight: font.lineHeight,
  },
  main: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    gap: "40px",
    width: "100%",
    maxWidth: "920px",
    marginInline: "auto",
    paddingBlock: "88px 48px",
    paddingInline: "24px",
  },
})
