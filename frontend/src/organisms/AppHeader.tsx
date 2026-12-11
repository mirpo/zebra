import * as stylex from "@stylexjs/stylex"
import { ArrowLeft } from "lucide-react"
import { control } from "../atoms/control"
import { StatusPill } from "../atoms/StatusPill"
import { color, font, radius, space } from "../theme/tokens.stylex"

type Props = {
  model: "ready" | "down"
  diseases: number
  casesHref?: string
}

export function AppHeader({ model, diseases, casesHref }: Props) {
  return (
    <header {...stylex.props(styles.bar)}>
      <a href="/" {...stylex.props(control.focus, styles.brand)}>
        <img src="/logo.png" alt="" width={40} height={40} />
        Zebra Path
      </a>
      {casesHref && (
        <a href={casesHref} {...stylex.props(control.focus, styles.back)}>
          <ArrowLeft size={14} aria-hidden />
          Cases
        </a>
      )}
      <p {...stylex.props(styles.framing)}>Private first · AI suggestions, not a diagnosis · Runs on this laptop</p>
      <div {...stylex.props(styles.pills)}>
        <StatusPill label={`Graph · ${diseases.toLocaleString("en-US")} diseases`} tone="neutral" />
        <StatusPill
          label={model === "ready" ? "MedGemma 2 · ready" : "MedGemma 2 · not running"}
          tone={model === "ready" ? "ok" : "down"}
        />
      </div>
    </header>
  )
}

const styles = stylex.create({
  bar: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.s4,
    minHeight: "60px",
    boxSizing: "border-box",
    paddingBlock: space.s2,
    paddingInline: space.s6,
    backgroundColor: color.surface,
    borderBottomWidth: "1px",
    borderBottomStyle: "solid",
    borderBottomColor: color.border,
    fontFamily: font.ui,
  },
  brand: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.s2,
    fontFamily: font.display,
    fontSize: font.xxl,
    fontWeight: 600,
    letterSpacing: "-0.01em",
    color: color.textPrimary,
    textDecoration: "none",
    borderRadius: radius.sm,
  },
  back: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.s1,
    minHeight: "32px",
    paddingInline: space.s2,
    borderRadius: radius.md,
    backgroundColor: { default: "transparent", ":hover": color.surfaceMuted },
    fontSize: font.md,
    fontWeight: 500,
    color: color.textPrimary,
    textDecoration: "none",
  },
  framing: { flexGrow: 1, flexShrink: 1, flexBasis: "300px", margin: 0, fontSize: font.md, color: color.textMuted },
  pills: { display: "flex", flexWrap: "wrap", gap: space.s2 },
})
