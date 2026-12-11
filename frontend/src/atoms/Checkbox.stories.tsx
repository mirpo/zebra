import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { Checkbox } from "./Checkbox"

const meta = {
  title: "Atoms/Checkbox",
  component: Checkbox,
  args: { label: "Lens subluxation", checked: true, onCheckedChange: fn() },
  render: function Render(args) {
    const [checked, setChecked] = useState(args.checked)
    return (
      <Checkbox
        {...args}
        checked={checked}
        onCheckedChange={(next) => {
          setChecked(next)
          args.onCheckedChange(next)
        }}
      />
    )
  },
} satisfies Meta<typeof Checkbox>
export default meta
type Story = StoryObj<typeof meta>

export const On: Story = {
  play: async ({ canvas, args }) => {
    const box = canvas.getByRole("checkbox", { name: "Lens subluxation" })
    await expect(box).toBeChecked()
    await userEvent.click(box)
    await expect(box).not.toBeChecked()
    await expect(args.onCheckedChange).toHaveBeenCalledWith(false)
    await userEvent.click(box)
  },
}

export const Off: Story = { args: { checked: false } }

export const ByKeyboard: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab()
    await userEvent.keyboard(" ")
    await expect(canvas.getByRole("checkbox", { name: "Lens subluxation" })).not.toBeChecked()
  },
}
