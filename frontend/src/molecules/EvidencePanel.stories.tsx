import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent } from "storybook/test"
import type { Candidate } from "../api/types"
import { CANDIDATES, MARFAN_PATH, MATCHES } from "../fixtures/marfan"
import { EvidencePanel } from "./EvidencePanel"

const [marfan] = CANDIDATES as [Candidate]

const meta = {
  title: "Molecules/EvidencePanel",
  component: EvidencePanel,
  args: {
    disease: marfan.name,
    matched: MATCHES,
    hallmarks: marfan.hallmarks,
    omimId: marfan.id,
    path: MARFAN_PATH,
    ranks: { ai: 2, graph: 5 },
  },
} satisfies Meta<typeof EvidencePanel>
export default meta
type Story = StoryObj<typeof meta>

export const Marfan: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "Matches your findings" })).toHaveTextContent("via Ectopia lentis")
    await expect(canvas.getByRole("list", { name: "Hallmarks you haven't mentioned" })).toHaveTextContent(
      "Aortic root aneurysm",
    )
    await expect(canvas.queryByRole("list", { name: "Genes" })).toBeNull()
    const link = canvas.getByRole("link", { name: /Open in OMIM/ })
    await expect(link).toHaveAttribute("href", "https://omim.org/entry/154700")
    await expect(link).toHaveAttribute("target", "_blank")
    await expect(link).toHaveAttribute("rel", "noopener")
    await expect(canvas.queryByRole("list", { name: "Path to Marfan syndrome" })).toBeNull()
  },
}

export const PathInteraction: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Hide path" }))
    await expect(canvas.queryByRole("list", { name: "Path to Marfan syndrome" })).toBeNull()
  },
}

export const NoPath: Story = {
  args: { path: null },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await expect(canvas.getByText("No path from your findings reaches this disease.")).toBeVisible()
  },
}

export const PathUnavailable: Story = {
  render: function Render({ path: _, ...args }) {
    return <EvidencePanel {...args} />
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Show path" })).toBeNull()
  },
}

export const CountsAgainst: Story = {
  args: { against: ["Seizure"] },
  play: async ({ canvas }) => {
    const list = canvas.getByRole("list", { name: "Usually seen here, but not in this patient" })
    await expect(list).toHaveTextContent("Seizure")
  },
}

export const NothingAgainst: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("list", { name: /^Usually seen here/ })).toBeNull()
  },
}
