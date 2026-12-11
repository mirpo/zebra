import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { NOTE, PRESENT } from "../fixtures/marfan"
import { MarkedNote } from "./MarkedNote"

const meta = {
  title: "Molecules/MarkedNote",
  component: MarkedNote,
  args: { text: NOTE, findings: PRESENT, offIds: [], litId: null, onLight: fn(), onEdit: fn() },
  render: function Render(args) {
    const [litId, setLitId] = useState(args.litId)
    return (
      <MarkedNote
        {...args}
        litId={litId}
        onLight={(id) => {
          setLitId(id)
          args.onLight(id)
        }}
      />
    )
  },
} satisfies Meta<typeof MarkedNote>
export default meta
type Story = StoryObj<typeof meta>

export const Marked: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("Underlined words became findings. Hover one to see which.")).toBeVisible()
    await userEvent.hover(canvas.getByText("his fingers are really long"))
    await expect(args.onLight).toHaveBeenLastCalledWith("HP:0001166")
    await userEvent.unhover(canvas.getByText("his fingers are really long"))
    await expect(args.onLight).toHaveBeenLastCalledWith(null)
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }))
    await expect(args.onEdit).toHaveBeenCalledOnce()
  },
}

export const Lit: Story = { args: { litId: "HP:0001083" } }

export const ByKeyboard: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole("button", { name: "Edit" })).toHaveFocus()
    await userEvent.tab()
    await expect(
      canvas.getByRole("button", { name: "My 12-year-old son is very tall (finding: Tall stature)" }),
    ).toHaveFocus()
    await expect(args.onLight).toHaveBeenLastCalledWith("HP:0000098")
    await userEvent.keyboard("{Enter}")
    await expect(args.onLight).toHaveBeenLastCalledWith(null)
    await userEvent.keyboard(" ")
    await expect(args.onLight).toHaveBeenLastCalledWith("HP:0000098")
  },
}

export const SwitchedOff: Story = {
  args: { offIds: ["HP:0001533"] },
  play: async ({ canvas }) => {
    const off = canvas.getByRole("button", { name: /\(finding: Slender build\)/ })
    const on = canvas.getByRole("button", { name: /\(finding: Arachnodactyly\)/ })
    await expect(getComputedStyle(off).boxShadow).not.toBe(getComputedStyle(on).boxShadow)
  },
}

export const OverlappingQuotes: Story = {
  args: {
    findings: [
      ...PRESENT,
      { id: "HP:0000518", name: "Cataract", quotes: [{ text: "the lens in his eye", start: 95, end: 114 }] },
      { id: "HP:0001519", name: "Disproportionate tall stature" },
    ],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("button", { name: /\(finding: / })).toHaveLength(PRESENT.length)
  },
}

export const ClickFocused: Story = {
  play: async ({ canvas, args }) => {
    const quote = canvas.getByRole("button", { name: "My 12-year-old son is very tall (finding: Tall stature)" })
    quote.focus()
    await expect(args.onLight).toHaveBeenLastCalledWith("HP:0000098")
    await userEvent.click(quote)
    await expect(args.onLight).toHaveBeenLastCalledWith(null)
  },
}

export const AfterAnEmoji: Story = {
  args: {
    text: "📝 Fever now.",
    findings: [{ id: "HP:0001945", name: "Fever", quotes: [{ text: "Fever now.", start: 2, end: 12 }] }],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Fever now. (finding: Fever)" })).toBeVisible()
  },
}

export const OutOfRange: Story = {
  args: {
    text: "📝 Fever now.",
    findings: [{ id: "HP:0001945", name: "Fever", quotes: [{ text: "Fever now.", start: 2, end: 99 }] }],
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: /finding: Fever/ })).toBeNull()
  },
}
