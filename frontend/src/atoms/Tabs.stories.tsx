import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { Tabs } from "./Tabs"

const meta = {
  title: "Atoms/Tabs",
  component: Tabs,
  args: { value: "ai", onValueChange: fn() },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    return (
      <Tabs
        value={value}
        onValueChange={(next) => {
          setValue(next)
          args.onValueChange(next)
        }}
      />
    )
  },
} satisfies Meta<typeof Tabs>
export default meta
type Story = StoryObj<typeof meta>

export const MedGemmasView: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("tab", { name: "MedGemma's view" })).toHaveAttribute("aria-selected", "true")
    const graph = canvas.getByRole("tab", { name: "Graph match" })
    await userEvent.click(graph)
    await expect(args.onValueChange).toHaveBeenCalledWith("graph")
    await expect(graph).toHaveAttribute("aria-selected", "true")
    await userEvent.click(canvas.getByRole("tab", { name: "MedGemma's view" }))
  },
}

export const GraphMatch: Story = { args: { value: "graph" } }

export const ByKeyboard: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole("tab", { name: "MedGemma's view" })).toHaveFocus()
    await userEvent.keyboard("{ArrowRight}")
    const graph = canvas.getByRole("tab", { name: "Graph match" })
    await expect(graph).toHaveFocus()
    await expect(args.onValueChange).toHaveBeenCalledWith("graph")
    await userEvent.keyboard("{ArrowLeft}")
    await expect(canvas.getByRole("tab", { name: "MedGemma's view" })).toHaveFocus()
    await expect(args.onValueChange).toHaveBeenLastCalledWith("ai")
  },
}
