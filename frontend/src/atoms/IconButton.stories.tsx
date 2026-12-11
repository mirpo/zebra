import type { Meta, StoryObj } from "@storybook/react-vite"
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { expect, fn, userEvent } from "storybook/test"
import { IconButton } from "./IconButton"

const meta = {
  title: "Atoms/IconButton",
  component: IconButton,
  args: { label: "Next finding", icon: ChevronRight, onClick: fn() },
} satisfies Meta<typeof IconButton>
export default meta
type Story = StoryObj<typeof meta>

export const Next: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Next finding" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Previous: Story = { args: { label: "Previous finding", icon: ChevronLeft } }

export const Expand: Story = { args: { label: "Show details", icon: ChevronDown } }

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole("button", { name: "Next finding" })
    await expect(button).toBeDisabled()
    await userEvent.click(button, { pointerEventsCheck: 0 })
    await expect(args.onClick).not.toHaveBeenCalled()
  },
}

export const ByKeyboard: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole("button", { name: "Next finding" })).toHaveFocus()
    await userEvent.keyboard("{Enter}")
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}
