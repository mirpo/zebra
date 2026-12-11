import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { EXAMPLES } from "../data/examples"
import { StartHero } from "./StartHero"

const meta = {
  title: "Organisms/StartHero",
  component: StartHero,
  args: { value: "", reading: false, modelDown: false, examples: EXAMPLES, onValueChange: fn(), onRead: fn() },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return (
      <StartHero
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next)
          args.onValueChange(next)
        }}
      />
    )
  },
} satisfies Meta<typeof StartHero>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 1, name: "Which patient doesn't add up?" })).toBeVisible()
    const label = canvas.getByText("Research prototype.")
    await expect(label.tagName).toBe("STRONG")
    await expect(label.parentElement).toHaveTextContent(
      "Research prototype. The list is AI suggestions to discuss with a specialist, not a diagnosis. Use made-up or anonymised notes.",
    )
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.queryByRole("alert")).toBeNull()
  },
}

export const ModelDown: Story = {
  args: { modelDown: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "MedGemma 2 isn't running, so the note can't be analysed. Start it with make start.",
    )
  },
}

export const ExampleInteraction: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Tall boy, 12, long fingers" }))
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(EXAMPLES[0]?.text ?? "")
    await userEvent.click(canvas.getByRole("button", { name: "Analyse" }))
    await expect(args.onRead).toHaveBeenCalledOnce()
  },
}

export const BlankNote: Story = {
  args: { value: "   " },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.queryByText("Write or paste a note first.")).toBeNull()
  },
}

export const FooterLayout: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/\/ 20,000$/)).toBeNull()
    await expect(canvas.queryByText(/to analyse$/)).toBeNull()
    const card = canvas.getByRole("textbox", { name: "Patient note" }).parentElement
    const disclaimer = canvas.getByText("Research prototype.").parentElement
    await expect(card?.contains(disclaimer ?? null)).toBe(false)
  },
}

export const ShortcutAnalyses: Story = {
  play: async ({ canvas, args }) => {
    const field = canvas.getByRole("textbox", { name: "Patient note" })
    await userEvent.click(field)
    await userEvent.keyboard("{Meta>}{Enter}{/Meta}")
    await expect(args.onRead).not.toHaveBeenCalled()
    await userEvent.type(field, "A tall boy.")
    await userEvent.keyboard("{Meta>}{Enter}{/Meta}")
    await expect(args.onRead).toHaveBeenCalledOnce()
    await userEvent.keyboard("{Control>}{Enter}{/Control}")
    await expect(args.onRead).toHaveBeenCalledTimes(2)
  },
}
