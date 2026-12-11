import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { ScoreBar } from "./ScoreBar"

const meta = {
  title: "Atoms/ScoreBar",
  component: ScoreBar,
  args: { score: 7.46, max: 10, label: "Match score" },
} satisfies Meta<typeof ScoreBar>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const meter = canvas.getByRole("meter", { name: "Match score" })
    await expect(meter).toHaveAttribute("aria-valuenow", "7.46")
    await expect(meter).toHaveAttribute("aria-valuemin", "0")
    await expect(meter).toHaveAttribute("aria-valuemax", "10")
    await expect(meter).toHaveTextContent("7.5")
  },
}

export const AiTone: Story = {
  args: { tone: "ai" },
  play: async ({ canvas }) => {
    const fill = canvas.getByRole("meter", { name: "Match score" }).firstElementChild?.firstElementChild
    await expect(fill).toHaveStyle({ backgroundColor: "rgb(29, 78, 216)" })
  },
}

export const Empty: Story = { args: { score: 0 } }

export const OverMax: Story = {
  args: { score: 12 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("meter", { name: "Match score" })).toHaveTextContent("12.0")
  },
}
