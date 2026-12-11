import type { Meta, StoryObj } from "@storybook/react-vite"
import * as stylex from "@stylexjs/stylex"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import type { Term } from "../api/types"
import { text } from "../atoms/text"
import { NOTE, PRESENT } from "../fixtures/marfan"
import { space } from "../theme/tokens.stylex"
import { FindingRow } from "./FindingRow"
import { HoverLine } from "./HoverLine"
import { MarkedNote } from "./MarkedNote"

const ABSENT_QUOTE = "No heart problems so far"
const FIVE_NOTE = `${NOTE} ${ABSENT_QUOTE}.`
const ABSENT_START = FIVE_NOTE.indexOf(ABSENT_QUOTE)
const ABSENT: Term = {
  id: "HP:0001626",
  name: "Abnormality of the cardiovascular system",
  quotes: [{ text: ABSENT_QUOTE, start: ABSENT_START, end: ABSENT_START + ABSENT_QUOTE.length }],
}

function Scene() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [rows] = useState(() => new Map<string, HTMLDivElement>())
  const [litId, setLitId] = useState<string | null>(null)
  const [on, setOn] = useState<Record<string, boolean>>({})
  const row = (term: Term) => (
    <FindingRow
      key={term.id}
      ref={(el) => {
        if (el) {
          rows.set(term.id, el)
        } else {
          rows.delete(term.id)
        }
      }}
      term={term}
      on={on[term.id] ?? true}
      lit={term.id === litId}
      onToggle={(next) => setOn((prev) => ({ ...prev, [term.id]: next }))}
      onLight={setLitId}
    />
  )
  const from = litId ? container?.querySelector<HTMLElement>(`[data-term="${litId}"]`) : null
  const to = litId ? rows.get(litId) : null
  return (
    <div ref={setContainer} {...stylex.props(styles.five)}>
      <div {...stylex.props(styles.note)}>
        <MarkedNote
          text={FIVE_NOTE}
          findings={[...PRESENT, ABSENT]}
          offIds={Object.keys(on).filter((id) => on[id] === false)}
          litId={litId}
          onLight={setLitId}
          onEdit={() => {}}
        />
      </div>
      <div {...stylex.props(styles.findings)}>
        <h3 {...stylex.props(text.label, styles.heading)}>Has</h3>
        {PRESENT.map(row)}
        <h3 {...stylex.props(text.label, styles.heading)}>Doesn't have</h3>
        {row(ABSENT)}
      </div>
      <div data-testid="line">
        <HoverLine container={container} from={from ?? null} to={to ?? null} />
      </div>
    </div>
  )
}

const meta = {
  title: "Molecules/HoverLine",
  component: Scene,
} satisfies Meta<typeof Scene>
export default meta
type Story = StoryObj<typeof meta>

export const FiveFindings: Story = {
  play: async ({ canvas }) => {
    const line = canvas.getByTestId("line")
    await expect(line.querySelector("svg")).toBeNull()
    await userEvent.hover(canvas.getByText("Abnormality of the cardiovascular system"))
    await expect(line.querySelector("path")?.getAttribute("d")).toMatch(/^M [\d.]+ [\d.]+ C /)
    await expect(line.querySelector("circle")).not.toBeNull()
    await userEvent.unhover(canvas.getByText("Abnormality of the cardiovascular system"))
    await expect(line.querySelector("svg")).toBeNull()
    await userEvent.hover(canvas.getByText("his fingers are really long"))
    await expect(line.querySelectorAll("path")).toHaveLength(1)
    const before = line.querySelector("path")?.getAttribute("d")
    ;(line.parentElement as HTMLElement).style.paddingLeft = "40px"
    await waitFor(() => expect(line.querySelector("path")?.getAttribute("d")).not.toBe(before))
  },
}

const styles = stylex.create({
  five: { position: "relative", display: "flex", gap: space.s8, alignItems: "flex-start" },
  note: { flexBasis: "360px", flexShrink: 0 },
  heading: { margin: 0, marginTop: space.s2 },
  findings: { flexBasis: "280px" },
})
