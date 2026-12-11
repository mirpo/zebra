import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { CaseNotFoundView } from "./CaseNotFoundView"

const meta = {
  title: "Pages/CaseNotFoundView",
  component: CaseNotFoundView,
} satisfies Meta<typeof CaseNotFoundView>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Case not found.")
    await expect(canvas.getByRole("link", { name: "Back to cases" })).toHaveAttribute("href", "/")
  },
}
