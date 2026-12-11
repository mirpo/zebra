import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent } from "storybook/test"
import { CANDIDATES, MARFAN_PATH } from "../fixtures/marfan"
import { PathView } from "./PathView"

const meta = {
  title: "Molecules/PathView",
  component: PathView,
  args: {
    disease: "Marfan syndrome",
    ...MARFAN_PATH,
  },
} satisfies Meta<typeof PathView>
export default meta
type Story = StoryObj<typeof meta>

export const Marfan: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toHaveTextContent(
      "Lens subluxationis a →Ectopia lentis← has phenotype ·Marfan syndrome",
    )
    await expect(
      canvas.getByText("Slender build reaches no edge of Marfan syndrome, so it adds nothing to this rank."),
    ).toBeVisible()
    await expect(canvasElement.querySelector("svg")).toBeNull()
  },
}

export const SeveralTerms: Story = {
  args: {
    rows: [
      {
        finding: "Astigmatism",
        via: [
          { name: "Abnormality of refraction", edge: "up" },
          { name: "Myopia", edge: "down" },
        ],
      },
    ],
    unmatched: [],
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toHaveTextContent(
      "Astigmatismis a →Abnormality of refraction← is a ·Myopia← has phenotype ·Marfan syndrome",
    )
    await userEvent.click(canvas.getByRole("radio", { name: "Graph" }))
    const svg = canvasElement.querySelector("svg")
    await expect(svg).toHaveTextContent("· 2 steps")
    await expect(svg).not.toHaveTextContent("is a")
    await expect(svg).toHaveTextContent("Myopia")
    await expect(svg).not.toHaveTextContent("Abnormality of refraction")
  },
}

export const GraphView: Story = {
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Graph" }))
    await expect(canvasElement.querySelector("svg")).toHaveTextContent("has phenotype")
    await expect(canvasElement.querySelector("svg")).toBeVisible()
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toBeInTheDocument()
  },
}

export const LongDiseaseName: Story = {
  args: { disease: CANDIDATES[2]?.name ?? "" },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Graph" }))
    const node = canvasElement.querySelector<SVGGElement>("svg > g:last-of-type")
    const box = node?.querySelector("rect")?.getBBox()
    const label = node?.querySelector("text")?.getBBox()
    await expect(label && box && label.x >= box.x && label.x + label.width <= box.x + box.width).toBe(true)
  },
}

export const LongFindingNames: Story = {
  args: {
    disease: "Rett syndrome",
    rows: [
      { finding: "Stereotypical hand wringing", via: [] },
      { finding: "Microcephaly", via: [{ name: "Secondary microcephaly", edge: "down" }] },
      { finding: "Loss of acquired spoken language", via: [] },
      {
        finding: "Breath-holding spell",
        via: [
          { name: "Abnormal pattern of respiration", edge: "up" },
          { name: "Apnea", edge: "down" },
        ],
      },
    ],
    unmatched: [],
  },
  play: async ({ canvas, canvasElement }) => {
    await userEvent.click(canvas.getByRole("radio", { name: "Graph" }))
    const boxes = [...canvasElement.querySelectorAll("svg g")].flatMap((g) => {
      const rect = g.querySelector("rect")
      const label = g.querySelector("text")
      return rect && label ? [{ rect: rect.getBBox(), text: label.getBBox(), name: label.textContent }] : []
    })
    await expect(boxes).toHaveLength(7)
    for (const { rect, text, name } of boxes) {
      await expect({ name, fits: text.x >= rect.x && text.x + text.width <= rect.x + rect.width }).toEqual({
        name,
        fits: true,
      })
    }
    const sorted = [...boxes].sort((a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x)
    for (const [a, b] of sorted.slice(1).map((box, i) => [sorted[i], box] as const)) {
      if (a && a.rect.y === b.rect.y) {
        await expect(a.rect.x + a.rect.width).toBeLessThan(b.rect.x)
      }
    }
  },
}
