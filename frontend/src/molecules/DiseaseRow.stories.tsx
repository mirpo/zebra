import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import type { Candidate } from "../api/types"
import { CANDIDATES, MARFAN_PATH, MATCHES } from "../fixtures/marfan"
import { DiseaseRow } from "./DiseaseRow"
import { EvidencePanel } from "./EvidencePanel"

const [marfan, marfanoid] = CANDIDATES as [Candidate, Candidate]

const evidence = (
  <EvidencePanel
    disease={marfan.name}
    matched={MATCHES}
    hallmarks={marfan.hallmarks}
    omimId={marfan.id}
    path={MARFAN_PATH}
  />
)

const meta = {
  title: "Molecules/DiseaseRow",
  component: DiseaseRow,
  args: { rank: 1, candidate: marfan, maxScore: 17.6, open: false, onOpenChange: fn(), children: evidence },
  render: function Render(args) {
    const [open, setOpen] = useState(args.open)
    return (
      <DiseaseRow
        {...args}
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          args.onOpenChange(next)
        }}
      />
    )
  },
} satisfies Meta<typeof DiseaseRow>
export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {
  play: async ({ canvas, args }) => {
    const trigger = canvas.getByRole("button", { name: /Marfan syndrome/ })
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
    await expect(canvas.queryByText("via Ectopia lentis")).toBeNull()
    await userEvent.click(trigger)
    await expect(args.onOpenChange).toHaveBeenCalledWith(true)
    await expect(trigger).toHaveAttribute("aria-expanded", "true")
    await expect(canvas.getByText("via Ectopia lentis")).toBeVisible()
    await userEvent.click(trigger)
    await expect(trigger).toHaveAttribute("aria-expanded", "false")
  },
}

export const Open: Story = { args: { open: true } }

export const PathInteraction: Story = {
  args: { open: true },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Hide path" }))
    await expect(canvas.queryByRole("list", { name: "Path to Marfan syndrome" })).toBeNull()
  },
}

export const NoGene: Story = {
  args: {
    rank: 2,
    candidate: marfanoid,
    open: true,
    children: (
      <EvidencePanel
        disease={marfanoid.name}
        matched={marfanoid.matched}
        hallmarks={marfanoid.hallmarks}
        omimId={marfanoid.id}
      />
    ),
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("OMIM:609008 · no gene listed")).toBeVisible()
    await expect(canvas.getByRole("link", { name: /Open in OMIM/ })).toHaveAttribute(
      "href",
      "https://omim.org/entry/609008",
    )
  },
}
