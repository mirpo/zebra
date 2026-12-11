import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { EXAMPLES } from "../data/examples"
import { NOTE } from "../fixtures/marfan"
import { StartPageView } from "./StartPageView"

const meta = {
  title: "Pages/StartPageView",
  component: StartPageView,
  decorators: [(Story) => <div style={{ margin: -24 }}>{Story()}</div>],
  args: {
    model: "ready",
    diseases: 12_867,
    examples: EXAMPLES,
    cases: [
      {
        id: "c1",
        title: "Child, 12",
        when: "Dec 9, 10:12",
        findings: 4,
        note: NOTE,
        top: "Marfanoid habitus with situs inversus",
      },
    ],
    note: NOTE,
    reading: false,
    error: null,
    onNoteChange: fn(),
    onRead: fn(),
    onOpenCase: fn(),
  },
} satisfies Meta<typeof StartPageView>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("MedGemma 2 · ready")).toBeVisible()
    await expect(canvas.getByRole("heading", { level: 1, name: "Which patient doesn't add up?" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Analyse" }))
    await expect(args.onRead).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole("button", { name: /Child, 12/ }))
    await expect(args.onOpenCase).toHaveBeenCalledWith("c1")
  },
}

export const ModelDown: Story = {
  args: { model: "down" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("MedGemma 2 · not running")).toBeVisible()
    await expect(canvas.getByRole("alert")).toHaveTextContent("MedGemma 2 isn't running")
  },
}

export const NoCases: Story = {
  args: { cases: [], note: "" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No cases yet. Each note you analyse is saved here.")).toBeVisible()
  },
}

export const SaveFailed: Story = {
  args: { error: "Couldn't save the case: 405." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Couldn't save the case: 405.")
  },
}
