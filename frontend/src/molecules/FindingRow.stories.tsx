import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { PRESENT } from "../fixtures/marfan"
import { FindingRow } from "./FindingRow"

const term = PRESENT[2] ?? { id: "HP:0001166", name: "Arachnodactyly" }

const meta = {
  title: "Molecules/FindingRow",
  component: FindingRow,
  args: { term, on: true, lit: false, onToggle: fn(), onLight: fn() },
  render: function Render(args) {
    const [on, setOn] = useState(args.on)
    return (
      <FindingRow
        {...args}
        on={on}
        onToggle={(next) => {
          setOn(next)
          args.onToggle(next)
        }}
      />
    )
  },
} satisfies Meta<typeof FindingRow>
export default meta
type Story = StoryObj<typeof meta>

export const On: Story = {
  play: async ({ canvas, args }) => {
    const box = canvas.getByRole("checkbox", { name: "Arachnodactyly" })
    await expect(canvas.getByText("HP:0001166")).toBeVisible()
    await userEvent.click(box)
    await expect(args.onToggle).toHaveBeenCalledWith(false)
    await expect(box).not.toBeChecked()
    await userEvent.click(box)
  },
}

export const Off: Story = { args: { on: false } }

export const Lit: Story = { args: { lit: true } }

export const Lights: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.hover(canvas.getByText("Arachnodactyly"))
    await expect(args.onLight).toHaveBeenLastCalledWith("HP:0001166")
    await userEvent.unhover(canvas.getByText("Arachnodactyly"))
    await expect(args.onLight).toHaveBeenLastCalledWith(null)
    await userEvent.tab()
    await expect(args.onLight).toHaveBeenLastCalledWith("HP:0001166")
  },
}

export const NameToggles: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByText(term.name))
    await expect(args.onToggle).toHaveBeenCalledWith(false)
    await expect(canvas.getByRole("checkbox", { name: term.name })).not.toBeChecked()
  },
}

export const LongNameWithTag: Story = {
  args: {
    term: { id: "HP:0000496", name: "Abnormality of eye movement and of the extraocular muscles" },
    tag: "from your answer",
  },
  render: (args) => (
    <div style={{ width: 380 }}>
      <FindingRow {...args} />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector("[data-finding]") as HTMLElement
    await expect(row.scrollWidth).toBeLessThanOrEqual(row.clientWidth)
    const id = canvas.getByText("HP:0000496")
    const tag = canvas.getByText("from your answer")
    await expect(id.getBoundingClientRect().height).toBeLessThan(24)
    const name = canvas.getByText(/^Abnormality/)
    await expect(tag.getBoundingClientRect().top).toBeGreaterThanOrEqual(name.getBoundingClientRect().bottom - 1)
    await expect(name.getBoundingClientRect().height).toBeLessThan(80)
  },
}
