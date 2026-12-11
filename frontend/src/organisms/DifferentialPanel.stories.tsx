import type { Meta, StoryObj } from "@storybook/react-vite"
import { expect, userEvent, within } from "storybook/test"
import { AI_ORDER, GRAPH_TOP10, MARFAN_PATH } from "../fixtures/marfan"
import { DifferentialPanel } from "./DifferentialPanel"

const MARFAN = "OMIM:154700"

const meta = {
  title: "Organisms/DifferentialPanel",
  component: DifferentialPanel,
  args: {
    graph: GRAPH_TOP10,
    ai: AI_ORDER,
    pending: false,
    aiUnavailable: null,
    paths: { [MARFAN]: MARFAN_PATH },
  },
} satisfies Meta<typeof DifferentialPanel>
export default meta
type Story = StoryObj<typeof meta>

const names = (list: HTMLElement) =>
  within(list)
    .getAllByRole("button", { expanded: false })
    .map((row) => row.textContent ?? "")

export const MedGemmasView: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("tab", { name: "MedGemma's view" })).toHaveAttribute("aria-selected", "true")
    const rows = names(canvas.getByRole("list", { name: "MedGemma's view" }))
    await expect(rows).toHaveLength(10)
    await expect(rows[1]).toMatch(/^2Marfan syndrome/)
    const fill = canvas.getAllByRole("meter")[0]?.firstElementChild?.firstElementChild
    await expect(fill).toHaveStyle({ backgroundColor: "rgb(29, 78, 216)" })
  },
}

export const GraphMatch: Story = {
  args: { defaultOrder: "graph" },
  play: async ({ canvas }) => {
    const rows = names(canvas.getByRole("list", { name: "Graph match" }))
    await expect(rows[4]).toMatch(/^5Marfan syndrome/)
    await expect(canvas.getByText("Ranked by how well each disease matches your findings in the graph.")).toBeVisible()
  },
}

export const RowOpen: Story = {
  args: { defaultOpenId: MARFAN },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: /Marfan syndrome/, expanded: true })).toBeVisible()
    await expect(canvas.getByText("via Ectopia lentis")).toBeVisible()
    await expect(canvas.getByText("MedGemma #2 · graph #5")).toBeVisible()
  },
}

export const PathOpen: Story = {
  args: { defaultOpenId: MARFAN },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toBeVisible()
  },
}

export const Reranking: Story = {
  args: { pending: true },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("progressbar", { name: "MedGemma 2 is weighing the top 10 against the note" }),
    ).toBeVisible()
    await expect(canvas.getByRole("list", { name: "Graph match" })).toBeVisible()
    await expect(canvas.getByText("Updating MedGemma's view. The graph match shows until it arrives.")).toBeVisible()
    await expect(canvas.getByRole("list", { name: "Graph match" })).toHaveStyle({ filter: "grayscale(0.8)" })
  },
}

export const KeptGraphOrder: Story = {
  args: { ai: GRAPH_TOP10.map((c) => c.id) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("list", { name: "MedGemma's view" })).toHaveStyle({ filter: "none" })
    await expect(canvas.getByText(/^MedGemma 2 kept the graph's order/)).toBeVisible()
  },
}

export const ModelDown: Story = {
  args: { ai: null, aiUnavailable: "The model is not running, so this is the graph match." },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("tab", { name: "MedGemma's view" })).toHaveAttribute("aria-disabled", "true")
    await expect(canvas.getByRole("alert")).toHaveTextContent("The model is not running, so this is the graph match.")
    await expect(canvas.getByRole("list", { name: "Graph match" })).toBeVisible()
  },
}

export const Empty: Story = {
  args: { graph: null, ai: null },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("tab")).toBeNull()
    await expect(canvas.getByText("The ranked diseases appear here after you analyse the note.")).toBeVisible()
  },
}

export const TabInteraction: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Graph match" }))
    const rows = names(canvas.getByRole("list", { name: "Graph match" }))
    await expect(rows[0]).toMatch(/^1Homocystinuria/)
  },
}

export const RowsSlide: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Graph match" }))
    const marfan = canvas.getByRole("button", { name: /Marfan syndrome/ }).closest("li")
    await expect(marfan?.style.transform).toMatch(/^translateY\(/)
  },
}

export const RowInteraction: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Marfan syndrome/ }))
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await expect(canvas.getByRole("list", { name: "Path to Marfan syndrome" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Hide path" }))
    await expect(canvas.queryByRole("list", { name: "Path to Marfan syndrome" })).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await userEvent.click(canvas.getByRole("button", { name: /Homocystinuria/ }))
    await expect(canvas.getByRole("button", { name: /Marfan syndrome/ })).toHaveAttribute("aria-expanded", "false")
    await expect(canvas.queryByRole("list", { name: "Path to Marfan syndrome" })).toBeNull()
  },
}

const HOMOCYSTINURIA = /Homocystinuria/

export const SlideAfterPathOpen: Story = {
  args: { defaultOpenId: MARFAN },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show path" }))
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const row = canvas.getByRole("button", { name: HOMOCYSTINURIA }).closest("li")
    const oldTop = row?.offsetTop ?? 0
    await userEvent.click(canvas.getByRole("tab", { name: "Graph match" }))
    const newTop = row?.offsetTop ?? 0
    const dy = Number(/translateY\((-?[\d.]+)px\)/.exec(row?.style.transform ?? "")?.[1])
    await expect(Math.abs(dy - (oldTop - newTop))).toBeLessThanOrEqual(2)
  },
}

export const ReducedMotion: Story = {
  beforeEach: () => {
    const original = window.matchMedia
    window.matchMedia = (query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? ({ matches: true, media: query } as MediaQueryList)
        : original.call(window, query)
    return () => {
      window.matchMedia = original
    }
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Graph match" }))
    const marfan = canvas.getByRole("button", { name: /Marfan syndrome/ }).closest("li")
    await expect(marfan?.style.transform).toBe("")
  },
}

export const Ranking: Story = {
  args: { graph: null, ai: null, ranking: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("progressbar", { name: "The graph is ranking the diseases" })).toBeVisible()
    await expect(canvas.queryByText(/^Step \d/)).toBeNull()
    await expect(canvas.queryByText(/appear here after you analyse/)).toBeNull()
  },
}
