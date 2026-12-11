import * as stylex from "@stylexjs/stylex"
import { Notice } from "../atoms/Notice"
import { font } from "../theme/tokens.stylex"

export function CaseNotFoundView() {
  return (
    <main {...stylex.props(styles.main)}>
      <Notice tone="warn">
        Case not found. <a href="/">Back to cases</a>
      </Notice>
    </main>
  )
}

const styles = stylex.create({
  main: {
    maxWidth: "920px",
    marginInline: "auto",
    paddingBlock: "88px 48px",
    paddingInline: "24px",
    fontFamily: font.ui,
  },
})
