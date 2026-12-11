import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent, waitFor } from "storybook/test"
import { AI_ORDER, EXTRACTED, GRAPH_TOP10, MARFAN_PATH, NOTE, QUESTIONS } from "../fixtures/marfan"
import { CasePageView } from "./CasePageView"

const meta = {
  title: "Pages/CasePageView",
  component: CasePageView,
  decorators: [(Story) => <div style={{ margin: -24 }}>{Story()}</div>],
  args: {
    model: "ready",
    diseases: 12_867,
    note: NOTE,
    reading: false,
    extracted: null,
    offIds: [],
    questions: [],
    answers: [],
    graph: null,
    ai: null,
    rerankPending: false,
    ranking: false,
    aiUnavailable: null,
    paths: {},
    onNoteChange: fn(),
    onCancelEdit: fn(),
    onRead: fn(),
    onToggle: fn(),
    onAnswer: fn(),
  },
} satisfies Meta<typeof CasePageView>
export default meta
type Story = StoryObj<typeof meta>

const read = {
  extracted: EXTRACTED,
  questions: QUESTIONS,
  graph: GRAPH_TOP10,
  ai: AI_ORDER,
  paths: { "OMIM:154700": MARFAN_PATH },
}

export const BeforeRead: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Cases" })).toHaveAttribute("href", "/")
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(NOTE)
    await expect(canvas.getByText(/^Findings appear here after you analyse the note\./)).toBeVisible()
    await expect(canvas.getByText("The ranked diseases appear here after you analyse the note.")).toBeVisible()
  },
}

export const Reading: Story = {
  args: { reading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analysing…" })).toBeDisabled()
  },
}

export const ReadingNewNote: Story = {
  args: { reading: true, questions: QUESTIONS },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Questions that would move the list")).toBeNull()
  },
}

export const ReadNothingFound: Story = {
  args: { ...read, extracted: { ...EXTRACTED, present: [], absent: [], genes: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("Questions that would move the list")).toBeNull()
  },
}

export const Read: Story = {
  args: read,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "MedGemma's view" })).toBeVisible()
    await expect(canvas.getByText("1 of 5")).toBeVisible()
    const line = () => canvas.getByRole("main").querySelector(":scope > svg")
    await expect(line()).toBeNull()
    await userEvent.hover(canvas.getByRole("checkbox", { name: "Arachnodactyly" }))
    await waitFor(() => expect(line()?.querySelector("path")).toBeInstanceOf(SVGPathElement))
  },
}

export const SharedQuote: Story = {
  args: {
    ...read,
    extracted: {
      ...EXTRACTED,
      present: [
        ...EXTRACTED.present,
        {
          id: "HP:0001519",
          name: "Disproportionate tall stature",
          quotes: [{ text: "My 12-year-old son is very tall", start: 0, end: 31 }],
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    const line = () => canvas.getByRole("main").querySelector(":scope > svg")
    await expect(canvas.getAllByRole("button", { name: /^My 12-year-old son is very tall / })).toHaveLength(1)
    for (const name of ["Tall stature", "Disproportionate tall stature"]) {
      await userEvent.hover(canvas.getByRole("checkbox", { name }))
      await waitFor(() => expect(line()?.querySelector("path")).toBeInstanceOf(SVGPathElement))
      await userEvent.unhover(canvas.getByRole("checkbox", { name }))
      await waitFor(() => expect(line()).toBeNull())
    }
  },
}

export const PresentAndAbsent: Story = {
  args: {
    ...read,
    note: "Fever now.\nNo fever before.",
    extracted: {
      ...EXTRACTED,
      present: [{ id: "HP:0001945", name: "Fever", quotes: [{ text: "Fever now.", start: 0, end: 10 }] }],
      absent: [{ id: "HP:0001945", name: "Fever", quotes: [{ text: "No fever before.", start: 11, end: 27 }] }],
    },
  },
  play: async ({ canvas }) => {
    const main = canvas.getByRole("main")
    const startY = () => Number(main.querySelector(":scope > svg path")?.getAttribute("d")?.split(" ")[2])
    const rows = canvas.getAllByRole("checkbox", { name: "Fever" })
    for (const [i, quote] of ["Fever now.", "No fever before."].entries()) {
      const box = canvas.getByRole("button", { name: `${quote} (finding: Fever)` }).getBoundingClientRect()
      const y = box.top + box.height / 2 - main.getBoundingClientRect().top
      await userEvent.hover(rows[i] as HTMLElement)
      await waitFor(() => expect(startY()).toBeCloseTo(y, 0))
      await userEvent.unhover(rows[i] as HTMLElement)
    }
  },
}

export const Reranking: Story = {
  args: { ...read, rerankPending: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("progressbar", { name: "MedGemma 2 is weighing the top 10 against the note" }),
    ).toBeVisible()
  },
}

export const ModelDown: Story = {
  args: { model: "down", aiUnavailable: "The model is not running, so this is the graph match." },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("MedGemma 2 · not running")).toBeVisible()
    await expect(canvas.getAllByRole("alert")[0]).toHaveTextContent("MedGemma 2 isn't running")
  },
}

export const Invalid: Story = {
  args: { extracted: { ...EXTRACTED, present: [], valid: false }, questions: QUESTIONS },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Couldn't read the model's reply. Try again.")
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(NOTE)
    await expect(canvas.queryByText("Questions that would move the list")).toBeNull()
  },
}

export const PathOpen: Story = {
  args: read,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Marfan syndrome/ }))
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toBeVisible()
  },
}

export const WideColumns: Story = {
  args: read,
  render: (args) => (
    <div style={{ width: 1440 }}>
      <CasePageView {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [note, findings, differential] = Array.from(canvasElement.querySelectorAll("main > div"), (c) =>
      c.getBoundingClientRect(),
    )
    await expect(note?.width).toBeGreaterThanOrEqual(420)
    await expect(findings?.width).toBeGreaterThanOrEqual(440)
    await expect(differential?.top).toBe(note?.top)
  },
}
