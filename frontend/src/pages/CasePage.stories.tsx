import type { Meta, StoryObj } from "@storybook/react-vite"
import { QueryClientProvider } from "@tanstack/react-query"
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { useState } from "react"
import { expect, userEvent, waitFor, within } from "storybook/test"
import { queryClient } from "../api/client"
import { draftKey } from "../api/draft"
import { stubApi } from "../api/stubApi"
import type { Case, Findings } from "../api/types"
import { AI_ORDER, EXTRACTED, GRAPH_TOP10, NOTE, QUESTIONS } from "../fixtures/marfan"
import { router } from "../router"

const SAVED: Case = {
  id: "0".repeat(32),
  note: NOTE,
  extracted: EXTRACTED,
  offIds: [],
  answers: [],
  ranked: GRAPH_TOP10,
  ai: AI_ORDER,
  questions: QUESTIONS,
  saved: "2026-12-01T10:00:00Z",
}

let api: ReturnType<typeof stubApi>
let remount = () => {}

function Page() {
  const [mount, setMount] = useState(0)
  remount = () => setMount((n) => n + 1)
  return <Mount key={mount} />
}

function Mount() {
  const [route] = useState(() =>
    createRouter({
      routeTree: router.routeTree,
      history: createMemoryHistory({ initialEntries: [`/case/${SAVED.id}`] }),
    }),
  )
  return <RouterProvider router={route} />
}

