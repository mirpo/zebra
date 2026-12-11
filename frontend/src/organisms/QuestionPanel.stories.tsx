import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentProps, useState } from "react"
import { expect, fn, userEvent } from "storybook/test"
import { setAnswer } from "../domain/findings"
import type { Answered } from "../domain/questions"
import { QUESTIONS } from "../fixtures/marfan"
import { QuestionPanel } from "./QuestionPanel"

const meta = {
  title: "Organisms/QuestionPanel",
  component: QuestionPanel,
  args: { questions: QUESTIONS, answers: [], onAnswer: fn() },
  render: (args) => <Panel {...args} />,
} satisfies Meta<typeof QuestionPanel>
export default meta
type Story = StoryObj<typeof meta>

function Panel(args: ComponentProps<typeof QuestionPanel>) {
  const [answers, setAnswers] = useState(args.answers)
  return (
    <div style={{ maxWidth: 420 }}>
      <QuestionPanel
        {...args}
        answers={answers}
        onAnswer={(term, answer) => {
          setAnswers((current) => setAnswer(current, term, answer))
          args.onAnswer(term, answer)
        }}
      />
    </div>
  )
}

export const Fresh: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByText("1 of 5")).toBeVisible()
  },
}

export const NoQuestions: Story = {
  args: { questions: [] },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("region", { name: "Suggested questions" })).toBeNull()
  },
}

export const AllAnswered: Story = {
  args: {
    answers: [
      { id: "HP:0002751", name: "Kyphoscoliosis", answer: "yes" },
      { id: "HP:0001763", name: "Pes planus", answer: "no" },
      { id: "HP:0001382", name: "Joint hypermobility", answer: "skip" },
      { id: "HP:0000768", name: "Pectus carinatum", answer: "no" },
      { id: "HP:0002616", name: "Aortic root aneurysm", answer: "yes" },
    ] satisfies Answered[],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("group", { name: "Question 1 of 5, 4 answered, 1 skipped" })).toBeVisible()
  },
}

export const AnswerInteraction: Story = {
  play: async ({ canvas, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await expect(args.onAnswer).toHaveBeenCalledWith({ id: "HP:0002751", name: "Kyphoscoliosis" }, "yes")
    await expect(canvas.getByText("Does the patient have Pes planus?")).toBeVisible()
  },
}

export const DotsInteraction: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Question 5" }))
    await expect(canvas.getByText("Does the patient have Aortic root aneurysm?")).toBeVisible()
  },
}

export const AnswerWraps: Story = {
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Question 5" }))
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await expect(canvas.getByText("Does the patient have Kyphoscoliosis?")).toBeVisible()
  },
}

export const QuestionsRefreshed: Story = {
  render: function Render(args) {
    const [questions, setQuestions] = useState(args.questions)
    return (
      <>
        <Panel {...args} questions={questions} />
        <button type="button" onClick={() => setQuestions(QUESTIONS.slice(1))}>
          New questions
        </button>
      </>
    )
  },
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await userEvent.click(canvas.getByRole("button", { name: "New questions" }))
    await expect(canvas.getByRole("button", { name: "Question 1, answered" })).toBeVisible()
  },
}

function ShrinkingList(args: ComponentProps<typeof QuestionPanel>) {
  const [asked, setAsked] = useState<string[]>([])
  return (
    <Panel
      {...args}
      questions={args.questions.filter((q) => !asked.includes(q.id))}
      onAnswer={(term, answer) => {
        if (answer) {
          setAsked((current) => [...current, term.id])
        }
        args.onAnswer(term, answer)
      }}
    />
  )
}

export const AnswerOnShrinkingList: Story = {
  render: ShrinkingList,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await expect(canvas.getByText("Does the patient have Pes planus?")).toBeVisible()
    await expect(canvas.getByText("2 of 5")).toBeVisible()
    await expect(canvas.getByRole("group", { name: "Question 2 of 5, 1 answered" })).toBeVisible()
    await userEvent.click(canvas.getByRole("button", { name: "Skip" }))
    await expect(canvas.getByText("3 of 5")).toBeVisible()
    await expect(canvas.getByRole("button", { name: "Question 1, answered" })).toBeVisible()
  },
}

export const UndoOnShrinkingList: Story = {
  render: ShrinkingList,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Yes" }))
    await userEvent.click(canvas.getByRole("button", { name: "Question 1, answered" }))
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }))
    await expect(canvas.getByText("Does the patient have Kyphoscoliosis?")).toBeVisible()
    await expect(canvas.getByText("1 of 5")).toBeVisible()
  },
}
