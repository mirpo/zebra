import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, useState } from "react"
import { expect, fn, userEvent, within } from "storybook/test"
import type { Answered } from "../domain/questions"
import { EXTRACTED } from "../fixtures/marfan"
import { FindingsColumn } from "./FindingsColumn"

const meta = {
  title: "Organisms/FindingsColumn",
  component: FindingsColumn,
  args: {
    extracted: EXTRACTED,
    offIds: [],
    litId: null,
    answers: [],
    onToggle: fn(),
    onLight: fn(),
  },
  render: (args) => <Column {...args} />,
} satisfies Meta<typeof FindingsColumn>
export default meta
type Story = StoryObj<typeof meta>

function Column(args: ComponentProps<typeof FindingsColumn>) {
  const [offIds, setOffIds] = useState(args.offIds)
  return (
    <div style={{ maxWidth: 380 }}>
      <FindingsColumn
        {...args}
        offIds={offIds}
        onToggle={(id, on) => {
          setOffIds((current) => (on ? current.filter((x) => x !== id) : [...current, id]))
          args.onToggle(id, on)
        }}
      />
    </div>
  )
}

export const Fresh: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Has" })).toHaveTextContent("4 of 4 on")
    await expect(canvas.getByRole("region", { name: "Doesn't have" })).toHaveTextContent("None stated in the note.")
  },
}

export const WithPatientCard: Story = {
  args: {
    extracted: {
      ...EXTRACTED,
      patient: { quote: "I'm 61", age_years: 61, sex: "female", onset_age_years: 30, consanguinity: "yes" },
      family: [
        {
          quote: "My mother had the same",
          relation: "mother",
          side: "maternal",
          condition: "migraines",
          same_as_patient: true,
          age_years: null,
        },
        {
          quote: "and a stroke at 50",
          relation: "mother",
          side: "unknown",
          condition: "stroke",
          same_as_patient: false,
          age_years: null,
        },
        {
          quote: "His paternal aunt had a brain aneurysm",
          relation: "aunt",
          side: "paternal",
          condition: "brain aneurysm",
          same_as_patient: false,
          age_years: null,
        },
      ],
    },
  },
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Patient" })
    await expect(card).toHaveTextContent("61 years · female · began at 30 · parents related")
    await expect(card).toHaveTextContent("Mother · migraines (like the patient), stroke")
    await expect(card).toHaveTextContent("Aunt, paternal · brain aneurysm")
  },
}

export const OnlyThePatientCard: Story = {
  args: {
    extracted: {
      ...EXTRACTED,
      present: [],
      patient: { quote: "I'm 61", age_years: 61, sex: "unknown", onset_age_years: null, consanguinity: "unknown" },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Patient" })).toHaveTextContent("61 years")
    await expect(canvas.getByText(/No finding understood/)).toBeVisible()
  },
}

export const SomeAnswered: Story = {
  args: {
    answers: [
      { id: "HP:0002616", name: "Aortic root aneurysm", answer: "yes" },
      { id: "HP:0001763", name: "Pes planus", answer: "no" },
    ] satisfies Answered[],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("region", { name: "Has" })).toHaveTextContent("Aortic root aneurysmfrom your answer")
    await expect(canvas.getByRole("region", { name: "Doesn't have" })).toHaveTextContent("Pes planusfrom your answer")
  },
}

export const AnswerToggle: Story = {
  args: {
    answers: [{ id: "HP:0002616", name: "Aortic root aneurysm", answer: "yes" }] satisfies Answered[],
  },
  play: async ({ canvas, args }) => {
    const has = within(canvas.getByRole("region", { name: "Has" }))
    await expect(has.getByText("HP:0002616")).toBeVisible()
    const box = has.getByRole("checkbox", { name: "Aortic root aneurysm" })
    await expect(canvas.getByText("5 of 5 on")).toBeVisible()
    await userEvent.click(box)
    await expect(args.onToggle).toHaveBeenCalledWith("answer:HP:0002616", false)
    await expect(box).not.toBeChecked()
    await expect(canvas.getByText("4 of 5 on")).toBeVisible()
  },
}

export const NoFindings: Story = {
  args: { extracted: { ...EXTRACTED, present: [] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^No finding understood\./)).toBeVisible()
  },
}

export const BeforeRead: Story = {
  args: { extracted: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^Findings appear here after you analyse the note\./)).toBeVisible()
  },
}

export const Invalid: Story = {
  args: { extracted: { ...EXTRACTED, present: [], valid: false } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("alert")).toHaveTextContent("Couldn't read the model's reply. Try again.")
    await expect(canvas.queryByText(/^Findings appear here after you analyse the note\./)).toBeNull()
  },
}

export const ToggleInteraction: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "Slender build" }))
    await expect(args.onToggle).toHaveBeenCalledWith("present:HP:0001533", false)
    await expect(canvas.getByText("3 of 4 on")).toBeVisible()
  },
}

export const GeneOnly: Story = {
  args: { extracted: { ...EXTRACTED, present: [], genes: ["FBN1"] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("checkbox", { name: "FBN1" })).toBeChecked()
    await expect(canvas.queryByText(/^No finding understood\./)).toBeNull()
  },
}

export const GeneToggle: Story = {
  args: { extracted: { ...EXTRACTED, genes: ["FBN1"] }, offIds: ["gene:FBN1"] },
  play: async ({ canvas, args }) => {
    const gene = canvas.getByRole("checkbox", { name: "FBN1" })
    await expect(gene).not.toBeChecked()
    await userEvent.click(gene)
    await expect(args.onToggle).toHaveBeenCalledWith("gene:FBN1", true)
  },
}
