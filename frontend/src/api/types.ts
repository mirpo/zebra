type Quote = { text: string; start: number; end: number }

export type Term = { id: string; name: string; quotes?: Quote[] }

export type Patient = {
  quote: string
  age_years: number | null
  sex: "male" | "female" | "unknown"
  onset_age_years: number | null
  consanguinity: "yes" | "no" | "unknown"
}

export type Relative = {
  quote: string
  relation: string
  side: "maternal" | "paternal" | "unknown"
  condition: string
  same_as_patient: boolean
  age_years: number | null
}

export type Extracted = {
  present: Term[]
  absent: Term[]
  genes: string[]
  unmapped: string[]
  valid: boolean
  seconds: number
  patient?: Patient | null
  family?: Relative[]
}

export type Candidate = {
  id: string
  name: string
  score: number
  matched: Match[]
  hallmarks: string[]
  genes: string[]
  against?: string[]
}

export type Question = { id: string; name: string; carriers: number }

export type PathStep = { name: string; edge: "up" | "down" }

export type PathRow = { finding: string; via: PathStep[] }

export type PathData = { rows: PathRow[]; unmatched: string[] }

export type Match = { name: string; via?: string | null }

export type Health = { diseases: number; model: "ready" | "down" }

export type Findings = { present: string[]; absent: string[]; genes: string[] }

export type Ranked = { candidates: Candidate[] }

export type RerankRequest = {
  text: string
  present: string[]
  absent: string[]
  off: string[]
  disease_ids: string[]
  patient: Patient | null
  genes: string[]
}

export type Reranked = { order: string[]; valid: boolean; seconds: number }

export type QuestionRequest = Pick<Findings, "present" | "absent"> & { disease_ids: string[]; asked: string[] }

export type Questions = { questions: Question[] }

export type PathRequest = { present: string[]; disease_id: string }

export type Case = {
  id: string
  note: string
  extracted: Extracted | null
  offIds: string[]
  answers: { id: string; name: string; answer: "yes" | "no" | "skip" }[]
  ranked: Candidate[] | null
  ai: string[] | null
  questions: Question[]
  saved: string
}

export type CaseListItem = { id: string; title: string; saved: string; findings: number; note: string; top: string }
