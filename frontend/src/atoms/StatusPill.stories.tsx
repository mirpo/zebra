import type { Meta, StoryObj } from "@storybook/react-vite"
import { StatusPill } from "./StatusPill"

const meta = {
  title: "Atoms/StatusPill",
  component: StatusPill,
  args: { label: "MedGemma 2 · ready", tone: "ok" },
} satisfies Meta<typeof StatusPill>
export default meta
type Story = StoryObj<typeof meta>

export const Ok: Story = {}

export const Down: Story = { args: { label: "MedGemma 2 · not running", tone: "down" } }

export const Neutral: Story = { args: { label: "Graph · 12,867 diseases", tone: "neutral" } }
