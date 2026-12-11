import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { TextArea } from "./TextArea"

const meta = {
  title: "Atoms/TextArea",
  component: TextArea,
  args: {
    label: "Clinical notes",
    value: "",
    placeholder: "Paste the clinical notes here",
    onValueChange: fn(),
  },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return (
      <TextArea
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next)
          args.onValueChange(next)
        }}
      />
    )
  },
} satisfies Meta<typeof TextArea>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas, args }) => {
    const field = canvas.getByRole("textbox", { name: "Clinical notes" })
    await userEvent.type(field, "Tall stature")
    await expect(field).toHaveValue("Tall stature")
    await expect(args.onValueChange).toHaveBeenLastCalledWith("Tall stature")
    await userEvent.clear(field)
  },
}

export const Filled: Story = {
  args: { value: "12-year-old with tall stature, arachnodactyly and lens subluxation." },
}

export const ByKeyboard: Story = {
  play: async ({ canvas }) => {
    await userEvent.tab()
    await expect(canvas.getByRole("textbox", { name: "Clinical notes" })).toHaveFocus()
  },
}
