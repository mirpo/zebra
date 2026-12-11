import * as stylex from "@stylexjs/stylex"
import { Tabs as Base, TabsList, TabsTab } from "@ui-sdk/react/tabs"
import { Sparkles } from "lucide-react"
import { color, font, radius, space } from "../theme/tokens.stylex"
import { control } from "./control"

export type Order = "ai" | "graph"
type Props = { value: Order; onValueChange: (value: Order) => void; aiDisabled?: boolean }

export function Tabs({ value, onValueChange, aiDisabled = false }: Props) {
  return (
    <Base<Order> value={value} onValueChange={(next) => next && onValueChange(next)}>
      <TabsList aria-label="Ranking view" {...stylex.props(styles.list)}>
        <TabsTab value="ai" disabled={aiDisabled} {...stylex.props(control.interactive, control.focus, styles.tab)}>
          <Sparkles size={14} aria-hidden {...stylex.props(styles.aiIcon)} />
          MedGemma's view
        </TabsTab>
        <TabsTab value="graph" {...stylex.props(control.interactive, control.focus, styles.tab)}>
          Graph match
        </TabsTab>
      </TabsList>
    </Base>
  )
}

const styles = stylex.create({
  list: {
    display: "inline-flex",
    gap: space.s1,
    padding: "3px",
    borderRadius: radius.md,
    backgroundColor: color.surfaceMuted,
  },
  tab: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.s1,
    minHeight: "28px",
    paddingBlock: 0,
    paddingInline: space.s3,
    borderWidth: 0,
    borderRadius: radius.sm,
    fontFamily: font.ui,
    fontSize: font.md,
    fontWeight: { default: 500, ":is([data-selected])": 600 },
    color: { default: color.textSecondary, ":is([data-selected])": color.textPrimary },
    backgroundColor: { default: "transparent", ":is([data-selected])": color.surface },
    boxShadow: { default: "none", ":is([data-selected])": `0 1px 2px ${color.borderStrong}` },
    opacity: { default: 1, ":is([data-disabled])": 0.6 },
    whiteSpace: "nowrap",
  },
  aiIcon: { color: color.ai },
})
