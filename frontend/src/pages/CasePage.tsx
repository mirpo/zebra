import { useParams } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import {
  caseQuery,
  extractKey,
  isModelDown,
  queryClient,
  questionKey,
  rankKey,
  requestsFor,
  rerankKey,
  useCase,
  useExtract,
  useHealth,
  usePaths,
  useQuestions,
  useRank,
  useRerank,
  useSaveCase,
} from "../api/client"
import { loadDraft, saveDraft } from "../api/draft"
import type { Case } from "../api/types"
import { answerKey, findingsOf, setAnswer, switchOn } from "../domain/findings"
import { CasePageView } from "./CasePageView"

const DOWN = "The model is not running, so this is the graph match."
const UNREADABLE = "Couldn't read MedGemma's reply, so this is the graph match."

export async function loadCase(caseId: string) {
  const saved = await queryClient.ensureQueryData(caseQuery(caseId))
  if (!saved.extracted) {
    return
  }
  queryClient.setQueryData(extractKey(saved.note), saved.extracted)
  if (!saved.extracted.valid || !saved.ranked) {
    return
  }
  const findings = findingsOf(saved.extracted, saved.offIds, saved.answers)
  queryClient.setQueryData(rankKey(findings), { candidates: saved.ranked })
  const requests = requestsFor({
    text: saved.note,
    findings,
    offIds: saved.offIds,
    diseaseIds: saved.ranked.map((c) => c.id),
    answers: saved.answers,
    patient: saved.extracted.patient,
  })
  if (saved.ai) {
    queryClient.setQueryData(rerankKey(requests.rerank), { order: saved.ai, valid: true, seconds: 0 })
  }
  queryClient.setQueryData(questionKey(requests.question), { questions: saved.questions })
}

export function CasePage() {
  const { caseId } = useParams({ from: "/case/$caseId" })
  const saved = useCase(caseId)
  return saved.data ? <Workbench key={caseId} saved={saved.data} /> : null
}

function Workbench({ saved }: { saved: Case }) {
  const health = useHealth()
  const [draft] = useState(() => {
    const text = loadDraft(saved.id)
    return text === saved.note ? null : text
  })
  const [note, setNote] = useState(draft ?? saved.note)
  const [readText, setReadText] = useState(saved.note)
  const [offIds, setOffIds] = useState(saved.offIds)
  const [answers, setAnswers] = useState(saved.answers)

  const extract = useExtract(readText)
  const extracted = extract.data ?? null
  const findings = extracted?.valid ? findingsOf(extracted, offIds, answers) : null
  const rank = useRank(findings)
  const graph = findings ? (rank.data?.candidates ?? null) : null
  const ids = rank.isPlaceholderData ? [] : (graph ?? []).map((c) => c.id)
  const modelDown = health.data?.model === "down" || isModelDown(extract.error)
  const requests =
    findings && ids.length > 0
      ? requestsFor({ text: readText, findings, offIds, diseaseIds: ids, answers, patient: extracted?.patient })
      : null
  const rerank = useRerank(requests?.rerank ?? null, !modelDown)
  const questions = useQuestions(requests?.question ?? null)
  const paths = usePaths(
    findings?.present ?? [],
    (graph ?? []).map((c) => c.id),
  )

  const modelUnreachable = modelDown || isModelDown(rerank.error)
  const replyUnreadable = rerank.isError || rerank.data?.valid === false
  const ai = rerank.data?.valid ? rerank.data.order : null
  const aiUnavailable = ai ? null : modelUnreachable ? DOWN : replyUnreadable ? UNREADABLE : null
  const asked = findings ? questions.data?.questions : undefined

  const { mutate: save } = useSaveCase(saved.id)
  const fetching = extract.isFetching || rank.isFetching || questions.isFetching
  useEffect(() => {
    if (extracted && !fetching) {
      save({ id: saved.id, note: readText, extracted, offIds, answers, ranked: graph, ai, questions: asked ?? [] })
    }
  }, [save, saved.id, readText, extracted, offIds, answers, graph, ai, asked, fetching])

  return (
    <CasePageView
      model={modelDown ? "down" : "ready"}
      diseases={health.data?.diseases ?? 0}
      note={note}
      onNoteChange={(text) => {
        setNote(text)
        saveDraft(saved.id, text)
      }}
      onCancelEdit={() => {
        setNote(readText)
        saveDraft(saved.id, readText === saved.note ? null : readText)
      }}
      startEditing={draft !== null}
      reading={extract.isFetching}
      onRead={() => {
        setOffIds([])
        setAnswers([])
        if (note === readText) {
          void extract.refetch()
        } else {
          setReadText(note)
        }
      }}
      extracted={extracted}
      offIds={offIds}
      onToggle={(key, on) => setOffIds((current) => (on ? switchOn(current, key) : [...current, key]))}
      questions={asked ?? []}
      answers={answers}
      onAnswer={(term, answer) => {
        setAnswers((current) => setAnswer(current, term, answer))
        setOffIds((current) => switchOn(current, answerKey(term.id)))
      }}
      graph={graph}
      ai={ai}
      rerankPending={!aiUnavailable && (rank.isFetching || rerank.isFetching)}
      ranking={rank.isFetching}
      aiUnavailable={aiUnavailable}
      paths={Object.fromEntries(
        (graph ?? []).flatMap((c, i) => {
          const path = paths[i]?.data
          return path === undefined ? [] : [[c.id, path]]
        }),
      )}
    />
  )
}
