import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { Dots } from "./Dots"

const meta = {
  title: "Atoms/Dots",
  component: Dots,
  args: { slots: ["answered", "answered", "open", "open", "open"], current: 2, onSelect: fn() },
} satisfies Meta<typeof Dots>
export default meta
type Story = StoryObj<typeof meta>

export const InProgress: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("group", { name: "Question 3 of 5, 2 answered" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Question 3" })).toHaveAttribute("aria-current", "step")
    await userEvent.click(canvas.getByRole("button", { name: "Question 5" }))
    await expect(args.onSelect).toHaveBeenCalledWith(4)
  },
}

export const Start: Story = {
  args: { slots: ["open", "open", "open", "open", "open"], current: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Question 1 of 5, 0 answered" })).toBeVisible()
  },
}

export const AllDone: Story = {
  args: { slots: ["answered", "answered", "answered", "answered", "answered"], current: -1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "5 of 5 done: 5 answered" })).toBeVisible()
  },
}

export const Skipped: Story = {
  args: { slots: ["answered", "skipped", "open", "open", "open"], current: 2 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Question 3 of 5, 1 answered, 1 skipped" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Question 2, skipped" })).toBeVisible()
  },
}