const meta = {
  title: "Pages/CasePage",
  render: () => (
    <QueryClientProvider client={queryClient}>
      <Page />
    </QueryClientProvider>
  ),
  decorators: [(Story) => <div style={{ margin: -24 }}>{Story()}</div>],
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const ReopenWhileDown: Story = {
  beforeEach: () => {
    api = stubApi({
      [`cases/${SAVED.id}`]: [SAVED],
      health: [{ diseases: 1, model: "down" }],
      path: GRAPH_TOP10.map(() => null),
      cases: [SAVED, SAVED, SAVED],
    })
    return api.restore
  },
  play: async ({ canvas }) => {
    await canvas.findByText("MedGemma 2 · not running")
    await expect(await canvas.findByRole("list", { name: "MedGemma's view" })).toBeVisible()
    const saves = () => api.calls.filter((c) => c.path === "cases").map((c) => (c.body as Case).ai)
    await waitFor(() => expect(saves().length).toBeGreaterThan(0))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(saves().at(-1)).toEqual(AI_ORDER)
  },
}

const FEVER = { id: "HP:0001945", name: "Fever", quotes: [] }
const saves = () => api.calls.filter((c) => c.path === "cases").map((c) => c.body as Case)
const ranks = () => api.calls.filter((c) => c.path === "rank").map((c) => c.body as Findings)
const MODEL_CALLS = ["extract", "rank", "rerank", "question"]
const many = (reply: unknown) => Array.from({ length: 20 }, () => reply)
const replies = (questions: unknown[]) => ({
  health: many({ diseases: 1, model: "ready" }),
  extract: [{ ...EXTRACTED, present: [...EXTRACTED.present, FEVER], absent: [FEVER] }],
  rank: many({ candidates: GRAPH_TOP10 }),
  rerank: many({ order: AI_ORDER, valid: true, seconds: 1 }),
  question: questions,
  path: many(null),
  cases: many(SAVED),
})

export const OffIsPerRow: Story = {
  beforeEach: () => {
    api = stubApi({
      [`cases/${SAVED.id}`]: [{ ...SAVED, extracted: null, ranked: null, ai: null, questions: [] }],
      ...replies(many({ questions: QUESTIONS })),
    })
    return api.restore
  },
  play: async ({ canvas }) => {
    const absent = await canvas.findByRole("region", { name: "Doesn't have" })
    await userEvent.click(within(absent).getByRole("checkbox", { name: "Fever" }))
    const present = canvas.getByRole("region", { name: "Has" })
    await expect(within(present).getByRole("checkbox", { name: "Fever" })).toBeChecked()
    await waitFor(() => expect(ranks().length).toBe(2))
    await expect(ranks()[1]?.present).toContain(FEVER.id)
    await expect(ranks()[1]?.absent).not.toContain(FEVER.id)
  },
}

export const SaveAndReopen: Story = {
  beforeEach: () => {
    const [, q2, q3, q4, q5] = QUESTIONS
    const open = (...questions: unknown[]) => ({ questions })
    api = stubApi({
      [`cases/${SAVED.id}`]: [{ ...SAVED, extracted: null, ranked: null, ai: null, questions: [] }],
      ...replies([open(...QUESTIONS), open(...QUESTIONS), open(q2, q3, q4, q5), open(q3, q4, q5)]),
    })
    return api.restore
  },
  play: async ({ canvas }) => {
    const absent = await canvas.findByRole("region", { name: "Doesn't have" })
    await userEvent.click(within(absent).getByRole("checkbox", { name: "Fever" }))
    await waitFor(() => expect(saves().at(-1)?.offIds).toEqual(["absent:HP:0001945"]), { timeout: 3000 })
    const card = await canvas.findByRole("region", { name: "Suggested questions" })
    await userEvent.click(within(card).getByRole("button", { name: "Yes" }))
    await waitFor(() => expect(saves().at(-1)?.questions).toHaveLength(4), { timeout: 3000 })
    const skipped = within(card)
      .getByText(/\. \d of your top 10/)
      .textContent?.split(".")[0]
    await userEvent.click(within(card).getByRole("button", { name: "Skip" }))
    await waitFor(() => expect(saves().at(-1)?.answers).toHaveLength(2), { timeout: 3000 })
    await waitFor(() => expect(saves().at(-1)?.questions).toHaveLength(3))
    await expect(
      saves()
        .at(-1)
        ?.answers.map((a) => [a.name, a.answer]),
    ).toEqual([
      [QUESTIONS[0]?.name, "yes"],
      [skipped, "skip"],
    ])
    await waitFor(() => expect(saves().at(-1)?.ai).toEqual(AI_ORDER), { timeout: 3000 })
    const last = saves().at(-1) as Case
    const progress = (region: HTMLElement) =>
      within(region).getByRole("group").getAttribute("aria-label")?.split(" of ")[1]
    const before = progress(card)

    api.restore()
    api = stubApi({ [`cases/${SAVED.id}`]: [{ ...last, id: SAVED.id, saved: SAVED.saved }], ...replies([]) })
    const old = canvas.getByRole("region", { name: "Has" })
    remount()
    await waitFor(() => expect(canvas.getByRole("region", { name: "Has" })).not.toBe(old))
    const present = canvas.getByRole("region", { name: "Has" })
    await expect(within(present).getByText(QUESTIONS[0]?.name ?? "")).toBeVisible()
    await expect(within(present).getByRole("checkbox", { name: "Fever" })).toBeChecked()
    await expect(
      within(canvas.getByRole("region", { name: "Doesn't have" })).getByRole("checkbox", { name: "Fever" }),
    ).not.toBeChecked()
    const reopened = canvas.getByRole("region", { name: "Suggested questions" })
    await expect(progress(reopened)).toBe(before)
    await expect(within(reopened).queryByText(new RegExp(`^${skipped}\\.`))).toBeNull()
    const view = await canvas.findByRole("list", { name: "MedGemma's view" })
    const names = Object.fromEntries(GRAPH_TOP10.map((c) => [c.id, c.name]))
    await expect(
      within(view)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual((last.ai ?? []).map((id) => expect.stringContaining(names[id] ?? "")))
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await expect(api.calls.filter((c) => MODEL_CALLS.includes(c.path)).map((c) => c.path)).toEqual([])
  },
}

export const AnswerSavedBeforeMedGemma: Story = {
  beforeEach: () => {
    api = stubApi({ [`cases/${SAVED.id}`]: [SAVED], ...replies(many({ questions: QUESTIONS })) })
    return api.restore
  },
  play: async ({ canvas }) => {
    const card = await canvas.findByRole("region", { name: "Suggested questions" })
    await userEvent.click(within(card).getByRole("button", { name: "Yes" }))
    await waitFor(() => expect(saves().at(-1)?.answers).toHaveLength(1), { timeout: 800 })
    await expect(saves().at(-1)?.ai).toBeNull()
    await waitFor(() => expect(saves().at(-1)?.ai).toEqual(AI_ORDER), { timeout: 3000 })
  },
}

const TYPED = `${NOTE} Fever since Monday.`

export const DraftSurvivesReload: Story = {
  beforeEach: () => {
    const draft = draftKey(SAVED.id)
    localStorage.removeItem(draft)
    api = stubApi({ [`cases/${SAVED.id}`]: [SAVED, SAVED], ...replies(many({ questions: QUESTIONS })) })
    return () => {
      api.restore()
      localStorage.removeItem(draft)
    }
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Edit" }))
    await userEvent.type(canvas.getByRole("textbox", { name: "Patient note" }), " Fever since Monday.")
    const old = canvas.getByRole("textbox", { name: "Patient note" })
    remount()
    await waitFor(() => expect(canvas.getByRole("textbox", { name: "Patient note" })).not.toBe(old))
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(TYPED)
    await userEvent.click(canvas.getByRole("button", { name: "Analyse again" }))
    await expect(localStorage.getItem(draftKey(SAVED.id))).toBe(TYPED)
    await waitFor(() => expect(saves().some((s) => s.note === TYPED)).toBe(true), { timeout: 3000 })
    await waitFor(() => expect(localStorage.getItem(draftKey(SAVED.id))).toBeNull())
  },
}

export const DraftKeptWhenReadFails: Story = {
  beforeEach: () => {
    const draft = draftKey(SAVED.id)
    localStorage.removeItem(draft)
    api = stubApi({
      [`cases/${SAVED.id}`]: [SAVED],
      ...replies(many({ questions: QUESTIONS })),
      extract: [new Response("extraction failed", { status: 500 })],
    })
    return () => {
      api.restore()
      localStorage.removeItem(draft)
    }
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Edit" }))
    await userEvent.type(canvas.getByRole("textbox", { name: "Patient note" }), " Fever since Monday.")
    await userEvent.click(canvas.getByRole("button", { name: "Analyse again" }))
    await waitFor(() => expect(api.calls.some((c) => c.path === "extract")).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 300))
    await expect(localStorage.getItem(draftKey(SAVED.id))).toBe(TYPED)
    const box = await canvas.findByRole("textbox", { name: "Patient note" })
    await userEvent.type(box, "x")
    await userEvent.type(box, "{backspace}")
    await expect(localStorage.getItem(draftKey(SAVED.id))).toBe(TYPED)
  },
}

export const CancelEditDropsDraft: Story = {
  beforeEach: () => {
    const draft = draftKey(SAVED.id)
    localStorage.removeItem(draft)
    api = stubApi({ [`cases/${SAVED.id}`]: [SAVED], ...replies(many({ questions: QUESTIONS })) })
    return () => {
      api.restore()
      localStorage.removeItem(draft)
    }
  },
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Edit" }))
    await userEvent.type(canvas.getByRole("textbox", { name: "Patient note" }), " Fever since Monday.")
    await expect(localStorage.getItem(draftKey(SAVED.id))).toBe(TYPED)
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await expect(canvas.queryByRole("textbox")).toBeNull()
    await expect(localStorage.getItem(draftKey(SAVED.id))).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }))
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(SAVED.note)
  },
}

export const ChangedAnswerComesBackOn: Story = {
  beforeEach: () => {
    api = stubApi({ [`cases/${SAVED.id}`]: [SAVED], ...replies(many({ questions: QUESTIONS })) })
    return api.restore
  },
  play: async ({ canvas }) => {
    const card = await canvas.findByRole("region", { name: "Suggested questions" })
    await userEvent.click(within(card).getByRole("button", { name: "Yes" }))
    const has = canvas.getByRole("region", { name: "Has" })
    await userEvent.click(within(has).getByRole("checkbox", { name: "Kyphoscoliosis" }))
    await userEvent.click(within(card).getByRole("button", { name: /^Question 1\b/ }))
    await userEvent.click(within(card).getByRole("button", { name: "Undo" }))
    await userEvent.click(within(card).getByRole("button", { name: "No" }))
    const doesnt = canvas.getByRole("region", { name: "Doesn't have" })
    await expect(within(doesnt).getByRole("checkbox", { name: "Kyphoscoliosis" })).toBeChecked()
  },
}
