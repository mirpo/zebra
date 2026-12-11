import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { AppHeader } from "./AppHeader"

const meta = {
  title: "Organisms/AppHeader",
  component: AppHeader,
  args: { model: "ready", diseases: 12_867 },
  render: (args) => (
    <div style={{ margin: -24 }}>
      <AppHeader {...args} />
    </div>
  ),
} satisfies Meta<typeof AppHeader>
export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("MedGemma 2 · ready")).toBeVisible()
    await expect(canvas.getByText("Graph · 12,867 diseases")).toBeVisible()
    await expect(
      canvas.getByText("Private first · AI suggestions, not a diagnosis · Runs on this laptop"),
    ).toBeVisible()
    await expect(canvas.queryByRole("link", { name: "Cases" })).toBeNull()
    await expect(canvas.getByRole("link", { name: "Zebra Path" })).toHaveAttribute("href", "/")
  },
}

export const ModelDown: Story = {
  args: { model: "down" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("MedGemma 2 · not running")).toBeVisible()
  },
}

export const OnCase: Story = {
  args: { casesHref: "/" },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Cases" })).toHaveAttribute("href", "/")
  },
}

export const SameHeightOnCase: Story = {
  render: (args) => (
    <div style={{ margin: -24, display: "flex", flexDirection: "column", gap: 8 }}>
      <article aria-label="Start page">
        <AppHeader {...args} />
      </article>
      <article aria-label="Case page">
        <AppHeader {...args} casesHref="/" />
      </article>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [start, onCase] = [...canvasElement.querySelectorAll("header")].map((h) => h.getBoundingClientRect().height)
    await expect(onCase).toBe(start)
  },
}
