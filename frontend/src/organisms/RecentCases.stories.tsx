import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, fn, userEvent } from "storybook/test"
import { EXAMPLES } from "../data/examples"
import { type CaseSummary, RecentCases } from "./RecentCases"

const story = (label: string) => EXAMPLES.find((e) => e.label === label)?.text ?? ""

const CASES: CaseSummary[] = [
  {
    id: "c1",
    title: "Child, 12",
    when: "2 min ago",
    findings: 4,
    note: story("Tall boy, 12, long fingers"),
    top: "Marfanoid habitus with situs inversus",
  },
  {
    id: "c2",
    title: "Child, 2",
    when: "today 08:41",
    findings: 4,
    note: story("Toddler, chest infections"),
    top: "Cystic fibrosis",
  },
  {
    id: "c3",
    title: "Senior, 61",
    when: "yesterday",
    findings: 5,
    note: story("61, migraines and strokes"),
    top: "Cerebral arteriopathy, autosomal dominant",
  },
  {
    id: "c4",
    title: "Adult, 42",
    when: "Dec 8",
    findings: 3,
    note: story("42, twitching and forgetting"),
    top: "Basal ganglia calcification, idiopathic",
  },
]

const meta = {
  title: "Organisms/RecentCases",
  component: RecentCases,
  args: { cases: CASES, onOpen: fn() },
} satisfies Meta<typeof RecentCases>
export default meta
type Story = StoryObj<typeof meta>

export const Some: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole("listitem")).toHaveLength(4)
  },
}

export const Empty: Story = {
  args: { cases: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("No cases yet. Each note you analyse is saved here.")).toBeVisible()
  },
}

export const OpenInteraction: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Senior, 61/ }))
    await expect(args.onOpen).toHaveBeenCalledWith("c3")
  },
}
