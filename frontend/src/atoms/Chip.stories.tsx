import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { Chip } from "./Chip"

const meta = {
  title: "Atoms/Chip",
  component: Chip,
  args: { children: "Tall boy, 12" },
} satisfies Meta<typeof Chip>
export default meta
type Story = StoryObj<typeof meta>

export const Neutral: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Tall boy, 12")).toBeVisible()
    await expect(canvas.queryByRole("button")).toBeNull()
  },
}

export const Accent: Story = { args: { tone: "accent", children: "FBN1" } }

export const Clickable: Story = {
  args: { onClick: fn() },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Tall boy, 12" }))
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const ByKeyboard: Story = {
  args: { onClick: fn() },
  play: async ({ canvas, args }) => {
    await userEvent.tab()
    await expect(canvas.getByRole("button", { name: "Tall boy, 12" })).toHaveFocus()
    await userEvent.keyboard("{Enter}")
    await expect(args.onClick).toHaveBeenCalledOnce()
  },
}

export const Titled: Story = {
  args: { title: "Gene", children: "FBN1" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("FBN1")).toHaveAttribute("title", "Gene")
  },
}

const refs: { plain?: HTMLElement | null; button?: HTMLElement | null } = {}

export const PlainRef: Story = {
  render: (args) => (
    <Chip
      {...args}
      ref={(el) => {
        refs.plain = el
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(refs.plain).toBe(canvas.getByText("Tall boy, 12"))
  },
}

export const ButtonRef: Story = {
  args: { onClick: fn() },
  render: (args) => (
    <Chip
      {...args}
      ref={(el) => {
        refs.button = el
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(refs.button).toBe(canvas.getByRole("button", { name: "Tall boy, 12" }))
  },
}
