import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { ProgressBar } from "./ProgressBar"

const meta = {
  title: "Atoms/ProgressBar",
  component: ProgressBar,
  args: { label: "MedGemma 2 is finding the facts in the note" },
} satisfies Meta<typeof ProgressBar>
export default meta
type Story = StoryObj<typeof meta>

export const Indeterminate: Story = {
  play: async ({ canvas }) => {
    const bar = canvas.getByRole("progressbar", { name: "MedGemma 2 is finding the facts in the note" })
    await expect(bar).not.toHaveAttribute("aria-valuenow")
    await expect(canvas.getByText("MedGemma 2 is finding the facts in the note")).toBeVisible()
  },
}
