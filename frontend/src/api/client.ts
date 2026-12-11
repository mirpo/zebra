import { keepPreviousData, QueryClient, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { offTerms } from "../domain/findings"
import { loadDraft, saveDraft } from "./draft"
import type {
  Case,
  CaseListItem,
  Extracted,
  Findings,
  Health,
  PathData,
  PathRequest,
  Patient,
  QuestionRequest,
  Questions,
  Ranked,
  Reranked,
  RerankRequest,
} from "./types"

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

async function api<T>(path: string, body?: unknown, signal: AbortSignal | null = null): Promise<T> {
  const init: RequestInit =
    body === undefined
      ? { signal }
      : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal }
  const response = await fetch(`/api/${path}`, init)
  if (!response.ok) {
    throw new ApiError(response.status, await response.text())
  }
  return response.json()
}

export const isModelDown = (error: Error | null) => error instanceof ApiError && error.status === 502

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Number.POSITIVE_INFINITY, retry: false, refetchOnWindowFocus: false } },
})

export const useHealth = () =>
  useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => api<Health>("health", undefined, signal),
    staleTime: 10_000,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => (query.state.data?.model === "down" ? 5_000 : false),
  })

async function modelCall<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
  const reply = await api<T>(path, body, signal)
  void queryClient.invalidateQueries({ queryKey: ["health"] })
  return reply
}

export const useCases = () =>
  useQuery({ queryKey: ["cases"], queryFn: ({ signal }) => api<CaseListItem[]>("cases", undefined, signal) })

export const caseQuery = (id: string) => ({
  queryKey: ["cases", id],
  queryFn: ({ signal }: { signal: AbortSignal }) => api<Case>(`cases/${id}`, undefined, signal),
})

export const useCase = (id: string) => useQuery(caseQuery(id))

export function useSaveCase(caseId?: string) {
  const client = useQueryClient()
  return useMutation({
    ...(caseId && { scope: { id: `case-${caseId}` } }),
    mutationFn: (saved: Omit<Case, "id" | "saved"> & { id?: string }) => api<Case>("cases", saved),
    onSuccess: (saved, body) => {
      if (loadDraft(saved.id) === body.note) {
        saveDraft(saved.id, null)
      }
      client.setQueryData(caseQuery(saved.id).queryKey, saved)
      return client.invalidateQueries({ queryKey: ["cases"], exact: true })
    },
  })
}

export const extractKey = (text: string | null) => ["extract", text]
export const useExtract = (text: string | null) =>
  useQuery({
    queryKey: extractKey(text),
    queryFn: ({ signal }) => modelCall<Extracted>("extract", { text }, signal),
    enabled: text !== null,
  })

export const rankKey = (findings: Findings | null) => ["rank", findings]
export const useRank = (findings: Findings | null) =>
  useQuery({
    queryKey: rankKey(findings),
    queryFn: ({ signal }) => api<Ranked>("rank", findings, signal),
    enabled: findings !== null,
    placeholderData: keepPreviousData,
  })

export const rerankKey = (request: RerankRequest | null) => ["rerank", request]
export const useRerank = (request: RerankRequest | null, enabled: boolean) =>
  useQuery({
    queryKey: rerankKey(request),
    queryFn: async ({ signal }) => {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      signal.throwIfAborted()
      return modelCall<Reranked>("rerank", request, signal)
    },
    enabled: request !== null && enabled,
  })

type CaseState = {
  text: string
  findings: Findings
  offIds: string[]
  diseaseIds: string[]
  answers: Case["answers"]
  patient?: Patient | null | undefined
}
export const requestsFor = ({ text, findings, offIds, diseaseIds, answers, patient }: CaseState) => ({
  rerank: {
    text,
    present: findings.present,
    absent: findings.absent,
    off: offTerms(offIds, findings),
    disease_ids: diseaseIds,
    patient: patient ?? null,
    genes: findings.genes,
  },
  question: {
    present: findings.present,
    absent: findings.absent,
    disease_ids: diseaseIds,
    asked: answers.map((a) => a.id),
  },
})

export const questionKey = (request: QuestionRequest | null) => ["question", request]
export const useQuestions = (request: QuestionRequest | null) =>
  useQuery({
    queryKey: questionKey(request),
    queryFn: ({ signal }) => api<Questions>("question", request, signal),
    enabled: request !== null,
    placeholderData: keepPreviousData,
  })

export const usePaths = (present: string[], diseaseIds: string[]) =>
  useQueries({
    queries: diseaseIds.map((id) => ({
      queryKey: ["path", present, id],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api<PathData | null>("path", { present, disease_id: id } satisfies PathRequest, signal),
    })),
  })
