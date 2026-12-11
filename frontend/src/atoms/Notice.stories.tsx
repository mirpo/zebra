import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect } from "storybook/test"
import { Notice } from "./Notice"

const meta = {
  title: "Atoms/Notice",
  component: Notice,
  args: { tone: "ai", children: "These findings were read from your story by AI. Check them before you go on." },
} satisfies Meta<typeof Notice>
export default meta
type Story = StoryObj<typeof meta>

export const Ai: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("read from your story by AI")
  },
}

export const Warn: Story = {
  args: { tone: "warn", children: "This is not a diagnosis. Take it to a clinical geneticist." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("not a diagnosis")
  },
}

export const Info: Story = {
  args: { tone: "info", children: "Answers change the ranking as you go." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("Answers change the ranking")
  },
}
