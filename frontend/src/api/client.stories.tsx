import type { Meta, StoryObj } from "@storybook/react-vite"
import { QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"
import { expect, userEvent, waitFor } from "storybook/test"
import { EXTRACTED, NOTE } from "../fixtures/marfan"
import { queryClient, useExtract, useHealth, useSaveCase } from "./client"
import { stubApi } from "./stubApi"

let api: ReturnType<typeof stubApi>

function HealthAfterRead() {
  const health = useHealth()
  const [text, setText] = useState<string | null>(null)
  const extract = useExtract(text)
  return (
    <div>
      <p>Model {health.data?.model ?? "unknown"}</p>
      <p>{extract.isSuccess ? "Read done" : "Not read"}</p>
      <button type="button" onClick={() => setText(NOTE)}>
        Read
      </button>
    </div>
  )
}

function TwoSaves() {
  const { mutate: save } = useSaveCase("0".repeat(32))
  const saved = { note: NOTE, extracted: null, offIds: [], ranked: null, ai: null, questions: [] }
  return (
    <button
      type="button"
      onClick={() => {
        save({ ...saved, id: "0".repeat(32), answers: [] })
        save({
          ...saved,
          id: "0".repeat(32),
          answers: [{ id: "HP:0002616", name: "Aortic root aneurysm", answer: "yes" }],
        })
      }}
    >
      Save twice
    </button>
  )
}

const meta = {
  title: "API/client",
  render: () => <div />,
  decorators: [(Story) => <QueryClientProvider client={queryClient}>{Story()}</QueryClientProvider>],
} satisfies Meta
export default meta
type Story = StoryObj<typeof meta>

export const HealthRecovers: Story = {
  render: () => <HealthAfterRead />,
  beforeEach: () => {
    api = stubApi({
      health: [
        { diseases: 1, model: "down" },
        { diseases: 1, model: "ready" },
      ],
      extract: [EXTRACTED],
    })
    return api.restore
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Model down")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Read" }))
    await canvas.findByText("Read done")
    await expect(await canvas.findByText("Model ready")).toBeVisible()
  },
}

export const HealthRecoversIdle: Story = {
  render: () => <HealthAfterRead />,
  beforeEach: () => {
    api = stubApi({
      health: [
        { diseases: 1, model: "down" },
        { diseases: 1, model: "ready" },
      ],
    })
    return api.restore
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText("Model down")).toBeVisible()
    await expect(await canvas.findByText("Model ready", {}, { timeout: 8000 })).toBeVisible()
    await expect(api.calls.filter((c) => c.path === "extract")).toHaveLength(0)
  },
}

export const SavesInOrder: Story = {
  render: () => <TwoSaves />,
  beforeEach: () => {
    api = stubApi({ cases: [{ id: "0".repeat(32) }, { id: "0".repeat(32) }] }, true)
    return api.restore
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Save twice" }))
    await waitFor(() => expect(api.calls).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 100))
    await expect(api.calls).toHaveLength(1)
    api.calls[0]?.release()
    await waitFor(() => expect(api.calls).toHaveLength(2))
    await expect(api.calls.map((c) => (c.body as { answers: unknown[] }).answers.length)).toEqual([0, 1])
  },
}
