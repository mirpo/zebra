import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { NOTE } from "../fixtures/marfan"
import { NoteFooter } from "./NoteFooter"

const meta = {
  title: "Molecules/NoteFooter",
  component: NoteFooter,
  args: { value: "", reading: false, onRead: fn() },
} satisfies Meta<typeof NoteFooter>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/\/ 20,000$/)).toBeNull()
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.queryByText("Write or paste a note first.")).toBeNull()
  },
}

export const Blank: Story = {
  args: { value: " \n\t " },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.queryByText("Write or paste a note first.")).toBeNull()
  },
}

export const Fine: Story = {
  args: { value: NOTE },
  play: async ({ canvas, args }) => {
    await expect(canvas.queryByText("Write or paste a note first.")).toBeNull()
    await expect(canvas.queryByRole("alert")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Analyse" }))
    await expect(args.onRead).toHaveBeenCalledOnce()
  },
}

export const OverLimit: Story = {
  args: { value: "a".repeat(20_001) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("20,001 / 20,000")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
    await expect(canvas.getByRole("alert")).toHaveTextContent("Shorten the note to 20,000 characters.")
  },
}

export const EmojiAtLimit: Story = {
  args: { value: `${"a".repeat(19_999)}🦓` },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("20,000 / 20,000")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeEnabled()
    await expect(canvas.queryByRole("alert")).toBeNull()
  },
}

export const EmojiOverLimit: Story = {
  args: { value: `${"a".repeat(20_000)}🦓` },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("20,001 / 20,000")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
  },
}
