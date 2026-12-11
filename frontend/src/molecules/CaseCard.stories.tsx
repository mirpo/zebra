import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { NOTE, PRESENT } from "../fixtures/marfan"
import { CaseCard } from "./CaseCard"

const meta = {
  title: "Molecules/CaseCard",
  component: CaseCard,
  args: {
    title: "Boy, 12",
    when: "today 10:42",
    findings: PRESENT.length,
    note: NOTE,
    top: "Marfan syndrome",
    onOpen: fn(),
  },
  render: (args) => (
    <div style={{ maxWidth: 360 }}>
      <CaseCard {...args} />
    </div>
  ),
} satisfies Meta<typeof CaseCard>
export default meta
type Story = StoryObj<typeof meta>

export const Recent: Story = {
  play: async ({ canvas, args }) => {
    const card = canvas.getByRole("button", { name: /^Boy, 12 ?today 10:42/ })
    await expect(canvas.getByText("Top: Marfan syndrome")).toHaveStyle({ borderRadius: "999px" })
    await expect(canvas.getByText("4 findings")).toHaveStyle({ borderRadius: "999px" })
    await userEvent.click(card)
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const NotRead: Story = {
  args: { top: "", findings: 0 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Not analysed yet")).toBeVisible()
    await expect(canvas.queryByText(/^Top:/)).toBeNull()
    await expect(canvas.queryByText("0 findings")).toBeNull()
  },
}
