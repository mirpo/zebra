import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { NOTE } from "../fixtures/marfan"
import { NoteInput } from "./NoteInput"

const meta = {
  title: "Molecules/NoteInput",
  component: NoteInput,
  args: { value: "", reading: false, read: false, onValueChange: fn(), onRead: fn() },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return (
      <NoteInput
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next)
          args.onValueChange(next)
        }}
      />
    )
  },
} satisfies Meta<typeof NoteInput>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas, args }) => {
    const read = canvas.getByRole("button", { name: "Analyse" })
    await expect(read).toBeDisabled()
    const field = canvas.getByRole("textbox", { name: "Patient note" })
    await expect(field).toHaveAttribute("placeholder", expect.stringMatching(/^Describe the patient in plain words/))
    await userEvent.type(field, "Tall boy")
    await expect(read).toBeEnabled()
    await expect(canvas.queryByText(/\/ 20,000$/)).toBeNull()
    await userEvent.click(read)
    await expect(args.onRead).toHaveBeenCalledOnce()
    await userEvent.clear(field)
  },
}

export const Filled: Story = { args: { value: NOTE } }

export const ReadOnce: Story = {
  args: { value: NOTE, read: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analyse again" })).toBeEnabled()
  },
}

export const Reading: Story = {
  args: { value: NOTE, reading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analysing…" })).toBeDisabled()
    await expect(canvas.getByRole("progressbar", { name: "MedGemma 2 is finding the facts in the note" })).toBeVisible()
    await expect(canvas.queryByText(/^Step \d/)).toBeNull()
    await expect(canvas.queryByRole("status")).toBeNull()
    const field = canvas.getByRole("textbox", { name: "Patient note" })
    await expect(field).toHaveAttribute("readonly")
    await userEvent.type(field, " typed")
    await expect(field).toHaveValue(NOTE)
  },
}

export const OverLimit: Story = {
  args: { value: "a".repeat(20_001) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.getByText("20,001 / 20,000")).toBeVisible()
    await expect(canvas.getByRole("alert")).toHaveTextContent("Shorten the note to 20,000 characters.")
  },
}

export const BlankNote: Story = {
  args: { value: "   " },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.queryByText("Write or paste a note first.")).toBeNull()
  },
}

export const OpensTall: Story = {
  play: async ({ canvas }) => {
    const field = canvas.getByRole("textbox", { name: "Patient note" })
    await expect(field.getBoundingClientRect().height).toBeGreaterThanOrEqual(260)
  },
}
