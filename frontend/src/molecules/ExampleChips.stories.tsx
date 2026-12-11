import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { EXAMPLES } from "../data/examples"
import { ExampleChips } from "./ExampleChips"

const meta = {
  title: "Molecules/ExampleChips",
  component: ExampleChips,
  args: { examples: EXAMPLES, onPick: fn() },
} satisfies Meta<typeof ExampleChips>
export default meta
type Story = StoryObj<typeof meta>

export const Ten: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("Try an example:")).toBeVisible()
    for (const example of EXAMPLES) {
      await expect(canvas.getByRole("button", { name: example.label })).toBeVisible()
    }
    await expect(canvas.queryByRole("button", { name: /more$/ })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Tall boy, 12, long fingers" }))
    await expect(args.onPick).toHaveBeenCalledWith(EXAMPLES[0]?.text)
    await userEvent.click(canvas.getByRole("button", { name: "67, numb feet, thick heart" }))
    await expect(args.onPick).toHaveBeenLastCalledWith(EXAMPLES[8]?.text)
  },
}
