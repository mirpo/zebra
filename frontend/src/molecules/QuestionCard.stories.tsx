import type { Meta, StoryObj } from "@storybook/react-vite"
import { useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import type { Answer } from "../domain/questions"
import { QUESTIONS } from "../fixtures/marfan"
import { QuestionCard } from "./QuestionCard"

const meta = {
  title: "Molecules/QuestionCard",
  component: QuestionCard,
  args: { questions: QUESTIONS, index: 0, answers: {}, onIndex: fn(), onAnswer: fn() },
  render: function Render(args) {
    const [index, setIndex] = useState(args.index)
    const [answers, setAnswers] = useState(args.answers)
    return (
      <QuestionCard
        {...args}
        index={index}
        answers={answers}
        onIndex={(next) => {
          setIndex(next)
          args.onIndex(next)
        }}
        onAnswer={(id, answer) => {
          setAnswers((current) => {
            const { [id]: _, ...rest } = current
            return answer ? { ...rest, [id]: answer } : rest
          })
          args.onAnswer(id, answer)
        }}
      />
    )
  },
} satisfies Meta<typeof QuestionCard>
export default meta
type Story = StoryObj<typeof meta>

export const First: Story = {}

export const Interaction: Story = {
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("Questions that would move the list")).toBeVisible()
    const previous = canvas.getByRole("button", { name: "Previous question" })
    const next = canvas.getByRole("button", { name: "Next question" })
    await expect(previous).toBeDisabled()
    await userEvent.click(next)
    await expect(canvas.getByText("Does the patient have Pes planus?")).toBeVisible()
    await expect(canvas.getByText("2 of 5")).toBeVisible()
    await expect(args.onIndex).toHaveBeenCalledWith(1)
    await userEvent.click(previous)
    await expect(canvas.getByText("1 of 5")).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await expect(args.onAnswer).toHaveBeenCalledWith("HP:0002751", "yes")
    await userEvent.click(canvas.getByRole("button", { name: "Question 5" }))
    await expect(args.onIndex).toHaveBeenLastCalledWith(4)
    await expect(canvas.getByRole("button", { name: "Question 5" })).toHaveAttribute("aria-current", "step")
  },
}

export const Last: Story = {
  args: { index: 4 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Next question" })).toBeDisabled()
  },
}

export const Answered: Story = {
  args: { answers: { "HP:0002751": "yes" } satisfies Record<string, Answer> },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByText("yes, added as present").parentElement).toHaveTextContent(
      "Answered: yes, added as present",
    )
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }))
    await expect(args.onAnswer).toHaveBeenCalledWith("HP:0002751", null)
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await expect(canvas.getByText("yes, added as present")).toBeVisible()
  },
}

export const AllAnswered: Story = {
  args: {
    index: 4,
    answers: {
      "HP:0002751": "yes",
      "HP:0001763": "no",
      "HP:0001382": "skip",
      "HP:0000768": "no",
      "HP:0002616": "yes",
    } satisfies Record<string, Answer>,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Question 5 of 5, 4 answered, 1 skipped" })).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Question 5, answered" })).toHaveAttribute("aria-current", "step")
    await expect(canvas.getByRole("button", { name: "Undo" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Question 2, answered" }))
    await expect(canvas.getByText("no, added as absent").parentElement).toHaveTextContent(
      "Answered: no, added as absent",
    )
    await userEvent.click(canvas.getByRole("button", { name: "Question 3, skipped" }))
    await expect(canvas.getByText("Skipped")).toBeVisible()
  },
}

export const LongQuestion: Story = {
  args: {
    questions: [
      {
        id: "HP:0000496",
        name: "Abnormality of the extraocular muscles and supranuclear gaze control",
        carriers: 5,
      },
    ],
  },
  render: (args) => (
    <div style={{ width: 380 }}>
      <QuestionCard {...args} />
    </div>
  ),
  play: async ({ canvas }) => {
    const card = canvas.getByRole("region", { name: "Suggested questions" })
    await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth)
    await expect(canvas.getByRole("button", { name: "Yes" })).toBeVisible()
  },
}
