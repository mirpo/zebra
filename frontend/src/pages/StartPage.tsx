import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { ApiError, useCases, useHealth, useSaveCase } from "../api/client"
import { EXAMPLES } from "../data/examples"
import { StartPageView } from "./StartPageView"

const when = (saved: string) =>
  new Date(saved).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })

export function StartPage() {
  const health = useHealth()
  const cases = useCases()
  const save = useSaveCase()
  const navigate = useNavigate()
  const [note, setNote] = useState("")
  const open = (caseId: string) => navigate({ to: "/case/$caseId", params: { caseId } })

  return (
    <StartPageView
      model={health.data?.model ?? (health.isError ? "down" : "ready")}
      diseases={health.data?.diseases ?? 0}
      examples={EXAMPLES}
      cases={(cases.data ?? []).map(({ saved, ...item }) => ({ ...item, when: when(saved) }))}
      note={note}
      onNoteChange={setNote}
      reading={save.isPending}
      error={
        save.error &&
        `Couldn't save the case: ${save.error instanceof ApiError ? save.error.status : save.error.message}.`
      }
      onRead={() =>
        save.mutate(
          { note, extracted: null, offIds: [], answers: [], ranked: null, ai: null, questions: [] },
          { onSuccess: (created) => open(created.id) },
        )
      }
      onOpenCase={open}
    />
  )
}
