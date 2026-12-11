import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { Button } from "./Button"

const meta = {
  title: "Atoms/Button",
  component: Button,
  args: { children: "Read", onClick: fn() },
} satisfies Meta<typeof Button>
export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {
  args: { variant: "primary" },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Read" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Secondary: Story = { args: { children: "No" } }

export const Ghost: Story = { args: { variant: "ghost", children: "Skip" } }

export const Working: Story = { args: { variant: "primary", children: "Reading…", disabled: true } }

export const Disabled: Story = {
  args: { variant: "primary", disabled: true },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole("button", { name: "Read" })
    await expect(button).toBeDisabled()
    await userEvent.click(button, { pointerEventsCheck: 0 })
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}

export const ByKeyboard: Story = {
  args: { variant: "primary" },
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole("button", { name: "Read" })).toHaveFocus()
    await userEvent.keyboard("{Enter}")
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
