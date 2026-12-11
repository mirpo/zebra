import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, useState } from "react"
import { expect, fn, userEvent, type within } from "storybook/test"
import type { Extracted } from "../api/types"
import { EXTRACTED, NOTE, PRESENT } from "../fixtures/marfan"
import { NoteColumn } from "./NoteColumn"

const HUM = "He hums when he reads."

const meta = {
  title: "Organisms/NoteColumn",
  component: NoteColumn,
  args: {
    value: "",
    reading: false,
    extracted: null,
    modelDown: false,
    offIds: [],
    litId: null,
    onValueChange: fn(),
    onRead: fn(),
    onLight: fn(),
    onCancelEdit: fn(),
  },
  render: function Render(args) {
    const [value, setValue] = useState(args.value)
    const [litId, setLitId] = useState(args.litId)
    return (
      <div style={{ maxWidth: 360 }}>
        <NoteColumn
          {...args}
          value={value}
          onValueChange={(next) => {
            setValue(next)
            args.onValueChange(next)
          }}
          litId={litId}
          onLight={(id) => {
            setLitId(id)
            args.onLight(id)
          }}
        />
      </div>
    )
  },
} satisfies Meta<typeof NoteColumn>
export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue("")
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeDisabled()
  },
}

export const Typing: Story = {
  args: { value: NOTE },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analyse" })).toBeEnabled()
  },
}

export const Reading: Story = {
  args: { value: NOTE, reading: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Analysing…" })).toBeDisabled()
  },
}

export const Read: Story = {
  args: { value: NOTE, extracted: EXTRACTED },
  play: async ({ canvas, args }) => {
    await expect(canvas.queryByRole("textbox")).toBeNull()
    await expect(canvas.getByRole("button", { name: /\(finding: Arachnodactyly\)/ })).toBeVisible()
    await expect(canvas.getByRole("region", { name: "Not understood" })).toHaveTextContent("Every statement mapped")
    await expect(canvas.queryByText(/\/ 20,000$/)).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Analyse again" }))
    await expect(args.onRead).toHaveBeenCalledOnce()
  },
}

export const Invalid: Story = {
  args: { value: NOTE, extracted: { ...EXTRACTED, present: [], valid: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(NOTE)
    await expect(canvas.queryByRole("alert")).toBeNull()
  },
}

export const Unmapped: Story = {
  args: { value: `${NOTE} ${HUM}`, extracted: { ...EXTRACTED, unmapped: [HUM] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Not understood" })).toHaveTextContent(`“${HUM}”`)
  },
}

export const ModelDownAfterRead: Story = {
  args: { value: NOTE, extracted: EXTRACTED, modelDown: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("alert")).toBeNull()
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }))
    await expect(canvas.getByRole("alert")).toHaveTextContent("the note can't be analysed")
  },
}

export const ModelDown: Story = {
  args: { value: NOTE, modelDown: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "MedGemma 2 isn't running, so the note can't be analysed. Start it with make start.",
    )
  },
}

const EDITED = `${NOTE} ${HUM}`

function Reread({ reread, ...args }: ComponentProps<typeof NoteColumn> & { reread: Extracted }) {
  const [value, setValue] = useState(args.value)
  const [reading, setReading] = useState(false)
  const [extracted, setExtracted] = useState(args.extracted)
  return (
    <div style={{ maxWidth: 360 }}>
      <NoteColumn
        {...args}
        value={value}
        onValueChange={setValue}
        reading={reading}
        extracted={extracted}
        onRead={() => {
          setReading(true)
          args.onRead()
        }}
      />
      <button
        type="button"
        onClick={() => {
          setReading(false)
          setExtracted(reread)
        }}
      >
        Finish reading
      </button>
    </div>
  )
}

const HUMMING = {
  id: "HP:0000708",
  name: "Behavioral abnormality",
  quotes: [{ text: HUM, start: NOTE.length + 1, end: EDITED.length }],
}

async function editAndReread(canvas: ReturnType<typeof within>) {
  await userEvent.click(canvas.getByRole("button", { name: "Edit" }))
  const field = canvas.getByRole("textbox", { name: "Patient note" })
  await expect(field).toHaveValue(NOTE)
  await userEvent.type(field, ` ${HUM}`)
  await userEvent.click(canvas.getByRole("button", { name: "Analyse again" }))
  await expect(canvas.getByRole("button", { name: "Analysing…" })).toBeDisabled()
  await userEvent.click(canvas.getByRole("button", { name: "Finish reading" }))
}

export const EditInteraction: Story = {
  args: { value: NOTE, extracted: EXTRACTED },
  render: (args) => <Reread {...args} reread={{ ...EXTRACTED, present: [...PRESENT.slice(0, 1), HUMMING] }} />,
  play: async ({ canvas, args }) => {
    await editAndReread(canvas)
    await expect(args.onRead).toHaveBeenCalledOnce()
    await expect(canvas.queryByRole("textbox")).toBeNull()
    await expect(canvas.getByRole("button", { name: `${HUM} (finding: Behavioral abnormality)` })).toBeVisible()
    await expect(canvas.queryByRole("button", { name: /\(finding: Arachnodactyly\)/ })).toBeNull()
  },
}

export const RereadInvalid: Story = {
  args: { value: NOTE, extracted: EXTRACTED },
  render: (args) => <Reread {...args} reread={{ ...EXTRACTED, present: [], valid: false }} />,
  play: async ({ canvas }) => {
    await editAndReread(canvas)
    await expect(canvas.getByRole("textbox", { name: "Patient note" })).toHaveValue(EDITED)
    await expect(canvas.queryByRole("button", { name: /\(finding: / })).toBeNull()
  },
}

export const CancelEdit: Story = {
  args: { value: NOTE, extracted: EXTRACTED },
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Edit" }))
    await userEvent.type(canvas.getByRole("textbox", { name: "Patient note" }), " More.")
    await userEvent.click(canvas.getByRole("button", { name: "Cancel" }))
    await expect(args.onCancelEdit).toHaveBeenCalledOnce()
    await expect(args.onRead).not.toHaveBeenCalled()
    await expect(canvas.queryByRole("textbox")).toBeNull()
  },
}

export const NoCancelBeforeAnalysis: Story = {
  args: { value: NOTE },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button", { name: "Cancel" })).toBeNull()
  },
}

export const GeneMarked: Story = {
  args: { value: `${NOTE} A gene panel found an FBN1 variant.`, extracted: { ...EXTRACTED, genes: ["FBN1"] } },
  play: async ({ canvas, args }) => {
    const mark = canvas.getByRole("button", { name: "FBN1 (finding: FBN1)" })
    await userEvent.hover(mark)
    await expect(args.onLight).toHaveBeenCalledWith("gene:FBN1")
  },
}
